// FinBud's agent loop. Runs in the ai-coach Lambda (with an AI key) and in the
// browser demo (rules only). Talks to any OpenAI-compatible /chat/completions API.
import { simulatePayoff, projectSavings, checkAffordability } from "../finance/simulate";
import type { Summary } from "../finance/engine";
import type { CoachSnapshot } from "../finance/snapshot";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ProposedAction {
  type: "create_reminder" | "create_goal" | "log_expense";
  title: string;
  amount?: number;
  date?: string;
  frequency?: string;
  category?: string;
}

export interface CoachResult {
  reply: string;
  actions: ProposedAction[];
  toolsUsed: string[];
  provider: "llm" | "rules";
  insights?: { severity: string; title: string; detail: string }[];
}

export interface ProviderConfig {
  apiKey?: string;
  baseUrl: string;
  model: string;
  fetchImpl?: typeof fetch;
}

const hasKey = (k?: string) => !!k && k.trim() !== "" && k.trim().toLowerCase() !== "none";

const money = (snap: CoachSnapshot) => (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: snap.currency || "USD", maximumFractionDigits: 0 }).format(n);

// ---------- tools ----------

const TOOLS = [
  {
    type: "function",
    function: {
      name: "compare_debt_payoff",
      description: "Simulate paying off all the user's debts with an optional extra monthly payment. Compares avalanche (highest APR first) and snowball (smallest balance first).",
      parameters: {
        type: "object",
        properties: { extra_monthly: { type: "number", description: "Extra money per month on top of minimum payments" } },
        required: ["extra_monthly"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "project_savings",
      description: "Project how savings grow with a monthly contribution and an annual return.",
      parameters: {
        type: "object",
        properties: {
          starting_amount: { type: "number" },
          monthly_contribution: { type: "number" },
          months: { type: "number" },
          annual_return_pct: { type: "number", description: "e.g. 4.5 for a high-yield savings account, 7 for a stock index fund" },
        },
        required: ["monthly_contribution", "months"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "check_affordability",
      description: "Check whether the user can afford a one-time purchase or a new recurring monthly cost.",
      parameters: {
        type: "object",
        properties: { amount: { type: "number" }, recurring: { type: "boolean", description: "true for a new monthly cost" } },
        required: ["amount", "recurring"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "propose_action",
      description: "Propose something for FinBud to do for the user: add a payment reminder, create a savings goal, or log an expense. The user confirms with one tap, so only propose concrete, useful actions.",
      parameters: {
        type: "object",
        properties: {
          type: { type: "string", enum: ["create_reminder", "create_goal", "log_expense"] },
          title: { type: "string" },
          amount: { type: "number" },
          date: { type: "string", description: "YYYY-MM-DD (due date, goal target date, or expense date)" },
          frequency: { type: "string", enum: ["ONCE", "WEEKLY", "BIWEEKLY", "MONTHLY", "QUARTERLY", "YEARLY"] },
          category: { type: "string" },
        },
        required: ["type", "title"],
      },
    },
  },
];

export function runTool(name: string, args: Record<string, unknown>, snap: CoachSnapshot, actions: ProposedAction[]): unknown {
  const num = (v: unknown, d = 0) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && !isNaN(Number(v)) ? Number(v) : d);
  switch (name) {
    case "compare_debt_payoff": {
      const extra = num(args.extra_monthly);
      const accts = snap.accounts.map((a) => ({ ...a, archived: false }));
      const strip = (r: ReturnType<typeof simulatePayoff>) => ({
        months: Number.isFinite(r.months) ? r.months : "never (payments don't cover interest)",
        totalInterest: r.totalInterest,
        debtFreeDate: r.debtFreeDate,
        payoffOrder: r.order.map((o) => `${o.name} (month ${o.paidOffMonth})`),
      });
      return { extraMonthly: extra, avalanche: strip(simulatePayoff(accts, extra, "avalanche")), snowball: strip(simulatePayoff(accts, extra, "snowball")), minimumsOnly: strip(simulatePayoff(accts, 0, "avalanche")) };
    }
    case "project_savings": {
      const r = projectSavings(num(args.starting_amount), num(args.monthly_contribution), Math.max(1, Math.min(600, Math.round(num(args.months, 12)))), num(args.annual_return_pct, 4) / 100);
      return { months: r.months, contributions: r.contributions, growth: r.growth, finalBalance: r.finalBalance };
    }
    case "check_affordability":
      return checkAffordability(snap.summary as Summary, num(args.amount), Boolean(args.recurring));
    case "propose_action": {
      const t = String(args.type);
      if (t !== "create_reminder" && t !== "create_goal" && t !== "log_expense") return { error: "unknown action type" };
      const action: ProposedAction = {
        type: t,
        title: String(args.title ?? "").slice(0, 120),
        amount: args.amount != null ? num(args.amount) : undefined,
        date: typeof args.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(args.date) ? args.date : undefined,
        frequency: typeof args.frequency === "string" ? args.frequency : undefined,
        category: typeof args.category === "string" ? args.category : undefined,
      };
      if (actions.length < 5) actions.push(action);
      return { ok: true, note: "Shown to the user as a one-tap suggestion." };
    }
    default:
      return { error: `unknown tool ${name}` };
  }
}

// ---------- prompts ----------

function systemPrompt(snap: CoachSnapshot) {
  return [
    "You are FinBud, a friendly, sharp personal finance coach inside the FinBud budgeting app.",
    `Today is ${snap.today}. All amounts are in ${snap.currency}.`,
    "Use the user's real numbers below. Use tools for any math about debt payoff, savings growth or affordability instead of estimating.",
    "When a concrete next step would help (a reminder for a due payment, a savings goal, logging an expense the user mentions), call propose_action.",
    "Be concise: short paragraphs or a few bullets, plain language, specific amounts. No disclaimers longer than one short sentence.",
    "You give general educational guidance, not regulated financial, tax or legal advice; suggest a professional for complex situations.",
    "USER'S FINANCES (JSON):",
    JSON.stringify(snap),
  ].join("\n");
}

// ---------- provider call ----------

interface OAMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: { id: string; type: "function"; function: { name: string; arguments: string } }[];
  tool_call_id?: string;
}

async function chatCompletion(cfg: ProviderConfig, body: Record<string, unknown>) {
  const f = cfg.fetchImpl ?? fetch;
  const url = cfg.baseUrl.replace(/\/+$/, "") + "/chat/completions";
  const res = await f(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${cfg.apiKey}`,
      "api-key": cfg.apiKey ?? "", // Azure AI Foundry style
    },
    body: JSON.stringify({ model: cfg.model, ...body }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`AI provider error ${res.status}: ${text.slice(0, 300)}`);
  }
  return (await res.json()) as { choices: { message: OAMessage; finish_reason: string }[] };
}

export async function runCoach(
  mode: "chat" | "insights",
  messages: ChatMessage[],
  snap: CoachSnapshot,
  cfg: ProviderConfig,
): Promise<CoachResult> {
  if (!hasKey(cfg.apiKey)) return mode === "insights" ? rulesInsights(snap) : rulesReply(messages, snap);

  try {
    if (mode === "insights") {
      const out = await chatCompletion(cfg, {
        messages: [
          { role: "system", content: systemPrompt(snap) },
          {
            role: "user",
            content:
              'Give me my 4 most valuable money insights right now. Reply ONLY with JSON: {"insights":[{"severity":"critical|warning|info|good","title":"max 70 chars, with a number","detail":"one or two sentences with a specific action"}]}',
          },
        ],
        response_format: { type: "json_object" },
        temperature: 0.3,
      });
      const raw = out.choices[0]?.message?.content ?? "{}";
      const parsed = JSON.parse(raw.replace(/^```(json)?|```$/g, "").trim()) as { insights?: CoachResult["insights"] };
      return { reply: "", actions: [], toolsUsed: [], provider: "llm", insights: (parsed.insights ?? []).slice(0, 6) };
    }

    const actions: ProposedAction[] = [];
    const toolsUsed: string[] = [];
    const convo: OAMessage[] = [{ role: "system", content: systemPrompt(snap) }, ...messages.slice(-12).map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }))];
    for (let step = 0; step < 6; step++) {
      const out = await chatCompletion(cfg, { messages: convo, tools: TOOLS, tool_choice: "auto", temperature: 0.4 });
      const msg = out.choices[0]?.message;
      if (!msg) break;
      if (msg.tool_calls && msg.tool_calls.length > 0) {
        convo.push({ role: "assistant", content: msg.content ?? null, tool_calls: msg.tool_calls });
        for (const call of msg.tool_calls) {
          let args: Record<string, unknown> = {};
          try {
            args = JSON.parse(call.function.arguments || "{}");
          } catch {
            /* keep empty */
          }
          toolsUsed.push(call.function.name);
          const result = runTool(call.function.name, args, snap, actions);
          convo.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(result) });
        }
        continue;
      }
      return { reply: msg.content ?? "", actions, toolsUsed, provider: "llm" };
    }
    return { reply: "I ran a few calculations but couldn't finish. Try asking in a simpler way.", actions, toolsUsed, provider: "llm" };
  } catch (err) {
    console.error("coach provider failure", err);
    const fallback = mode === "insights" ? rulesInsights(snap) : rulesReply(messages, snap);
    return { ...fallback, reply: fallback.reply ? `${fallback.reply}\n\n_(The AI service is unavailable right now, so this answer comes from FinBud's built-in rules.)_` : fallback.reply };
  }
}

// ---------- no-key fallback ----------

function rulesInsights(snap: CoachSnapshot): CoachResult {
  return { reply: "", actions: [], toolsUsed: [], provider: "rules", insights: snap.ruleInsights.map((i) => ({ ...i, detail: "" })) };
}

export function rulesReply(messages: ChatMessage[], snap: CoachSnapshot): CoachResult {
  const q = (messages.filter((m) => m.role === "user").pop()?.content ?? "").toLowerCase();
  const fmt = money(snap);
  const s = snap.summary;
  const amountMatch = q.replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*(k)?/);
  const amount = amountMatch ? Number(amountMatch[1]) * (amountMatch[2] ? 1000 : 1) : 0;
  const actions: ProposedAction[] = [];

  if (/(afford|buy|purchase|spend on)/.test(q) && amount > 0) {
    const recurring = /(month|monthly|per month|\/mo|subscription|rent|lease)/.test(q);
    const r = checkAffordability(s as Summary, amount, recurring);
    const verdict = r.verdict === "comfortable" ? "Yes, comfortably." : r.verdict === "tight" ? "You can, but it's tight." : "I wouldn't right now.";
    return {
      reply: `${verdict} ${r.reason}\n\n- Monthly surplus after: **${fmt(r.surplusAfter)}**\n- Cash after: **${fmt(r.cashAfter)}**${r.emergencyMonthsAfter != null ? `\n- Emergency cushion: **${r.emergencyMonthsAfter.toFixed(1)} months**` : ""}`,
      actions,
      toolsUsed: ["check_affordability"],
      provider: "rules",
    };
  }
  if (/(debt|loan|pay ?off|credit card|interest)/.test(q)) {
    const extra = amount > 0 ? amount : Math.max(0, Math.round(s.monthlySurplus * 0.5));
    const accts = snap.accounts.map((a) => ({ ...a, archived: false }));
    const av = simulatePayoff(accts, extra, "avalanche");
    const sb = simulatePayoff(accts, extra, "snowball");
    if (!Number.isFinite(av.months)) return { reply: "At your current payments your debt never gets paid off, because interest grows faster than you pay. Raise payments on the highest-APR debt first.", actions, toolsUsed: ["compare_debt_payoff"], provider: "rules" };
    if (accts.every((a) => !["CREDIT_CARD", "LOAN", "MORTGAGE", "AUTO_LOAN", "STUDENT_LOAN", "PERSONAL_DEBT", "BNPL", "OTHER_DEBT"].includes(a.type))) return { reply: "You have no debts recorded. Nice! Put your surplus toward your emergency fund and goals.", actions, toolsUsed: [], provider: "rules" };
    return {
      reply: `With **${fmt(extra)}/month** extra on top of minimums:\n\n- **Avalanche** (highest APR first): debt-free in **${av.months} months**, ${fmt(av.totalInterest)} interest.\n- **Snowball** (smallest first): **${sb.months} months**, ${fmt(sb.totalInterest)} interest.\n\nAvalanche saves the most money${sb.totalInterest - av.totalInterest > 1 ? ` (${fmt(sb.totalInterest - av.totalInterest)})` : ""}; snowball gives quicker wins. Pay-off order: ${av.order.map((o) => o.name).join(" → ")}.`,
      actions,
      toolsUsed: ["compare_debt_payoff"],
      provider: "rules",
    };
  }
  if (/(save|saving|invest|emergency|goal)/.test(q)) {
    const monthly = amount > 0 ? amount : Math.max(0, Math.round(s.monthlySurplus));
    const p1 = projectSavings(s.liquidCash, monthly, 12, 0.04);
    const p5 = projectSavings(s.liquidCash, monthly, 60, 0.04);
    return {
      reply: `Saving **${fmt(monthly)}/month** at ~4% (high-yield savings):\n\n- In 1 year: **${fmt(p1.finalBalance)}**\n- In 5 years: **${fmt(p5.finalBalance)}** (${fmt(p5.growth)} of that is interest)\n\nA good order: 1) one month of expenses as a buffer, 2) employer match, 3) high-APR debt, 4) 3-6 months emergency fund (${fmt(s.monthlyOutflow * 3)}-${fmt(s.monthlyOutflow * 6)}), 5) invest for the long term.`,
      actions,
      toolsUsed: ["project_savings"],
      provider: "rules",
    };
  }
  const status = s.status === "negative" ? `you're **${fmt(Math.abs(s.monthlySurplus))} short** each month` : `you're **${fmt(s.monthlySurplus)} ahead** each month`;
  return {
    reply: `Here's where you stand: net worth **${fmt(s.netWorth)}**, and ${status}. Health score **${s.healthScore}/100**.\n\n${snap.ruleInsights
      .slice(0, 3)
      .map((i) => `- ${i.title}`)
      .join("\n")}\n\nAsk me things like "Can I afford a $1,200 laptop?", "How fast can I pay off my debt with $300 extra?" or "How much will I have if I save $500 a month?"`,
    actions,
    toolsUsed: [],
    provider: "rules",
  };
}
