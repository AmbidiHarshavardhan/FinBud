import { type ClientSchema, a, defineData } from "@aws-amplify/backend";
import { aiCoach } from "../functions/ai-coach/resource";

/**
 * FinBud data model. Every record is owned by the signed-in user
 * (allow.owner), so users can only ever see their own money.
 * Stored in DynamoDB via AWS AppSync, with real-time sync across devices.
 */
const Frequency = a.enum([
  "WEEKLY",
  "BIWEEKLY",
  "SEMIMONTHLY",
  "MONTHLY",
  "QUARTERLY",
  "YEARLY",
  "ONCE",
]);

const schema = a.schema({
  Frequency,

  AccountType: a.enum([
    // assets
    "CHECKING",
    "SAVINGS",
    "CASH",
    "DIGITAL_WALLET",
    "INVESTMENT",
    "RETIREMENT",
    "CRYPTO",
    "PROPERTY",
    "OTHER_ASSET",
    // liabilities
    "CREDIT_CARD",
    "LOAN",
    "MORTGAGE",
    "AUTO_LOAN",
    "STUDENT_LOAN",
    "PERSONAL_DEBT",
    "BNPL",
    "OTHER_DEBT",
  ]),

  BenefitKind: a.enum([
    "RETIREMENT_MATCH",
    "HEALTH_INSURANCE",
    "HSA_FSA",
    "STOCK_ESPP",
    "STOCK_RSU",
    "MEAL_WELLNESS",
    "INSURANCE",
    "OTHER",
  ]),

  TxnKind: a.enum(["EXPENSE", "INCOME"]),

  ReminderKind: a.enum(["BILL", "DEBT", "CARD", "SAVINGS", "OTHER"]),

  UserProfile: a
    .model({
      displayName: a.string(),
      currency: a.string().default("USD"),
      locale: a.string(),
      monthlySpendTarget: a.float(),
      emergencyFundTargetMonths: a.float(),
      onboarded: a.boolean(),
      theme: a.string(),
    })
    .authorization((allow) => [allow.owner()]),

  SessionLog: a
    .model({
      signedInAt: a.datetime().required(),
      device: a.string(),
      platform: a.string(),
      userAgent: a.string(),
      timezone: a.string(),
    })
    .authorization((allow) => [allow.owner()]),

  Account: a
    .model({
      name: a.string().required(),
      institution: a.string(),
      type: a.ref("AccountType").required(),
      balance: a.float().required(),
      creditLimit: a.float(),
      apr: a.float(),
      minPayment: a.float(),
      dueDay: a.integer(),
      notes: a.string(),
      archived: a.boolean(),
    })
    .authorization((allow) => [allow.owner()]),

  Income: a
    .model({
      name: a.string().required(),
      amount: a.float().required(),
      frequency: a.ref("Frequency").required(),
      payDay: a.integer(),
      notes: a.string(),
    })
    .authorization((allow) => [allow.owner()]),

  RecurringExpense: a
    .model({
      name: a.string().required(),
      category: a.string().required(),
      amount: a.float().required(),
      frequency: a.ref("Frequency").required(),
      dueDay: a.integer(),
      autopay: a.boolean(),
      essential: a.boolean(),
      notes: a.string(),
    })
    .authorization((allow) => [allow.owner()]),

  Benefit: a
    .model({
      name: a.string().required(),
      kind: a.ref("BenefitKind").required(),
      monthlyValue: a.float().required(),
      notes: a.string(),
    })
    .authorization((allow) => [allow.owner()]),

  Transaction: a
    .model({
      date: a.date().required(),
      description: a.string().required(),
      amount: a.float().required(),
      category: a.string().required(),
      kind: a.ref("TxnKind").required(),
      accountId: a.string(),
      isMajor: a.boolean(),
      isAccidental: a.boolean(),
      notes: a.string(),
    })
    .authorization((allow) => [allow.owner()]),

  Goal: a
    .model({
      name: a.string().required(),
      targetAmount: a.float().required(),
      savedAmount: a.float().required(),
      targetDate: a.date(),
      emoji: a.string(),
    })
    .authorization((allow) => [allow.owner()]),

  Reminder: a
    .model({
      title: a.string().required(),
      dueDate: a.date().required(),
      amount: a.float(),
      kind: a.ref("ReminderKind").required(),
      frequency: a.ref("Frequency").required(),
      done: a.boolean(),
      notes: a.string(),
    })
    .authorization((allow) => [allow.owner()]),

  NetWorthSnapshot: a
    .model({
      date: a.date().required(),
      assets: a.float().required(),
      liabilities: a.float().required(),
      netWorth: a.float().required(),
    })
    .authorization((allow) => [allow.owner()]),

  /**
   * The AI money coach. `snapshot` is a compact JSON summary of the user's
   * finances built on the device; `messages` is the chat so far.
   * Returns JSON: { reply, actions[], toolsUsed[], provider }.
   */
  askCoach: a
    .query()
    .arguments({
      mode: a.string().required(), // "chat" | "insights"
      messages: a.json(),
      snapshot: a.json().required(),
    })
    .returns(a.json())
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(aiCoach)),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: "userPool",
  },
});
