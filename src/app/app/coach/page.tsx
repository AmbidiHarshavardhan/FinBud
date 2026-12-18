"use client";
import clsx from "clsx";
import { ArrowUp, Bot, Check, Plus, RotateCcw, Sparkles, Wrench } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Badge, Button, Card } from "@/components/ui";
import { useFinance } from "@/lib/store/finance-context";
import type { ChatMessage, ProposedAction } from "@/lib/coach/agent";
import { toISODate } from "@/lib/finance/engine";

interface Turn extends ChatMessage {
  actions?: ProposedAction[];
  toolsUsed?: string[];
  provider?: string;
  applied?: number[];
}

const SUGGESTIONS = [
  "How am I doing this month?",
  "Can I afford a $1,200 laptop?",
  "What's the fastest way to pay off my debt with $300 extra a month?",
  "How much will I have in 5 years if I save $500 a month?",
  "Where can I cut spending?",
  "Remind me to pay my credit card on the 21st",
];

const TOOL_LABEL: Record<string, string> = {
  compare_debt_payoff: "Ran debt payoff simulation",
  project_savings: "Projected savings growth",
  check_affordability: "Checked affordability",
  propose_action: "Prepared a suggestion",
};

/** Tiny, safe markdown: **bold**, _italic_, bullet lists, paragraphs. */
function Markdown({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/);
  const inline = (s: string, k: string) =>
    s.split(/(\*\*[^*]+\*\*|_[^_]+_)/g).map((part, i) =>
      part.startsWith("**") && part.endsWith("**") ? (
        <strong key={`${k}-${i}`}>{part.slice(2, -2)}</strong>
      ) : part.startsWith("_") && part.endsWith("_") && part.length > 2 ? (
        <em key={`${k}-${i}`} className="text-ink-2">
          {part.slice(1, -1)}
        </em>
      ) : (
        <span key={`${k}-${i}`}>{part}</span>
      ),
    );
  return (
    <div className="flex flex-col gap-2 text-[14px] leading-relaxed">
      {blocks.map((b, bi) => {
        const lines = b.split("\n");
        if (lines.every((l) => /^\s*([-*•]|\d+[.)])\s+/.test(l)))
          return (
            <ul key={bi} className="ml-4 list-disc space-y-1 marker:text-ink-3">
              {lines.map((l, li) => (
                <li key={li}>{inline(l.replace(/^\s*([-*•]|\d+[.)])\s+/, ""), `${bi}-${li}`)}</li>
              ))}
            </ul>
          );
        return (
          <p key={bi}>
            {lines.map((l, li) => (
              <span key={li}>
                {li > 0 && <br />}
                {inline(l.replace(/^#+\s*/, ""), `${bi}-${li}`)}
              </span>
            ))}
          </p>
        );
      })}
    </div>
  );
}

const STORE = "finbud:coach-chat";

export default function CoachPage() {
  const f = useFinance();
  const [turns, setTurns] = useState<Turn[]>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(STORE) ?? "[]") as Turn[];
    } catch {
      return [];
    }
  });
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    sessionStorage.setItem(STORE, JSON.stringify(turns.slice(-30)));
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns, busy]);

  async function send(text: string) {
    const q = text.trim();
    if (!q || busy) return;
    setInput("");
    const next: Turn[] = [...turns, { role: "user", content: q }];
    setTurns(next);
    setBusy(true);
    try {
      const r = await f.backend.askCoach(
        "chat",
        next.map(({ role, content }) => ({ role, content })),
        f.snapshot(),
      );
      setTurns([...next, { role: "assistant", content: r.reply || "I couldn't come up with an answer. Try rephrasing?", actions: r.actions, toolsUsed: r.toolsUsed, provider: r.provider }]);
    } catch (e) {
      setTurns([...next, { role: "assistant", content: `Sorry, I couldn't reach the coach: ${e instanceof Error ? e.message : "unknown error"}` }]);
    } finally {
      setBusy(false);
    }
  }

  async function apply(turnIndex: number, actionIndex: number, a: ProposedAction) {
    const today = toISODate(new Date());
    if (a.type === "create_reminder")
      await f.create("reminders", { title: a.title, dueDate: a.date ?? today, amount: a.amount ?? null, kind: "BILL", frequency: a.frequency ?? "MONTHLY", done: false });
    else if (a.type === "create_goal") await f.create("goals", { name: a.title, targetAmount: a.amount ?? 1000, savedAmount: 0, targetDate: a.date ?? null, emoji: "🎯" });
    else if (a.type === "log_expense") await f.create("transactions", { description: a.title, amount: a.amount ?? 0, date: a.date ?? today, category: a.category ?? "Other", kind: "EXPENSE" });
    setTurns((ts) => ts.map((t, i) => (i === turnIndex ? { ...t, applied: [...(t.applied ?? []), actionIndex] } : t)));
  }

  return (
    <div className="flex h-[calc(100dvh-12rem)] min-h-[480px] flex-col lg:h-[calc(100dvh-8rem)]">
      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight md:text-[28px]">
            AI coach <Sparkles className="h-5 w-5 text-brand" />
          </h1>
          <p className="mt-1 text-sm text-ink-2">Ask anything about your money. It sees your live numbers and runs the math.</p>
        </div>
        {turns.length > 0 && (
          <Button variant="ghost" size="sm" onClick={() => setTurns([])}>
            <RotateCcw className="h-4 w-4" /> New chat
          </Button>
        )}
      </div>

      <Card className="flex min-h-0 flex-1 flex-col p-0">
        <div className="flex-1 overflow-y-auto p-4 md:p-6">
          {turns.length === 0 ? (
            <div className="mx-auto flex max-w-xl flex-col items-center gap-5 py-6 text-center">
              <div className="rounded-2xl bg-brand-soft p-4 text-brand">
                <Bot className="h-8 w-8" />
              </div>
              <div>
                <p className="text-lg font-semibold">Hi! I&apos;m your FinBud coach.</p>
                <p className="mt-1 text-sm text-ink-2">
                  Net worth {f.fmt(f.summary.netWorth)}, {f.summary.monthlySurplus >= 0 ? `${f.fmt(f.summary.monthlySurplus)} surplus` : `${f.fmt(-f.summary.monthlySurplus)} shortfall`} a month. Where should we start?
                </p>
              </div>
              <div className="grid w-full gap-2 sm:grid-cols-2">
                {SUGGESTIONS.map((s) => (
                  <button key={s} onClick={() => send(s)} className="rounded-xl border border-line px-3 py-2.5 text-left text-[13px] text-ink transition hover:border-brand hover:bg-brand-soft">
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto flex max-w-3xl flex-col gap-5">
              {turns.map((t, i) => (
                <div key={i} className={clsx("flex gap-3", t.role === "user" && "justify-end")}>
                  {t.role === "assistant" && (
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                      <Bot className="h-4 w-4" />
                    </div>
                  )}
                  <div className={clsx("max-w-[85%]", t.role === "user" ? "rounded-2xl rounded-br-md bg-brand px-4 py-2.5 text-[14px] text-brand-ink" : "min-w-0 flex-1")}>
                    {t.role === "user" ? (
                      t.content
                    ) : (
                      <>
                        {t.toolsUsed && t.toolsUsed.length > 0 && (
                          <div className="mb-2 flex flex-wrap gap-1.5">
                            {[...new Set(t.toolsUsed)].map((tool) => (
                              <Badge key={tool}>
                                <Wrench className="h-3 w-3" /> {TOOL_LABEL[tool] ?? tool}
                              </Badge>
                            ))}
                          </div>
                        )}
                        <Markdown text={t.content} />
                        {t.actions && t.actions.length > 0 && (
                          <div className="mt-3 flex flex-col gap-2">
                            {t.actions.map((a, k) => {
                              const done = t.applied?.includes(k);
                              return (
                                <div key={k} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface-2 px-3 py-2">
                                  <div className="min-w-0 text-[13px]">
                                    <p className="font-medium">{a.title}</p>
                                    <p className="text-[12px] text-ink-3">
                                      {a.type === "create_reminder" ? "Reminder" : a.type === "create_goal" ? "Goal" : "Expense"}
                                      {a.amount != null ? ` · ${f.fmt(a.amount)}` : ""}
                                      {a.date ? ` · ${a.date}` : ""}
                                      {a.frequency ? ` · ${a.frequency.toLowerCase()}` : ""}
                                    </p>
                                  </div>
                                  <Button size="sm" variant={done ? "secondary" : "primary"} disabled={done} onClick={() => apply(i, k, a)}>
                                    {done ? (
                                      <>
                                        <Check className="h-4 w-4" /> Added
                                      </>
                                    ) : (
                                      <>
                                        <Plus className="h-4 w-4" /> Add
                                      </>
                                    )}
                                  </Button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                        {t.provider === "rules" && <p className="mt-2 text-[11px] text-ink-3">Answered by FinBud&apos;s built-in engine. Add an AI key for open-ended answers.</p>}
                      </>
                    )}
                  </div>
                </div>
              ))}
              {busy && (
                <div className="flex gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-soft text-brand">
                    <Bot className="h-4 w-4" />
                  </div>
                  <div className="flex items-center gap-1 py-2" aria-label="Thinking">
                    {[0, 1, 2].map((d) => (
                      <span key={d} className="h-2 w-2 animate-bounce rounded-full bg-ink-3" style={{ animationDelay: `${d * 0.15}s` }} />
                    ))}
                  </div>
                </div>
              )}
              <div ref={endRef} />
            </div>
          )}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send(input);
          }}
          className="border-t border-line p-3 md:p-4"
        >
          <div className="mx-auto flex max-w-3xl items-end gap-2 rounded-2xl border border-line-strong bg-surface px-3 py-2 focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/15">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send(input);
                }
              }}
              rows={1}
              placeholder="Ask about budgets, debt, savings, purchases…"
              className="max-h-40 min-h-[24px] flex-1 resize-none bg-transparent py-1.5 text-[14px] outline-none placeholder:text-ink-3"
              aria-label="Message the coach"
            />
            <button type="submit" disabled={!input.trim() || busy} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand text-brand-ink transition disabled:opacity-40" aria-label="Send">
              <ArrowUp className="h-4 w-4" />
            </button>
          </div>
          <p className="mx-auto mt-2 max-w-3xl text-center text-[11px] text-ink-3">General guidance, not professional financial advice.</p>
        </form>
      </Card>
    </div>
  );
}
