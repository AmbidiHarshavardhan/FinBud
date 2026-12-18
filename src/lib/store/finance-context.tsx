"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { summarize, toISODate, type Summary } from "../finance/engine";
import { buildInsights, upcomingPayments, type Insight, type UpcomingPayment } from "../finance/insights";
import { buildSnapshot, type CoachSnapshot } from "../finance/snapshot";
import type {
  Account,
  Benefit,
  FinanceData,
  Goal,
  Income,
  NetWorthSnapshot,
  RecurringExpense,
  Reminder,
  SessionLog,
  Transaction,
  UserProfile,
} from "../finance/types";
import { money } from "../format";
import { COLLECTIONS, type Backend, type CollectionName, type Item } from "./backend";

interface Collections extends FinanceData {
  profiles: UserProfile[];
  sessions: SessionLog[];
}

export interface FinanceContextValue extends FinanceData {
  backend: Backend;
  ready: boolean;
  profile: UserProfile | null;
  sessions: SessionLog[];
  currency: string;
  summary: Summary;
  insights: Insight[];
  upcoming: UpcomingPayment[];
  fmt: (n: number, opts?: Parameters<typeof money>[2]) => string;
  snapshot: () => CoachSnapshot;
  create: (name: CollectionName, input: Record<string, unknown>) => Promise<Item>;
  update: (name: CollectionName, input: Item) => Promise<Item>;
  remove: (name: CollectionName, id: string) => Promise<void>;
  saveProfile: (patch: Partial<UserProfile>) => Promise<void>;
}

const Ctx = createContext<FinanceContextValue | null>(null);

const empty: Collections = {
  accounts: [],
  incomes: [],
  expenses: [],
  benefits: [],
  transactions: [],
  goals: [],
  reminders: [],
  snapshots: [],
  profiles: [],
  sessions: [],
};

function deviceInfo() {
  const ua = navigator.userAgent;
  const platform = /iPhone|iPad|iPod/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac/.test(ua) ? "macOS" : /Win/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "Other";
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const standalone = window.matchMedia?.("(display-mode: standalone)").matches;
  return { platform, device: `${browser} on ${platform}${standalone ? " (app)" : ""}`, userAgent: ua.slice(0, 300) };
}

export function FinanceProvider({ backend, children }: { backend: Backend; children: React.ReactNode }) {
  const [state, setState] = useState<Collections>(empty);
  const [loaded, setLoaded] = useState<Set<CollectionName>>(new Set());

  useEffect(() => {
    const names = Object.keys(COLLECTIONS) as CollectionName[];
    const unsubs = names.map((name) =>
      backend.subscribe(name, (items) => {
        setState((s) => ({ ...s, [name]: items }));
        setLoaded((l) => (l.has(name) ? l : new Set(l).add(name)));
      }),
    );
    return () => unsubs.forEach((u) => u());
  }, [backend]);

  const ready = loaded.size === Object.keys(COLLECTIONS).length;
  const profile = state.profiles[0] ?? null;
  const currency = profile?.currency || "USD";

  const data: FinanceData = useMemo(
    () => ({
      accounts: state.accounts as Account[],
      incomes: state.incomes as Income[],
      expenses: state.expenses as RecurringExpense[],
      benefits: state.benefits as Benefit[],
      transactions: state.transactions as Transaction[],
      goals: state.goals as Goal[],
      reminders: state.reminders as Reminder[],
      snapshots: [...(state.snapshots as NetWorthSnapshot[])].sort((a, b) => a.date.localeCompare(b.date)),
    }),
    [state],
  );

  const fmt = useCallback((n: number, opts?: Parameters<typeof money>[2]) => money(n, currency, opts), [currency]);
  const summary = useMemo(() => summarize(data), [data]);
  const insights = useMemo(() => buildInsights(data, summary, (n) => money(n, currency)), [data, summary, currency]);
  const upcoming = useMemo(() => upcomingPayments(data, 45), [data]);
  const snapshot = useCallback(() => buildSnapshot(data, summary, insights, currency), [data, summary, insights, currency]);

  const create = useCallback((name: CollectionName, input: Record<string, unknown>) => backend.create(name, input), [backend]);
  const update = useCallback((name: CollectionName, input: Item) => backend.update(name, input), [backend]);
  const remove = useCallback((name: CollectionName, id: string) => backend.remove(name, id), [backend]);

  const saveProfile = useCallback(
    async (patch: Partial<UserProfile>) => {
      if (profile) await backend.update("profiles", { ...profile, ...patch, id: profile.id } as Item);
      else await backend.create("profiles", { currency: "USD", ...patch });
    },
    [backend, profile],
  );

  // Record today's net worth once a day so trends build up automatically.
  const snapDone = useRef(false);
  useEffect(() => {
    if (!ready || snapDone.current || data.accounts.length === 0) return;
    snapDone.current = true;
    const today = toISODate(new Date());
    const existing = data.snapshots.find((s) => s.date === today);
    const values = { date: today, assets: summary.totalAssets, liabilities: summary.totalLiabilities, netWorth: summary.netWorth };
    if (existing) {
      if (existing.netWorth !== values.netWorth || existing.assets !== values.assets) void backend.update("snapshots", { ...existing, ...values } as Item);
    } else void backend.create("snapshots", values);
  }, [ready, data, summary, backend]);

  // Keep a log of sign-ins (device + time) once per browser session.
  useEffect(() => {
    if (!ready || backend.mode !== "cloud") return;
    const key = "finbud:session-logged";
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    const info = deviceInfo();
    void backend.create("sessions", { signedInAt: new Date().toISOString(), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, ...info });
  }, [ready, backend]);

  const value: FinanceContextValue = {
    ...data,
    backend,
    ready,
    profile,
    sessions: [...(state.sessions as SessionLog[])].sort((a, b) => b.signedInAt.localeCompare(a.signedInAt)),
    currency,
    summary,
    insights,
    upcoming,
    fmt,
    snapshot,
    create,
    update,
    remove,
    saveProfile,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useFinance() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useFinance must be used inside FinanceProvider");
  return v;
}
