// Sample data for demo mode (no AWS backend connected yet).
import { addMonths, toISODate } from "../finance/engine";
import type { FinanceData, UserProfile } from "../finance/types";

let n = 0;
const id = (p: string) => `${p}-demo-${++n}`;

export function buildDemoData(now = new Date()): FinanceData & { profiles: UserProfile[] } {
  n = 0;
  const day = (monthsAgo: number, d: number) => {
    const base = addMonths(new Date(now.getFullYear(), now.getMonth(), 1), -monthsAgo);
    const last = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
    const date = new Date(base.getFullYear(), base.getMonth(), Math.min(d, last));
    // never in the future
    return toISODate(date > now ? now : date);
  };

  const transactions: FinanceData["transactions"] = [];
  const variable: [string, string, number, number][] = [
    ["Whole Foods", "Groceries", 142, 3],
    ["Trader Joe's", "Groceries", 96, 11],
    ["Costco", "Groceries", 188, 19],
    ["Sushi night", "Dining", 74, 6],
    ["Coffee & brunch", "Dining", 48, 14],
    ["Pizza delivery", "Dining", 36, 23],
    ["Uber rides", "Transport", 54, 9],
    ["Gas", "Transport", 61, 17],
    ["Amazon order", "Shopping", 89, 12],
    ["Movie tickets", "Entertainment", 32, 21],
  ];
  for (let m = 11; m >= 0; m--) {
    const wobble = 1 + ((m * 7) % 5) / 20 - 0.1;
    for (const [desc, cat, amt, d] of variable) {
      const date = day(m, d);
      if (m === 0 && Number(date.slice(8)) > now.getDate()) continue;
      transactions.push({ id: id("t"), date, description: desc, category: cat, amount: Math.round(amt * wobble), kind: "EXPENSE" });
    }
    transactions.push({ id: id("t"), date: day(m, 1), description: "Paycheck", category: "Salary", amount: 3150, kind: "INCOME" });
    if (m !== 0 || now.getDate() >= 15) transactions.push({ id: id("t"), date: day(m, 15), description: "Paycheck", category: "Salary", amount: 3150, kind: "INCOME" });
  }
  const extras: [number, number, string, string, number, boolean, boolean][] = [
    [10, 8, "Car repair: brakes", "Repairs", 640, true, true],
    [8, 20, "New laptop", "Shopping", 1399, true, false],
    [6, 4, "Speeding ticket", "Fees & Fines", 185, false, true],
    [5, 12, "Flight to visit family", "Travel", 520, true, false],
    [3, 16, "Phone screen repair", "Repairs", 229, false, true],
    [2, 7, "Late fee on card", "Fees & Fines", 39, false, true],
    [1, 10, "Dental visit", "Health", 310, true, true],
    [0, 2, "Concert tickets", "Entertainment", 160, false, false],
  ];
  for (const [m, d, desc, cat, amt, major, acc] of extras) {
    transactions.push({ id: id("t"), date: day(m, d), description: desc, category: cat, amount: amt, kind: "EXPENSE", isMajor: major, isAccidental: acc });
  }

  // Net worth history climbing gently.
  const snapshots: FinanceData["snapshots"] = [];
  for (let m = 11; m >= 1; m--) {
    // ends close to the demo accounts' current totals (assets 52,175 / debts 28,850)
    const assets = 52175 - m * 760 + ((m * 13) % 5) * 90;
    const liabilities = 28850 + m * 430;
    snapshots.push({ id: id("s"), date: day(m, 28), assets, liabilities, netWorth: assets - liabilities });
  }

  const nextMonthDay = (d: number) => toISODate(new Date(now.getFullYear(), now.getMonth() + (now.getDate() > d ? 1 : 0), d));

  return {
    profiles: [{ id: "profile-demo", displayName: "Alex", currency: "USD", monthlySpendTarget: 1400, emergencyFundTargetMonths: 6, onboarded: true }],
    accounts: [
      { id: id("a"), name: "Everyday Checking", institution: "Chase", type: "CHECKING", balance: 4280 },
      { id: id("a"), name: "High-Yield Savings", institution: "Ally", type: "SAVINGS", balance: 9650 },
      { id: id("a"), name: "PayPal / Venmo", institution: "PayPal", type: "DIGITAL_WALLET", balance: 215 },
      { id: id("a"), name: "Brokerage", institution: "Fidelity", type: "INVESTMENT", balance: 14320 },
      { id: id("a"), name: "401(k)", institution: "Vanguard", type: "RETIREMENT", balance: 21870 },
      { id: id("a"), name: "Bitcoin", institution: "Coinbase", type: "CRYPTO", balance: 1840 },
      { id: id("a"), name: "Sapphire card", institution: "Chase", type: "CREDIT_CARD", balance: 2340, creditLimit: 9000, apr: 24.99, minPayment: 70, dueDay: 21 },
      { id: id("a"), name: "Discover it", institution: "Discover", type: "CREDIT_CARD", balance: 860, creditLimit: 4000, apr: 19.24, minPayment: 35, dueDay: 8 },
      { id: id("a"), name: "Car loan", institution: "Capital One", type: "AUTO_LOAN", balance: 11450, apr: 6.4, minPayment: 365, dueDay: 12 },
      { id: id("a"), name: "Student loan", institution: "Nelnet", type: "STUDENT_LOAN", balance: 14200, apr: 5.05, minPayment: 180, dueDay: 25 },
    ],
    incomes: [
      { id: id("i"), name: "Salary (after tax)", amount: 3150, frequency: "SEMIMONTHLY", payDay: 1 },
      { id: id("i"), name: "Freelance design", amount: 400, frequency: "MONTHLY" },
    ],
    expenses: [
      { id: id("e"), name: "Rent", category: "Housing", amount: 1850, frequency: "MONTHLY", dueDay: 1, essential: true },
      { id: id("e"), name: "Electricity & gas", category: "Utilities", amount: 95, frequency: "MONTHLY", dueDay: 18, essential: true, autopay: true },
      { id: id("e"), name: "Internet", category: "Utilities", amount: 60, frequency: "MONTHLY", dueDay: 5, essential: true, autopay: true },
      { id: id("e"), name: "Phone plan", category: "Utilities", amount: 45, frequency: "MONTHLY", dueDay: 14, essential: true, autopay: true },
      { id: id("e"), name: "Gym membership", category: "Fitness", amount: 55, frequency: "MONTHLY", dueDay: 3 },
      { id: id("e"), name: "Car insurance", category: "Insurance", amount: 128, frequency: "MONTHLY", dueDay: 9, essential: true },
      { id: id("e"), name: "Netflix", category: "Subscriptions", amount: 18, frequency: "MONTHLY", dueDay: 16, autopay: true },
      { id: id("e"), name: "Spotify", category: "Subscriptions", amount: 12, frequency: "MONTHLY", dueDay: 22, autopay: true },
      { id: id("e"), name: "iCloud + ChatGPT", category: "Subscriptions", amount: 23, frequency: "MONTHLY", dueDay: 27, autopay: true },
      { id: id("e"), name: "Amazon Prime", category: "Subscriptions", amount: 139, frequency: "YEARLY" },
    ],
    benefits: [
      { id: id("b"), name: "401(k) match (4%)", kind: "RETIREMENT_MATCH", monthlyValue: 340 },
      { id: id("b"), name: "Health insurance (employer share)", kind: "HEALTH_INSURANCE", monthlyValue: 520 },
      { id: id("b"), name: "Wellness stipend", kind: "MEAL_WELLNESS", monthlyValue: 50 },
    ],
    transactions,
    goals: [
      { id: id("g"), name: "Emergency fund", targetAmount: 15000, savedAmount: 9650, emoji: "🛟" },
      { id: id("g"), name: "Japan trip", targetAmount: 4500, savedAmount: 1200, targetDate: toISODate(addMonths(now, 9)), emoji: "✈️" },
      { id: id("g"), name: "Home down payment", targetAmount: 60000, savedAmount: 8000, targetDate: toISODate(addMonths(now, 48)), emoji: "🏡" },
    ],
    reminders: [
      { id: id("r"), title: "Renew car registration", dueDate: nextMonthDay(28), amount: 210, kind: "BILL", frequency: "YEARLY" },
      { id: id("r"), title: "Move $500 to savings", dueDate: nextMonthDay(2), amount: 500, kind: "SAVINGS", frequency: "MONTHLY" },
    ],
    snapshots,
  };
}
