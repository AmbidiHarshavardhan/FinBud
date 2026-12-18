import type { Schema } from "../../data/resource";
import { env } from "$amplify/env/ai-coach";
import { runCoach, type ChatMessage } from "../../../src/lib/coach/agent";
import type { CoachSnapshot } from "../../../src/lib/finance/snapshot";

const parse = <T>(v: unknown, fallback: T): T => {
  if (v == null) return fallback;
  if (typeof v === "string") {
    try {
      return JSON.parse(v) as T;
    } catch {
      return fallback;
    }
  }
  return v as T;
};

export const handler: Schema["askCoach"]["functionHandler"] = async (event) => {
  const { mode, messages, snapshot } = event.arguments;
  const snap = parse<CoachSnapshot | null>(snapshot, null);
  if (!snap || !snap.summary) throw new Error("Missing finance snapshot");
  const chat = parse<ChatMessage[]>(messages, []).filter(
    (m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string",
  );
  const result = await runCoach(mode === "insights" ? "insights" : "chat", chat, snap, {
    apiKey: env.AI_API_KEY,
    baseUrl: env.AI_BASE_URL,
    model: env.AI_MODEL,
  });
  return result;
};
