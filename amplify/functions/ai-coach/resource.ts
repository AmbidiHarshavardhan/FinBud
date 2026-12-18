import { defineFunction, secret } from "@aws-amplify/backend";

/**
 * The FinBud agent. It talks to any OpenAI-compatible Chat Completions API
 * (Google Gemini by default; also OpenAI, Azure AI Foundry, Groq, OpenRouter...).
 *
 * Secret (set in the Amplify console > Secrets, or `npx ampx sandbox secret set`):
 *   AI_API_KEY   - the provider key. Set it to "none" to run without an LLM;
 *                  FinBud then answers with its built-in rules engine.
 * Build-time environment variables (Amplify console > Environment variables):
 *   AI_BASE_URL  - default: Google Gemini's OpenAI-compatible endpoint
 *   AI_MODEL     - default: gemini-flash-latest (always the newest Flash model)
 *
 * Examples for other providers:
 *   OpenAI:  AI_BASE_URL=https://api.openai.com/v1           AI_MODEL=gpt-4.1-mini
 *   Groq:    AI_BASE_URL=https://api.groq.com/openai/v1      AI_MODEL=llama-3.3-70b-versatile
 */
export const aiCoach = defineFunction({
  name: "ai-coach",
  entry: "./handler.ts",
  timeoutSeconds: 60,
  memoryMB: 512,
  environment: {
    AI_API_KEY: secret("AI_API_KEY"),
    AI_BASE_URL: process.env.AI_BASE_URL ?? "https://generativelanguage.googleapis.com/v1beta/openai",
    AI_MODEL: process.env.AI_MODEL ?? "gemini-flash-latest",
  },
});
