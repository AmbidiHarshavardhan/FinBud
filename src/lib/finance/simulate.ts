// What-if simulations used by the dashboard and the AI agent's tools.
import { addMonths, futureValue, isLiability, round2, toISODate } from "./engine";
import type { Summary } from "./engine";
import type { Account, Goal } from "./types";

export type PayoffStrategy = "avalanche" | "snowball";

export interface PayoffResult {
  strategy: PayoffStrategy;
  months: number;
  totalInterest: number;
  totalPaid: number;
  debtFreeDate: string | null;
  order: { name: string; paidOffMonth: number }[];
  /** remaining total debt at the end of each month */
  curve: number[];
  /** true when payments can't keep up with interest */
  neverPaysOff: boolean;
}

/**
 * Month-by-month payoff simulation. Every debt gets its minimum; the extra
 * money (plus minimums freed from paid-off debts) goes to the target debt:
 * highest APR first (avalanche) or smallest balance first (snowball).
 */
export function simulatePayoff(
  accounts: Pick<Account, "name" | "type" | "balance" | "apr" | "minPayment" | "archived">[],
  extraMonthly: number,
  strategy: PayoffStrategy,
  now = new Date(),
  maxMonths = 600,
): PayoffResult {
  const debts = accounts
    .filter((a) => !a.archived && isLiability(a.type) && a.balance > 0)
    .map((a) => ({
      name: a.name,
      balance: a.balance,
      rate: (a.apr ?? 0) / 100 / 12,
      min: Math.max(a.minPayment ?? 0, Math.min(a.balance, 25)),
    }));
  const budget = debts.reduce((s, d) => s + d.min, 0) + Math.max(0, extraMonthly);
  const order: PayoffResult["order"] = [];
  const curve: number[] = [];
  let totalInterest = 0;
  let totalPaid = 0;
  let month = 0;

  const pickOrder = () =>
    debts
      .filter((d) => d.balance > 0.005)
      .sort((a, b) => (strategy === "avalanche" ? b.rate - a.rate || a.balance - b.balance : a.balance - b.balance || b.rate - a.rate));

  while (debts.some((d) => d.balance > 0.005) && month < maxMonths) {
    month++;
    for (const d of debts) {
      if (d.balance <= 0.005) continue;
      const interest = d.balance * d.rate;
      d.balance += interest;
      totalInterest += interest;
    }
    let remaining = budget;
    for (const d of debts) {
      if (d.balance <= 0.005) continue;
      const pay = Math.min(d.min, d.balance, remaining);
      d.balance -= pay;
      remaining -= pay;
      totalPaid += pay;
    }
    for (const d of pickOrder()) {
      if (remaining <= 0) break;
      const pay = Math.min(d.balance, remaining);
      d.balance -= pay;
      remaining -= pay;
      totalPaid += pay;
    }
    for (const d of debts) {
      if (d.balance <= 0.005 && !order.find((o) => o.name === d.name)) {
        d.balance = 0;
        order.push({ name: d.name, paidOffMonth: month });
      }
    }
    curve.push(round2(debts.reduce((s, d) => s + d.balance, 0)));
  }
  const neverPaysOff = debts.some((d) => d.balance > 0.005);
  return {
    strategy,
    months: neverPaysOff ? Infinity : month,
    totalInterest: round2(totalInterest),
    totalPaid: round2(totalPaid),
    debtFreeDate: neverPaysOff || debts.length === 0 ? (debts.length === 0 ? toISODate(now) : null) : toISODate(addMonths(now, month)),
    order,
    curve,
    neverPaysOff,
  };
}

export interface SavingsProjection {
  months: number;
  contributions: number;
  growth: number;
  finalBalance: number;
  curve: number[];
}

export function projectSavings(start: number, monthlyContribution: number, months: number, annualReturn = 0.05): SavingsProjection {
  const curve: number[] = [];
  for (let m = 1; m <= months; m++) curve.push(round2(futureValue(start, annualReturn, m / 12, monthlyContribution)));
  const finalBalance = curve[curve.length - 1] ?? start;
  const contributions = monthlyContribution * months;
  return { months, contributions: round2(contributions), growth: round2(finalBalance - start - contributions), finalBalance, curve };
}

export interface GoalForecast {
  goal: Goal;
  remaining: number;
  progress: number;
  monthsAtCurrentPace: number | null;
  requiredMonthly: number | null;
  onTrack: boolean | null;
}

/** Splits the monthly surplus evenly across unfinished goals to forecast each one. */
export function forecastGoals(goals: Goal[], monthlySurplus: number, now = new Date()): GoalForecast[] {
  const open = goals.filter((g) => g.savedAmount < g.targetAmount);
  const share = open.length > 0 && monthlySurplus > 0 ? monthlySurplus / open.length : 0;
  return goals.map((goal) => {
    const remaining = Math.max(0, goal.targetAmount - goal.savedAmount);
    const progress = goal.targetAmount > 0 ? Math.min(1, goal.savedAmount / goal.targetAmount) : 0;
    const monthsAtCurrentPace = remaining === 0 ? 0 : share > 0 ? Math.ceil(remaining / share) : null;
    let requiredMonthly: number | null = null;
    let onTrack: boolean | null = null;
    if (goal.targetDate && remaining > 0) {
      const target = new Date(goal.targetDate);
      const monthsLeft = Math.max(1, (target.getFullYear() - now.getFullYear()) * 12 + (target.getMonth() - now.getMonth()));
      requiredMonthly = round2(remaining / monthsLeft);
      onTrack = share >= requiredMonthly;
    }
    return { goal, remaining: round2(remaining), progress, monthsAtCurrentPace, requiredMonthly, onTrack };
  });
}

export interface Affordability {
  amount: number;
  recurring: boolean;
  verdict: "comfortable" | "tight" | "not-recommended";
  surplusAfter: number;
  cashAfter: number;
  emergencyMonthsAfter: number | null;
  reason: string;
}

/** Can the user afford a purchase (one-off) or a new monthly commitment (recurring)? */
export function checkAffordability(summary: Summary, amount: number, recurring: boolean): Affordability {
  const surplusAfter = recurring ? summary.monthlySurplus - amount : summary.monthlySurplus;
  const cashAfter = recurring ? summary.liquidCash : summary.liquidCash - amount;
  const outflow = summary.monthlyOutflow + (recurring ? amount : 0);
  const emergencyMonthsAfter = outflow > 0 ? cashAfter / outflow : null;
  let verdict: Affordability["verdict"] = "comfortable";
  let reason = "";
  if (recurring) {
    if (surplusAfter < 0) {
      verdict = "not-recommended";
      reason = "This would push your monthly budget negative.";
    } else if (summary.monthlyIncome > 0 && surplusAfter / summary.monthlyIncome < 0.1) {
      verdict = "tight";
      reason = "You'd keep less than 10% of income as savings.";
    } else reason = "You'd still save a healthy share of income every month.";
  } else {
    if (cashAfter < 0) {
      verdict = "not-recommended";
      reason = "You don't have enough cash; this would go on debt.";
    } else if (emergencyMonthsAfter != null && emergencyMonthsAfter < 3) {
      verdict = "tight";
      reason = "It would leave under 3 months of expenses in cash.";
    } else reason = "Your emergency cushion stays above 3 months.";
  }
  return { amount, recurring, verdict, surplusAfter: round2(surplusAfter), cashAfter: round2(cashAfter), emergencyMonthsAfter, reason };
}
