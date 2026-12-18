import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "FinBud",
    short_name: "FinBud",
    description: "Your AI money buddy: balances, debts, budgets, reminders and coaching in one place.",
    start_url: "/app/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#0b0c10",
    theme_color: "#5b4ce6",
    categories: ["finance", "productivity"],
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Log an expense", url: "/app/transactions/?new=1" },
      { name: "Ask the coach", url: "/app/coach/" },
    ],
  };
}
