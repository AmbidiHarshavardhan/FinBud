// A compact, privacy-light summary of the user's finances that is sent to the
// AI coach. No account numbers or notes are included, just the numbers it needs.
import { groupAccounts, type Summary } from "./engine";
import type { Insight } from "./insights";
import type { AccountType, FinanceData } from "./types";

export interface CoachSnapshot {
  currency: string;
  today: string;
  summary: Pick<
    Summary,
    | "totalAssets"
    | "totalLiabilities"
    | "netWorth"
    | "liquidCash"
    | "invested"
    | "creditCardDebt"
    | "creditUtilization"
    | "monthlyIncome"
    | "monthlyBenefits"
    | "monthlyRecurring"
    | "monthlyEssential"
    | "monthlyDebtPayments"
    | "monthlyVariableSpend"
    | "monthlyOutflow"
    | "monthlySurplus"
    | "status"
    | "savingsRate"
    | "debtToIncome"
    | "emergencyMonths"
    | "weightedApr"
    | "healthScore"
  >;
  accounts: { name: string; type: AccountType; balance: number; apr?: number | null; minPayment?: number | null; creditLimit?: number | null }[];
  recurring: { name: string; category: string; monthly: number; essential: boolean }[];
  goals: { name: string; target: number; saved: number; targetDate?: string | null }[];
  spendingThisMonth: { category: string; amount: number }[];
  last6Months: { month: string; income: number; spending: number }[];
  accidental: { last12Months: number; count: number };
  majorExpenses: { date: string; description: string; amount: number; category: string }[];
  ruleInsights: { severity: string; title: string }[];
}

export function buildSnapshot(data: FinanceData, s: Summary, insights: Insight[], currency: string, now = new Date()): CoachSnapshot {
  const { assets, liabilities } = groupAccounts(data.accounts);
  return {
    currency,
    today: now.toISOString().slice(0, 10),
    summary: {
      totalAssets: s.totalAssets,
      totalLiabilities: s.totalLiabilities,
      netWorth: s.netWorth,
      liquidCash: s.liquidCash,
      invested: s.invested,
      creditCardDebt: s.creditCardDebt,
      creditUtilization: s.creditUtilization,
      monthlyIncome: s.monthlyIncome,
      monthlyBenefits: s.monthlyBenefits,
      monthlyRecurring: s.monthlyRecurring,
      monthlyEssential: s.monthlyEssential,
      monthlyDebtPayments: s.monthlyDebtPayments,
      monthlyVariableSpend: s.monthlyVariableSpend,
      monthlyOutflow: s.monthlyOutflow,
      monthlySurplus: s.monthlySurplus,
      status: s.status,
      savingsRate: s.savingsRate,
      debtToIncome: s.debtToIncome,
      emergencyMonths: s.emergencyMonths,
      weightedApr: s.weightedApr,
      healthScore: s.healthScore,
    },
    accounts: [...assets, ...liabilities].map((a) => ({
      name: a.name,
      type: a.type,
      balance: a.balance,
      apr: a.apr,
      minPayment: a.minPayment,
      creditLimit: a.creditLimit,
    })),
    recurring: data.expenses.map((e) => ({
      name: e.name,
      category: e.category,
      monthly: Math.round(e.amount * ({ WEEKLY: 52 / 12, BIWEEKLY: 26 / 12, SEMIMONTHLY: 2, MONTHLY: 1, QUARTERLY: 1 / 3, YEARLY: 1 / 12, ONCE: 0 }[e.frequency]) * 100) / 100,
      essential: !!e.essential,
    })),
    goals: data.goals.map((g) => ({ name: g.name, target: g.targetAmount, saved: g.savedAmount, targetDate: g.targetDate })),
    spendingThisMonth: s.spendingByCategory.slice(0, 8),
    last6Months: s.monthlyFlows.slice(-6).map((m) => ({ month: m.month, income: m.income, spending: m.spending })),
    accidental: { last12Months: s.accidental.last12Months, count: s.accidental.count },
    majorExpenses: s.majorExpenses.slice(0, 8).map((t) => ({ date: t.date, description: t.description, amount: t.amount, category: t.category })),
    ruleInsights: insights.slice(0, 6).map((i) => ({ severity: i.severity, title: i.title })),
  };
}
