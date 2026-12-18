// Core FinBud domain types. Shared by the web app and the AI agent Lambda,
// so keep this file free of browser or AWS imports.

export type Frequency =
  | "WEEKLY"
  | "BIWEEKLY"
  | "SEMIMONTHLY"
  | "MONTHLY"
  | "QUARTERLY"
  | "YEARLY"
  | "ONCE";

export const ASSET_TYPES = [
  "CHECKING",
  "SAVINGS",
  "CASH",
  "DIGITAL_WALLET",
  "INVESTMENT",
  "RETIREMENT",
  "CRYPTO",
  "PROPERTY",
  "OTHER_ASSET",
] as const;

export const LIABILITY_TYPES = [
  "CREDIT_CARD",
  "LOAN",
  "MORTGAGE",
  "AUTO_LOAN",
  "STUDENT_LOAN",
  "PERSONAL_DEBT",
  "BNPL",
  "OTHER_DEBT",
] as const;

export type AssetType = (typeof ASSET_TYPES)[number];
export type LiabilityType = (typeof LIABILITY_TYPES)[number];
export type AccountType = AssetType | LiabilityType;

export type BenefitKind =
  | "RETIREMENT_MATCH"
  | "HEALTH_INSURANCE"
  | "HSA_FSA"
  | "STOCK_ESPP"
  | "STOCK_RSU"
  | "MEAL_WELLNESS"
  | "INSURANCE"
  | "OTHER";

export type TxnKind = "EXPENSE" | "INCOME";
export type ReminderKind = "BILL" | "DEBT" | "CARD" | "SAVINGS" | "OTHER";

export interface Entity {
  id: string;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface Account extends Entity {
  name: string;
  institution?: string | null;
  type: AccountType;
  /** Always stored as a positive number. Liabilities are owed amounts. */
  balance: number;
  creditLimit?: number | null;
  /** Annual percentage rate, e.g. 24.99 */
  apr?: number | null;
  minPayment?: number | null;
  /** Day of month the payment is due (1-31) */
  dueDay?: number | null;
  notes?: string | null;
  archived?: boolean | null;
}

export interface Income extends Entity {
  name: string;
  amount: number;
  frequency: Frequency;
  payDay?: number | null;
  notes?: string | null;
}

export interface RecurringExpense extends Entity {
  name: string;
  category: string;
  amount: number;
  frequency: Frequency;
  dueDay?: number | null;
  autopay?: boolean | null;
  essential?: boolean | null;
  notes?: string | null;
}

export interface Benefit extends Entity {
  name: string;
  kind: BenefitKind;
  monthlyValue: number;
  notes?: string | null;
}

export interface Transaction extends Entity {
  /** ISO date YYYY-MM-DD */
  date: string;
  description: string;
  /** Always positive; `kind` says which way it goes. */
  amount: number;
  category: string;
  kind: TxnKind;
  accountId?: string | null;
  isMajor?: boolean | null;
  isAccidental?: boolean | null;
  notes?: string | null;
}

export interface Goal extends Entity {
  name: string;
  targetAmount: number;
  savedAmount: number;
  targetDate?: string | null;
  emoji?: string | null;
}

export interface Reminder extends Entity {
  title: string;
  dueDate: string;
  amount?: number | null;
  kind: ReminderKind;
  frequency: Frequency;
  done?: boolean | null;
  notes?: string | null;
}

export interface NetWorthSnapshot extends Entity {
  date: string;
  assets: number;
  liabilities: number;
  netWorth: number;
}

export interface UserProfile extends Entity {
  displayName?: string | null;
  currency?: string | null;
  locale?: string | null;
  monthlySpendTarget?: number | null;
  emergencyFundTargetMonths?: number | null;
  onboarded?: boolean | null;
  theme?: string | null;
}

export interface SessionLog extends Entity {
  signedInAt: string;
  device?: string | null;
  platform?: string | null;
  userAgent?: string | null;
  timezone?: string | null;
}

export interface FinanceData {
  accounts: Account[];
  incomes: Income[];
  expenses: RecurringExpense[];
  benefits: Benefit[];
  transactions: Transaction[];
  goals: Goal[];
  reminders: Reminder[];
  snapshots: NetWorthSnapshot[];
}

export const EXPENSE_CATEGORIES = [
  "Housing",
  "Utilities",
  "Groceries",
  "Dining",
  "Transport",
  "Fitness",
  "Health",
  "Insurance",
  "Subscriptions",
  "Shopping",
  "Entertainment",
  "Travel",
  "Education",
  "Family",
  "Gifts",
  "Fees & Fines",
  "Repairs",
  "Other",
] as const;

export const INCOME_CATEGORIES = ["Salary", "Bonus", "Freelance", "Refund", "Interest", "Gift", "Other"] as const;
