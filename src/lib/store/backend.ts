"use client";
// One data API for the whole app with two implementations:
//  - cloud: AWS Amplify Data (AppSync + DynamoDB), real-time across devices
//  - demo:  browser localStorage with sample data, used until a backend exists
import { generateClient } from "aws-amplify/data";
import type { Schema } from "../../../amplify/data/resource";
import { runCoach, type ChatMessage, type CoachResult } from "../coach/agent";
import type { CoachSnapshot } from "../finance/snapshot";
import { buildDemoData } from "./demo-data";

export const COLLECTIONS = {
  accounts: "Account",
  incomes: "Income",
  expenses: "RecurringExpense",
  benefits: "Benefit",
  transactions: "Transaction",
  goals: "Goal",
  reminders: "Reminder",
  snapshots: "NetWorthSnapshot",
  profiles: "UserProfile",
  sessions: "SessionLog",
} as const;

export type CollectionName = keyof typeof COLLECTIONS;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Item = { id: string } & Record<string, any>;

export interface Backend {
  mode: "cloud" | "demo";
  subscribe(name: CollectionName, cb: (items: Item[]) => void): () => void;
  create(name: CollectionName, input: Record<string, unknown>): Promise<Item>;
  update(name: CollectionName, input: Item): Promise<Item>;
  remove(name: CollectionName, id: string): Promise<void>;
  askCoach(mode: "chat" | "insights", messages: ChatMessage[], snapshot: CoachSnapshot): Promise<CoachResult>;
  reset?(): void;
}

const strip = (input: Record<string, unknown>) => {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input)) {
    if (k === "createdAt" || k === "updatedAt" || k === "owner" || k === "__typename") continue;
    out[k] = v === "" ? null : v;
  }
  return out;
};

// ---------------- cloud ----------------

export function createCloudBackend(): Backend {
  const client = generateClient<Schema>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const model = (name: CollectionName) => (client.models as any)[COLLECTIONS[name]];
  const unwrap = <T,>(res: { data: T | null; errors?: { message: string }[] }) => {
    if (res.errors?.length) throw new Error(res.errors.map((e) => e.message).join("; "));
    return res.data as T;
  };
  return {
    mode: "cloud",
    subscribe(name, cb) {
      const sub = model(name)
        .observeQuery()
        .subscribe({
          next: ({ items }: { items: Item[] }) => cb([...items]),
          error: (e: unknown) => console.error(`[finbud] sync error on ${name}`, e),
        });
      return () => sub.unsubscribe();
    },
    async create(name, input) {
      return unwrap(await model(name).create(strip(input)));
    },
    async update(name, input) {
      return unwrap(await model(name).update(strip(input)));
    },
    async remove(name, id) {
      unwrap(await model(name).delete({ id }));
    },
    async askCoach(mode, messages, snapshot) {
      const res = await client.queries.askCoach({ mode, messages: JSON.stringify(messages), snapshot: JSON.stringify(snapshot) });
      const data = unwrap(res);
      return (typeof data === "string" ? JSON.parse(data) : data) as CoachResult;
    },
  };
}

// ---------------- demo ----------------

const KEY = "finbud:demo:v1";

export function createDemoBackend(): Backend {
  type Db = Record<CollectionName, Item[]>;
  const listeners = new Map<CollectionName, Set<(items: Item[]) => void>>();
  const load = (): Db => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw) as Db;
    } catch {
      /* fall through to seed */
    }
    const seed = buildDemoData() as unknown as Db;
    seed.sessions = [];
    return seed;
  };
  let db = load();
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(db));
    } catch {
      /* storage full or private mode: keep in memory */
    }
  };
  const emit = (name: CollectionName) => listeners.get(name)?.forEach((cb) => cb([...(db[name] ?? [])]));
  const now = () => new Date().toISOString();
  return {
    mode: "demo",
    subscribe(name, cb) {
      if (!listeners.has(name)) listeners.set(name, new Set());
      listeners.get(name)!.add(cb);
      queueMicrotask(() => cb([...(db[name] ?? [])]));
      return () => listeners.get(name)?.delete(cb);
    },
    async create(name, input) {
      const item = { ...strip(input), id: crypto.randomUUID(), createdAt: now(), updatedAt: now() } as Item;
      db[name] = [...(db[name] ?? []), item];
      save();
      emit(name);
      return item;
    },
    async update(name, input) {
      const list = db[name] ?? [];
      const i = list.findIndex((x) => x.id === input.id);
      if (i < 0) throw new Error("Not found");
      const item = { ...list[i], ...strip(input), id: input.id, updatedAt: now() } as Item;
      db[name] = [...list.slice(0, i), item, ...list.slice(i + 1)];
      save();
      emit(name);
      return item;
    },
    async remove(name, id) {
      db[name] = (db[name] ?? []).filter((x) => x.id !== id);
      save();
      emit(name);
    },
    async askCoach(mode, messages, snapshot) {
      // Demo mode has no server, so the coach runs its built-in rules on-device.
      await new Promise((r) => setTimeout(r, 350));
      return runCoach(mode, messages, snapshot, { apiKey: "none", baseUrl: "", model: "" });
    },
    reset() {
      localStorage.removeItem(KEY);
      db = load();
      (Object.keys(COLLECTIONS) as CollectionName[]).forEach(emit);
    },
  };
}
