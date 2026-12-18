// FinBud's money math. Pure functions only: same inputs, same outputs.
import {
  ASSET_TYPES,
  LIABILITY_TYPES,
  type Account,
  type AccountType,
  type FinanceData,
  type Frequency,
  type Transaction,
} from "./types";

export const MONTHLY_FACTOR: Record<Frequency, number> = {
  WEEKLY: 52 / 12,
  BIWEEKLY: 26 / 12,
  SEMIMONTHLY: 2,
  MONTHLY: 1,
  QUARTERLY: 1 / 3,
  YEARLY: 1 / 12,
  ONCE: 0,
};

export const toMonthly = (amount: number, frequency: Frequency) => amount * MONTHLY_FACTOR[frequency];

const assetSet = new Set<string>(ASSET_TYPES);
const liabilitySet = new Set<string>(LIABILITY_TYPES);
export const isAsset = (t: AccountType) => assetSet.has(t);
export const isLiability = (t: AccountType) => liabilitySet.has(t);
export const LIQUID_TYPES: AccountType[] = ["CHECKING", "SAVINGS", "CASH", "DIGITAL_WALLET"];
export const INVESTED_TYPES: AccountType[] = ["INVESTMENT", "RETIREMENT", "CRYPTO"];

const sum = (xs: number[]) => xs.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0);
export const round2 = (n: number) => Math.round(n * 100) / 100;

export const monthKey = (iso: string) => iso.slice(0, 7);
export const toISODate = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};
export const parseISODate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};
export const addMonths = (d: Date, n: number) => {
  const r = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const last = new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate();
  r.setDate(Math.min(d.getDate(), last));
  return r;
};
export const lastNMonths = (n: number, now = new Date()) => {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) out.push(monthKey(toISODate(addMonths(new Date(now.getFullYear(), now.getMonth(), 1), -i))));
  return out;
};

export interface CategorySlice {
  category: string;
  amount: number;
}

export interface MonthFlow {
  month: string; // YYYY-MM
  income: number;
  spending: number;
  net: number;
  accidental: number;
}

export interface Summary {
  totalAssets: number;
  totalLiabilities: number;
  netWorth: number;
  liquidCash: number;
  invested: number;
  creditCardDebt: number;
  creditLimitTotal: number;
  /** 0-1, null when no card limits recorded */
  creditUtilization: number | null;

  monthlyIncome: number;
  monthlyBenefits: number;
  monthlyRecurring: number;
  monthlyEssential: number;
  monthlyDebtPayments: number;
  /** Average variable (logged) spending per month over the last 3 months */
  monthlyVariableSpend: number;
  monthlyOutflow: number;
  /** Money left over each month after everything: positive = saving, negative = burning */
  monthlySurplus: number;
  status: "positive" | "negative" | "even";
  /** 0-1 share of income kept, null without income */
  savingsRate: number | null;
  /** monthly debt payments / monthly income */
  debtToIncome: number | null;
  /** How many months liquid cash covers outflow */
  emergencyMonths: number | null;
  weightedApr: number | null;

  thisMonth: MonthFlow;
  spendingByCategory: CategorySlice[];
  monthlyFlows: MonthFlow[];
  majorExpenses: Transaction[];
  accidental: AccidentalImpact;
  healthScore: number;
  healthBreakdown: { label: string; score: number; max: number }[];
}

export interface AccidentalImpact {
  count: number;
  last12Months: number;
  thisMonth: number;
  /** share of 12-month income */
  shareOfIncome: number | null;
  /** days of take-home pay it took to earn this money */
  workDays: number | null;
  /** what the money would grow to in 10 years at 7%/yr */
  opportunityCost10y: number;
  biggest: Transaction[];
}

/** Average of the last `months` complete-or-current months of logged expenses. */
function averageVariableSpend(txns: Transaction[], now: Date, months = 3) {
  const keys = lastNMonths(months, now);
  const totals = keys.map((k) => sum(txns.filter((t) => t.kind === "EXPENSE" && monthKey(t.date) === k).map((t) => t.amount)));
  const withData = totals.filter((t) => t > 0);
  if (withData.length === 0) return 0;
  // Ignore leading empty months (new users) so the average isn't diluted.
  return sum(withData) / withData.length;
}

export function futureValue(principal: number, annualRate: number, years: number, monthlyContribution = 0) {
  const r = annualRate / 12;
  const n = Math.round(years * 12);
  if (r === 0) return principal + monthlyContribution * n;
  const growth = Math.pow(1 + r, n);
  return principal * growth + monthlyContribution * ((growth - 1) / r);
}

export function summarize(data: FinanceData, now = new Date()): Summary {
  const accounts = data.accounts.filter((a) => !a.archived);
  const assets = accounts.filter((a) => isAsset(a.type));
  const liabilities = accounts.filter((a) => isLiability(a.type));
  const totalAssets = sum(assets.map((a) => a.balance));
  const totalLiabilities = sum(liabilities.map((a) => a.balance));
  const liquidCash = sum(assets.filter((a) => LIQUID_TYPES.includes(a.type)).map((a) => a.balance));
  const invested = sum(assets.filter((a) => INVESTED_TYPES.includes(a.type)).map((a) => a.balance));
  const cards = liabilities.filter((a) => a.type === "CREDIT_CARD");
  const creditCardDebt = sum(cards.map((c) => c.balance));
  const creditLimitTotal = sum(cards.map((c) => c.creditLimit ?? 0));
  const creditUtilization = creditLimitTotal > 0 ? creditCardDebt / creditLimitTotal : null;

  const monthlyIncome = sum(data.incomes.map((i) => toMonthly(i.amount, i.frequency)));
  const monthlyBenefits = sum(data.benefits.map((b) => b.monthlyValue));
  const monthlyRecurring = sum(data.expenses.map((e) => toMonthly(e.amount, e.frequency)));
  const monthlyEssential = sum(data.expenses.filter((e) => e.essential).map((e) => toMonthly(e.amount, e.frequency)));
  const monthlyDebtPayments = sum(liabilities.map((l) => l.minPayment ?? 0));
  const monthlyVariableSpend = averageVariableSpend(data.transactions, now);
  const monthlyOutflow = monthlyRecurring + monthlyDebtPayments + monthlyVariableSpend;
  const monthlySurplus = monthlyIncome - monthlyOutflow;
  const status = Math.abs(monthlySurplus) < 1 ? "even" : monthlySurplus > 0 ? "positive" : "negative";
  const savingsRate = monthlyIncome > 0 ? monthlySurplus / monthlyIncome : null;
  const debtToIncome = monthlyIncome > 0 ? monthlyDebtPayments / monthlyIncome : null;
  const emergencyMonths = monthlyOutflow > 0 ? liquidCash / monthlyOutflow : null;
  const weightedApr =
    totalLiabilities > 0 && liabilities.some((l) => l.apr != null)
      ? sum(liabilities.map((l) => (l.apr ?? 0) * l.balance)) / totalLiabilities
      : null;

  // Month-by-month flows (logged income + recurring salary if nothing logged).
  const months = lastNMonths(12, now);
  const monthlyFlows: MonthFlow[] = months.map((m) => {
    const inMonth = data.transactions.filter((t) => monthKey(t.date) === m);
    const loggedIncome = sum(inMonth.filter((t) => t.kind === "INCOME").map((t) => t.amount));
    const spending = sum(inMonth.filter((t) => t.kind === "EXPENSE").map((t) => t.amount));
    const accidental = sum(inMonth.filter((t) => t.kind === "EXPENSE" && t.isAccidental).map((t) => t.amount));
    const income = loggedIncome > 0 ? loggedIncome : inMonth.length > 0 ? monthlyIncome : 0;
    return { month: m, income: round2(income), spending: round2(spending), net: round2(income - spending), accidental: round2(accidental) };
  });
  const thisMonth = monthlyFlows[monthlyFlows.length - 1];

  const currentKey = monthKey(toISODate(now));
  const catMap = new Map<string, number>();
  for (const t of data.transactions) {
    if (t.kind !== "EXPENSE" || monthKey(t.date) !== currentKey) continue;
    catMap.set(t.category, (catMap.get(t.category) ?? 0) + t.amount);
  }
  const spendingByCategory = [...catMap.entries()]
    .map(([category, amount]) => ({ category, amount: round2(amount) }))
    .sort((a, b) => b.amount - a.amount);

  const majorThreshold = Math.max(250, monthlyIncome * 0.1);
  const majorExpenses = data.transactions
    .filter((t) => t.kind === "EXPENSE" && (t.isMajor || t.amount >= majorThreshold))
    .sort((a, b) => b.date.localeCompare(a.date));

  const accidental = accidentalImpact(data.transactions, monthlyIncome, now);

  const { score, breakdown } = healthScore({
    savingsRate,
    emergencyMonths,
    debtToIncome,
    creditUtilization,
    netWorth: totalAssets - totalLiabilities,
    hasIncome: monthlyIncome > 0,
  });

  return {
    totalAssets: round2(totalAssets),
    totalLiabilities: round2(totalLiabilities),
    netWorth: round2(totalAssets - totalLiabilities),
    liquidCash: round2(liquidCash),
    invested: round2(invested),
    creditCardDebt: round2(creditCardDebt),
    creditLimitTotal: round2(creditLimitTotal),
    creditUtilization,
    monthlyIncome: round2(monthlyIncome),
    monthlyBenefits: round2(monthlyBenefits),
    monthlyRecurring: round2(monthlyRecurring),
    monthlyEssential: round2(monthlyEssential),
    monthlyDebtPayments: round2(monthlyDebtPayments),
    monthlyVariableSpend: round2(monthlyVariableSpend),
    monthlyOutflow: round2(monthlyOutflow),
    monthlySurplus: round2(monthlySurplus),
    status,
    savingsRate,
    debtToIncome,
    emergencyMonths,
    weightedApr,
    thisMonth,
    spendingByCategory,
    monthlyFlows,
    majorExpenses,
    accidental,
    healthScore: score,
    healthBreakdown: breakdown,
  };
}

export function accidentalImpact(txns: Transaction[], monthlyIncome: number, now = new Date()): AccidentalImpact {
  const since = toISODate(addMonths(now, -12));
  const acc = txns.filter((t) => t.kind === "EXPENSE" && t.isAccidental);
  const last12 = acc.filter((t) => t.date >= since);
  const last12Months = sum(last12.map((t) => t.amount));
  const thisMonth = sum(acc.filter((t) => monthKey(t.date) === monthKey(toISODate(now))).map((t) => t.amount));
  const yearlyIncome = monthlyIncome * 12;
  const dailyPay = yearlyIncome / 260; // ~260 working days a year
  return {
    count: last12.length,
    last12Months: round2(last12Months),
    thisMonth: round2(thisMonth),
    shareOfIncome: yearlyIncome > 0 ? last12Months / yearlyIncome : null,
    workDays: dailyPay > 0 ? last12Months / dailyPay : null,
    opportunityCost10y: round2(futureValue(last12Months, 0.07, 10)),
    biggest: [...last12].sort((a, b) => b.amount - a.amount).slice(0, 5),
  };
}

function clamp(n: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, n));
}

/** A 0-100 financial health score with an explainable breakdown. */
export function healthScore(x: {
  savingsRate: number | null;
  emergencyMonths: number | null;
  debtToIncome: number | null;
  creditUtilization: number | null;
  netWorth: number;
  hasIncome: boolean;
}) {
  // Savings rate: 20%+ is full marks.
  const savings = x.savingsRate == null ? 0 : clamp((x.savingsRate / 0.2) * 30, 0, 30);
  // Emergency fund: 6 months is full marks.
  const emergency = x.emergencyMonths == null ? 0 : clamp((x.emergencyMonths / 6) * 25, 0, 25);
  // Debt-to-income: 0% full marks, 40%+ zero.
  const dti = x.debtToIncome == null ? (x.hasIncome ? 20 : 0) : clamp((1 - x.debtToIncome / 0.4) * 20, 0, 20);
  // Credit utilization: under 10% full marks, 70%+ zero.
  const util = x.creditUtilization == null ? 15 : clamp((1 - (x.creditUtilization - 0.1) / 0.6) * 15, 0, 15);
  const nw = x.netWorth > 0 ? 10 : x.netWorth === 0 ? 5 : 0;
  const breakdown = [
    { label: "Savings rate", score: Math.round(savings), max: 30 },
    { label: "Emergency fund", score: Math.round(emergency), max: 25 },
    { label: "Debt load", score: Math.round(dti), max: 20 },
    { label: "Credit use", score: Math.round(util), max: 15 },
    { label: "Net worth", score: nw, max: 10 },
  ];
  return { score: Math.round(sum(breakdown.map((b) => b.score))), breakdown };
}

export function groupAccounts(accounts: Account[]) {
  const active = accounts.filter((a) => !a.archived);
  return {
    assets: active.filter((a) => isAsset(a.type)).sort((a, b) => b.balance - a.balance),
    liabilities: active.filter((a) => isLiability(a.type)).sort((a, b) => b.balance - a.balance),
  };
}
