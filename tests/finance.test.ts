import { test } from "node:test";
import assert from "node:assert/strict";
import { summarize, toMonthly, futureValue } from "../src/lib/finance/engine";
import { simulatePayoff, checkAffordability, forecastGoals } from "../src/lib/finance/simulate";
import { buildInsights, upcomingPayments } from "../src/lib/finance/insights";
import { buildICS, googleCalendarUrl } from "../src/lib/finance/calendar";
import { buildSnapshot } from "../src/lib/finance/snapshot";
import { runCoach, rulesReply } from "../src/lib/coach/agent";
import { buildDemoData } from "../src/lib/store/demo-data";
import type { FinanceData } from "../src/lib/finance/types";

const NOW = new Date(2026, 11, 18); // Dec 18, 2026
const fmt = (n: number) => `$${Math.round(n)}`;

function base(): FinanceData {
  return {
    accounts: [
      { id: "a1", name: "Checking", type: "CHECKING", balance: 5000 },
      { id: "a2", name: "Card", type: "CREDIT_CARD", balance: 2000, creditLimit: 5000, apr: 24, minPayment: 60, dueDay: 21 },
      { id: "a3", name: "Car", type: "AUTO_LOAN", balance: 8000, apr: 6, minPayment: 300, dueDay: 5 },
    ],
    incomes: [{ id: "i1", name: "Salary", amount: 2000, frequency: "BIWEEKLY" }],
    expenses: [{ id: "e1", name: "Rent", category: "Housing", amount: 1500, frequency: "MONTHLY", dueDay: 1, essential: true }],
    benefits: [],
    transactions: [
      { id: "t1", date: "2026-12-03", description: "Food", amount: 400, category: "Groceries", kind: "EXPENSE" },
      { id: "t2", date: "2026-12-10", description: "Tow", amount: 300, category: "Repairs", kind: "EXPENSE", isAccidental: true },
    ],
    goals: [{ id: "g1", name: "Fund", targetAmount: 6000, savedAmount: 1000 }],
    reminders: [],
    snapshots: [],
  };
}

test("frequency conversion", () => {
  assert.equal(toMonthly(100, "MONTHLY"), 100);
  assert.equal(Math.round(toMonthly(2000, "BIWEEKLY")), 4333);
  assert.equal(toMonthly(1200, "YEARLY"), 100);
});

test("summary math: net worth, surplus, ratios", () => {
  const s = summarize(base(), NOW);
  assert.equal(s.totalAssets, 5000);
  assert.equal(s.totalLiabilities, 10000);
  assert.equal(s.netWorth, -5000);
  assert.equal(s.monthlyDebtPayments, 360);
  assert.equal(s.monthlyVariableSpend, 700);
  // 4333.33 - 1500 - 360 - 700
  assert.equal(Math.round(s.monthlySurplus), 1773);
  assert.equal(s.status, "positive");
  assert.equal(s.creditUtilization, 0.4);
  assert.equal(s.accidental.last12Months, 300);
  assert.ok(s.healthScore > 0 && s.healthScore <= 100);
  assert.equal(s.spendingByCategory[0].category, "Groceries");
});

test("negative month is detected", () => {
  const d = base();
  d.expenses.push({ id: "e2", name: "Big", category: "Other", amount: 3000, frequency: "MONTHLY" });
  const s = summarize(d, NOW);
  assert.equal(s.status, "negative");
  const ins = buildInsights(d, s, fmt);
  assert.equal(ins[0].severity, "critical");
});

test("payoff: avalanche never costs more interest than snowball, and extra money helps", () => {
  const d = base();
  const min = simulatePayoff(d.accounts, 0, "avalanche");
  const av = simulatePayoff(d.accounts, 500, "avalanche");
  const sb = simulatePayoff(d.accounts, 500, "snowball");
  assert.ok(av.months < min.months);
  assert.ok(av.totalInterest <= sb.totalInterest + 0.01);
  assert.equal(av.order[0].name, "Card");
  assert.equal(av.order.length, 2);
});

test("payoff detects debt that never ends", () => {
  const r = simulatePayoff([{ name: "Loan", type: "LOAN", balance: 100000, apr: 30, minPayment: 25 }], 0, "avalanche");
  assert.equal(r.neverPaysOff, true);
});

test("affordability verdicts", () => {
  const s = summarize(base(), NOW);
  // only ~2 months of cash, so even a small purchase is "tight"
  assert.equal(checkAffordability(s, 200, false).verdict, "tight");
  assert.equal(checkAffordability({ ...s, liquidCash: 20000 }, 200, false).verdict, "comfortable");
  assert.equal(checkAffordability(s, 100, true).verdict, "comfortable");
  assert.equal(checkAffordability(s, 9000, false).verdict, "not-recommended");
  assert.equal(checkAffordability(s, 5000, true).verdict, "not-recommended");
});

test("future value", () => {
  assert.equal(futureValue(1000, 0, 1, 100), 2200);
  assert.ok(Math.abs(futureValue(1000, 0.12, 1) - 1126.83) < 0.01);
});

test("goal forecast", () => {
  const [g] = forecastGoals(base().goals, 1000, NOW);
  assert.equal(g.remaining, 5000);
  assert.equal(g.monthsAtCurrentPace, 5);
});

test("upcoming payments include bills and debts in order", () => {
  const up = upcomingPayments(base(), 30, NOW);
  assert.ok(up.length >= 3);
  assert.equal(up[0].date, "2026-12-21");
  assert.ok(up.some((u) => u.title === "Rent" && u.date === "2027-01-01"));
  const sorted = [...up].sort((a, b) => a.date.localeCompare(b.date));
  assert.deepEqual(up, sorted);
});

test("ICS export is valid-looking and escapes text", () => {
  const ics = buildICS([{ uid: "x", title: "Pay rent, now; ok", date: "2026-12-31", frequency: "MONTHLY" }], NOW);
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /DTSTART;VALUE=DATE:20261231/);
  assert.match(ics, /DTEND;VALUE=DATE:20270101/);
  assert.match(ics, /RRULE:FREQ=MONTHLY/);
  assert.match(ics, /SUMMARY:Pay rent\\, now\\; ok/);
  assert.match(ics, /END:VCALENDAR\r\n$/);
  assert.match(googleCalendarUrl({ uid: "x", title: "A", date: "2026-12-31", frequency: "ONCE" }), /dates=20261231%2F20270101/);
});

test("demo data produces a sensible dashboard", () => {
  const d = buildDemoData(NOW);
  const s = summarize(d, NOW);
  assert.ok(s.netWorth > 0);
  assert.ok(s.monthlySurplus > 0);
  assert.ok(s.accidental.count > 0);
});

const snap = () => {
  const d = base();
  const s = summarize(d, NOW);
  return buildSnapshot(d, s, buildInsights(d, s, fmt), "USD", NOW);
};

test("coach falls back to rules without a key", async () => {
  const r = await runCoach("chat", [{ role: "user", content: "How fast can I pay off my debt with $400 extra?" }], snap(), { apiKey: "none", baseUrl: "", model: "" });
  assert.equal(r.provider, "rules");
  assert.match(r.reply, /Avalanche/);
  const a = rulesReply([{ role: "user", content: "can I afford a 300 dollar phone" }], snap());
  assert.match(a.reply, /comfortabl|tight|wouldn't/);
});

test("coach agent loop runs tools against an OpenAI-compatible API", async () => {
  const calls: unknown[] = [];
  let n = 0;
  const fakeFetch = (async (url: string, init: RequestInit) => {
    calls.push({ url, body: JSON.parse(String(init.body)) });
    n++;
    const message =
      n === 1
        ? {
            role: "assistant",
            content: null,
            tool_calls: [
              { id: "c1", type: "function", function: { name: "compare_debt_payoff", arguments: '{"extra_monthly":300}' } },
              { id: "c2", type: "function", function: { name: "propose_action", arguments: '{"type":"create_reminder","title":"Pay card","amount":60,"date":"2026-12-21","frequency":"MONTHLY"}' } },
            ],
          }
        : { role: "assistant", content: "Pay the **Card** first." };
    return new Response(JSON.stringify({ choices: [{ message, finish_reason: "stop" }] }), { status: 200 });
  }) as unknown as typeof fetch;

  const r = await runCoach("chat", [{ role: "user", content: "help with debt" }], snap(), { apiKey: "k", baseUrl: "https://x.test/v1/", model: "m", fetchImpl: fakeFetch });
  assert.equal(r.provider, "llm");
  assert.equal(r.reply, "Pay the **Card** first.");
  assert.deepEqual(r.toolsUsed, ["compare_debt_payoff", "propose_action"]);
  assert.equal(r.actions[0].title, "Pay card");
  const second = calls[1] as { url: string; body: { messages: { role: string; content: string }[] } };
  assert.equal(second.url, "https://x.test/v1/chat/completions");
  const toolMsg = second.body.messages.find((m) => m.role === "tool")!;
  assert.match(toolMsg.content, /avalanche/);
});

test("coach survives a provider outage", async () => {
  const failing = (async () => new Response("quota", { status: 429 })) as unknown as typeof fetch;
  const r = await runCoach("chat", [{ role: "user", content: "hi" }], snap(), { apiKey: "k", baseUrl: "https://x.test", model: "m", fetchImpl: failing });
  assert.equal(r.provider, "rules");
  assert.match(r.reply, /unavailable/);
});
