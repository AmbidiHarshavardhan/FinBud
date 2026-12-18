// Form definitions for every record type, shared by pages and quick-add.
import type { FieldDef } from "@/components/entity-form";
import { ASSET_TYPES, EXPENSE_CATEGORIES, INCOME_CATEGORIES, LIABILITY_TYPES } from "./finance/types";
import { titleCase } from "./format";
import { toISODate } from "./finance/engine";

const opt = (xs: readonly string[], label = titleCase) => xs.map((x) => ({ value: x, label: label(x) }));

export const FREQUENCY_OPTIONS = opt(["WEEKLY", "BIWEEKLY", "SEMIMONTHLY", "MONTHLY", "QUARTERLY", "YEARLY", "ONCE"], (f) =>
  ({ WEEKLY: "Weekly", BIWEEKLY: "Every 2 weeks", SEMIMONTHLY: "Twice a month", MONTHLY: "Monthly", QUARTERLY: "Quarterly", YEARLY: "Yearly", ONCE: "One time" })[f] ?? f,
);

export const ACCOUNT_TYPE_LABEL: Record<string, string> = {
  CHECKING: "Checking",
  SAVINGS: "Savings",
  CASH: "Cash",
  DIGITAL_WALLET: "Digital wallet",
  INVESTMENT: "Investments / brokerage",
  RETIREMENT: "Retirement (401k, IRA…)",
  CRYPTO: "Crypto",
  PROPERTY: "Property / vehicle value",
  OTHER_ASSET: "Other asset",
  CREDIT_CARD: "Credit card",
  LOAN: "Personal loan",
  MORTGAGE: "Mortgage",
  AUTO_LOAN: "Auto loan",
  STUDENT_LOAN: "Student loan",
  PERSONAL_DEBT: "Money owed to someone",
  BNPL: "Buy now, pay later",
  OTHER_DEBT: "Other debt",
};

const liabilitySet = new Set<string>(LIABILITY_TYPES);
const isDebt = (v: Record<string, unknown>) => liabilitySet.has(String(v.type));

export const accountFields = (kind: "asset" | "liability"): FieldDef[] => [
  { key: "name", label: "Name", type: "text", required: true, placeholder: kind === "asset" ? "e.g. Everyday checking" : "e.g. Visa card" },
  {
    key: "type",
    label: "Type",
    type: "select",
    required: true,
    options: (kind === "asset" ? ASSET_TYPES : LIABILITY_TYPES).map((t) => ({ value: t, label: ACCOUNT_TYPE_LABEL[t] })),
    half: true,
  },
  { key: "institution", label: "Bank / provider", type: "text", half: true },
  { key: "balance", label: kind === "asset" ? "Current balance" : "Amount owed", type: "money", required: true, half: true },
  { key: "creditLimit", label: "Credit limit", type: "money", half: true, showIf: (v) => v.type === "CREDIT_CARD" },
  { key: "apr", label: "Interest rate (APR %)", type: "number", half: true, showIf: isDebt, min: 0, max: 100 },
  { key: "minPayment", label: "Minimum monthly payment", type: "money", half: true, showIf: isDebt },
  { key: "dueDay", label: "Payment due day (1-31)", type: "number", half: true, showIf: isDebt, min: 1, max: 31, hint: "Used for reminders" },
  { key: "notes", label: "Notes", type: "textarea" },
];

export const incomeFields: FieldDef[] = [
  { key: "name", label: "Source", type: "text", required: true, placeholder: "e.g. Salary after tax" },
  { key: "amount", label: "Amount per payment (take-home)", type: "money", required: true, half: true },
  { key: "frequency", label: "How often", type: "select", required: true, options: FREQUENCY_OPTIONS, half: true },
  { key: "payDay", label: "Pay day (1-31)", type: "number", min: 1, max: 31, half: true },
  { key: "notes", label: "Notes", type: "textarea" },
];

export const expenseFields: FieldDef[] = [
  { key: "name", label: "Name", type: "text", required: true, placeholder: "e.g. Rent, gym, Netflix" },
  { key: "category", label: "Category", type: "select", required: true, options: opt(EXPENSE_CATEGORIES, (x) => x), half: true },
  { key: "amount", label: "Amount", type: "money", required: true, half: true },
  { key: "frequency", label: "How often", type: "select", required: true, options: FREQUENCY_OPTIONS, half: true },
  { key: "dueDay", label: "Due day (1-31)", type: "number", min: 1, max: 31, half: true, hint: "Used for reminders" },
  { key: "essential", label: "Essential (needs, not wants)", type: "checkbox", half: true },
  { key: "autopay", label: "On autopay", type: "checkbox", half: true },
  { key: "notes", label: "Notes", type: "textarea" },
];

export const benefitFields: FieldDef[] = [
  { key: "name", label: "Benefit", type: "text", required: true, placeholder: "e.g. 401(k) match" },
  {
    key: "kind",
    label: "Type",
    type: "select",
    required: true,
    half: true,
    options: [
      { value: "RETIREMENT_MATCH", label: "Retirement match" },
      { value: "HEALTH_INSURANCE", label: "Health insurance" },
      { value: "HSA_FSA", label: "HSA / FSA" },
      { value: "STOCK_ESPP", label: "Stock purchase plan" },
      { value: "STOCK_RSU", label: "Stock grants (RSU)" },
      { value: "MEAL_WELLNESS", label: "Meals / wellness stipend" },
      { value: "INSURANCE", label: "Life / disability insurance" },
      { value: "OTHER", label: "Other" },
    ],
  },
  { key: "monthlyValue", label: "Value per month", type: "money", required: true, half: true },
  { key: "notes", label: "Notes", type: "textarea" },
];

export const transactionFields: FieldDef[] = [
  { key: "kind", label: "Type", type: "select", required: true, options: [{ value: "EXPENSE", label: "Expense" }, { value: "INCOME", label: "Income" }], half: true },
  { key: "amount", label: "Amount", type: "money", required: true, half: true },
  { key: "description", label: "What was it?", type: "text", required: true, placeholder: "e.g. Groceries at Costco" },
  { key: "category", label: "Category", type: "select", required: true, options: opt([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES.filter((c) => c !== "Other")], (x) => x), half: true },
  { key: "date", label: "Date", type: "date", required: true, half: true },
  { key: "isMajor", label: "Major expense", type: "checkbox", half: true, showIf: (v) => v.kind !== "INCOME" },
  { key: "isAccidental", label: "Accidental / unplanned", type: "checkbox", half: true, showIf: (v) => v.kind !== "INCOME" },
  { key: "notes", label: "Notes", type: "textarea" },
];

export const transactionDefaults = () => ({ kind: "EXPENSE", category: "Groceries", date: toISODate(new Date()) });

export const goalFields: FieldDef[] = [
  { key: "emoji", label: "Emoji", type: "text", half: true, placeholder: "🎯" },
  { key: "name", label: "Goal", type: "text", required: true, half: true, placeholder: "e.g. Emergency fund" },
  { key: "targetAmount", label: "Target amount", type: "money", required: true, half: true },
  { key: "savedAmount", label: "Saved so far", type: "money", required: true, half: true },
  { key: "targetDate", label: "Target date", type: "date" },
];

export const reminderFields: FieldDef[] = [
  { key: "title", label: "What to pay or do", type: "text", required: true, placeholder: "e.g. Pay credit card" },
  { key: "dueDate", label: "Due date", type: "date", required: true, half: true },
  { key: "amount", label: "Amount", type: "money", half: true },
  {
    key: "kind",
    label: "Type",
    type: "select",
    required: true,
    half: true,
    options: [
      { value: "BILL", label: "Bill" },
      { value: "DEBT", label: "Debt / loan payment" },
      { value: "CARD", label: "Credit card" },
      { value: "SAVINGS", label: "Savings transfer" },
      { value: "OTHER", label: "Other" },
    ],
  },
  { key: "frequency", label: "Repeats", type: "select", required: true, options: FREQUENCY_OPTIONS, half: true },
  { key: "notes", label: "Notes", type: "textarea" },
];
