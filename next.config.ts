import type { NextConfig } from "next";

// FinBud ships as a static, client-rendered app. That keeps it fast on any
// CDN (Amplify Hosting), and the same build can be wrapped as a native
// desktop/mobile app later (Capacitor / Tauri) without a Node server.
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  trailingSlash: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
