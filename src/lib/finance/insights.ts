// Rule-based insights. Instant, offline and free, so the dashboard always has
// advice even without an AI key. The AI coach builds on these.
import { isLiability, toISODate, addMonths, parseISODate } from "./engine";
import type { Summary } from "./engine";
import { simulatePayoff } from "./simulate";
import type { FinanceData, Frequency, Reminder } from "./types";

export type Severity = "critical" | "warning" | "good" | "info";

export interface Insight {
  id: string;
  severity: Severity;
  title: string;
  detail: string;
}

const pct = (n: number) => `${Math.round(n * 100)}%`;

export function buildInsights(data: FinanceData, s: Summary, fmt: (n: number) => string): Insight[] {
  const out: Insight[] = [];
  const hasData = data.accounts.length + data.incomes.length + data.expenses.length + data.transactions.length > 0;
  if (!hasData) {
    return [
      {
        id: "start",
        severity: "info",
        title: "Add your first accounts",
        detail: "Start with your bank balance, cards and salary. FinBud does the math from there.",
      },
    ];
  }

  if (s.monthlyIncome === 0) {
    out.push({ id: "no-income", severity: "warning", title: "No income recorded", detail: "Add your salary or other income so FinBud can tell if you're ahead or behind each month." });
  } else if (s.status === "negative") {
    out.push({
      id: "negative",
      severity: "critical",
      title: `You're spending ${fmt(Math.abs(s.monthlySurplus))} more than you earn each month`,
      detail: "Cut variable spending first (dining, shopping, subscriptions), then look at recurring bills.",
    });
  } else if (s.savingsRate != null && s.savingsRate < 0.1) {
    out.push({ id: "low-save", severity: "warning", title: `You keep ${pct(s.savingsRate)} of your income`, detail: "Aim for at least 20%. Automating a transfer on payday is the easiest way to get there." });
  } else if (s.savingsRate != null) {
    out.push({ id: "saving", severity: "good", title: `Great job: you keep ${pct(s.savingsRate)} of your income`, detail: `That's about ${fmt(s.monthlySurplus)} a month you can put toward goals or investing.` });
  }

  if (s.emergencyMonths != null && s.emergencyMonths < 3) {
    const target = s.monthlyOutflow * 3;
    out.push({
      id: "emergency",
      severity: s.emergencyMonths < 1 ? "critical" : "warning",
      title: `Your cash covers ${s.emergencyMonths.toFixed(1)} months of expenses`,
      detail: `Build an emergency fund of at least ${fmt(target)} (3 months) in a high-yield savings account.`,
    });
  }

  if (s.creditUtilization != null && s.creditUtilization > 0.3) {
    out.push({
      id: "util",
      severity: s.creditUtilization > 0.5 ? "critical" : "warning",
      title: `Credit card utilization is ${pct(s.creditUtilization)}`,
      detail: "Keeping it under 30% (ideally under 10%) helps your credit score. Pay cards down before the statement date.",
    });
  }

  const highApr = data.accounts.filter((a) => isLiability(a.type) && !a.archived && (a.apr ?? 0) >= 15 && a.balance > 0).sort((a, b) => (b.apr ?? 0) - (a.apr ?? 0));
  if (highApr.length > 0 && s.monthlySurplus > 0) {
    const base = simulatePayoff(data.accounts, 0, "avalanche");
    const boosted = simulatePayoff(data.accounts, Math.round(s.monthlySurplus * 0.5), "avalanche");
    if (Number.isFinite(base.months) && Number.isFinite(boosted.months) && base.totalInterest - boosted.totalInterest > 50) {
      out.push({
        id: "avalanche",
        severity: "info",
        title: `Pay off ${highApr[0].name} first (${highApr[0].apr}% APR)`,
        detail: `Putting half your surplus (${fmt(Math.round(s.monthlySurplus * 0.5))}/mo) toward debt saves ${fmt(base.totalInterest - boosted.totalInterest)} in interest and makes you debt-free ${base.months - boosted.months} months sooner.`,
      });
    }
  }

  if (s.accidental.last12Months > 0) {
    out.push({
      id: "accidental",
      severity: s.accidental.shareOfIncome != null && s.accidental.shareOfIncome > 0.03 ? "warning" : "info",
      title: `Unplanned expenses cost you ${fmt(s.accidental.last12Months)} this year`,
      detail: `If invested instead, that would grow to about ${fmt(s.accidental.opportunityCost10y)} in 10 years. A small "oops fund" keeps surprises off your cards.`,
    });
  }

  const subs = data.expenses.filter((e) => e.category === "Subscriptions");
  const subsMonthly = subs.reduce((a, e) => a + (e.frequency === "YEARLY" ? e.amount / 12 : e.amount), 0);
  if (subs.length >= 3) {
    out.push({ id: "subs", severity: "info", title: `${subs.length} subscriptions cost ${fmt(subsMonthly)}/month`, detail: "Review them once a quarter and cancel the ones you haven't used in 30 days." });
  }

  const match = data.benefits.find((b) => b.kind === "RETIREMENT_MATCH");
  if (!match && s.monthlyIncome > 0) {
    out.push({ id: "match", severity: "info", title: "Check for an employer retirement match", detail: "If your employer matches contributions, contributing enough to get the full match is an instant 50-100% return." });
  }

  if (s.monthlyIncome > 0 && s.thisMonth.spending > 0) {
    const top = s.spendingByCategory[0];
    if (top && top.amount > s.monthlyIncome * 0.15 && top.category !== "Housing") {
      out.push({ id: "top-cat", severity: "info", title: `${top.category} is your biggest spend this month`, detail: `${fmt(top.amount)} so far, ${pct(top.amount / s.monthlyIncome)} of monthly income.` });
    }
  }

  const order: Record<Severity, number> = { critical: 0, warning: 1, info: 2, good: 3 };
  return out.sort((a, b) => order[a.severity] - order[b.severity]);
}

export interface UpcomingPayment {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  amount: number | null;
  kind: "BILL" | "DEBT" | "CARD" | "SAVINGS" | "OTHER";
  source: "expense" | "account" | "reminder";
  autopay?: boolean;
  frequency: Frequency;
}

function nextDayOfMonth(day: number, from: Date) {
  const make = (y: number, m: number) => {
    const last = new Date(y, m + 1, 0).getDate();
    return new Date(y, m, Math.min(day, last));
  };
  let d = make(from.getFullYear(), from.getMonth());
  if (d < new Date(from.getFullYear(), from.getMonth(), from.getDate())) d = make(from.getFullYear(), from.getMonth() + 1);
  return d;
}

/** Every payment due in the next `days` days, from bills, debts and custom reminders. */
export function upcomingPayments(data: FinanceData, days = 45, now = new Date()): UpcomingPayment[] {
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
  const out: UpcomingPayment[] = [];
  const pushMonthly = (base: Omit<UpcomingPayment, "date">, day: number) => {
    let d = nextDayOfMonth(day, now);
    while (d <= end) {
      out.push({ ...base, id: `${base.id}-${toISODate(d)}`, date: toISODate(d) });
      d = nextDayOfMonth(day, new Date(d.getFullYear(), d.getMonth() + 1, 1));
    }
  };
  for (const e of data.expenses) {
    if (!e.dueDay) continue;
    if (e.frequency === "MONTHLY" || e.frequency === "SEMIMONTHLY" || e.frequency === "WEEKLY" || e.frequency === "BIWEEKLY") {
      pushMonthly({ id: `exp-${e.id}`, title: e.name, amount: e.amount, kind: "BILL", source: "expense", autopay: !!e.autopay, frequency: e.frequency }, e.dueDay);
    }
  }
  for (const a of data.accounts) {
    if (a.archived || !isLiability(a.type) || !a.dueDay || a.balance <= 0) continue;
    pushMonthly(
      { id: `acc-${a.id}`, title: `${a.name} payment`, amount: a.minPayment ?? null, kind: a.type === "CREDIT_CARD" ? "CARD" : "DEBT", source: "account", frequency: "MONTHLY" },
      a.dueDay,
    );
  }
  for (const r of data.reminders) {
    if (r.done) continue;
    let d = parseISODate(r.dueDate);
    const step = r.frequency === "YEARLY" ? 12 : r.frequency === "QUARTERLY" ? 3 : r.frequency === "ONCE" ? 0 : 1;
    let guard = 0;
    while (step > 0 && d < new Date(now.getFullYear(), now.getMonth(), now.getDate()) && guard++ < 500) d = addMonths(d, step);
    while (d <= end && guard++ < 500) {
      if (d >= new Date(now.getFullYear(), now.getMonth(), now.getDate()) || step === 0)
        out.push({ id: `rem-${r.id}-${toISODate(d)}`, title: r.title, date: toISODate(d), amount: r.amount ?? null, kind: r.kind, source: "reminder", frequency: r.frequency });
      if (step === 0) break;
      d = addMonths(d, step);
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

export function reminderFromPayment(p: UpcomingPayment): Omit<Reminder, "id"> {
  return { title: p.title, dueDate: p.date, amount: p.amount, kind: p.kind, frequency: p.frequency === "ONCE" ? "ONCE" : "MONTHLY", done: false };
}
