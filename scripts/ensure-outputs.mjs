// Amplify writes amplify_outputs.json during `ampx sandbox` or the Amplify
// Hosting build. For local builds without a backend we write a stub, and the
// app starts in demo mode with sample data stored in the browser.
import { existsSync, writeFileSync } from "node:fs";

if (!existsSync("amplify_outputs.json")) {
  writeFileSync("amplify_outputs.json", JSON.stringify({ version: "1.4" }, null, 2) + "\n");
  console.log("[finbud] No amplify_outputs.json found, wrote a demo-mode stub.");
}
