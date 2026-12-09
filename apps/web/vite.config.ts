import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

export default defineConfig({
  // Прод на том же домене, что и pyBot: VITE_BASE_PATH=/tapforge/
  base: process.env.VITE_BASE_PATH || "/",
  envDir: repoRoot,
  plugins: [
    react(),
    {
      name: "strip-crossorigin",
      transformIndexHtml(html) {
        const sha = process.env.VITE_BUILD_SHA ?? "dev";
        return html
          .replace(/\s+crossorigin(="[^"]*")?/g, "")
          .replace(
            "</head>",
            `    <meta name="tapforge-build" content="${sha}" />\n  </head>`,
          );
      },
    },
  ],
  build: {
    target: "es2020",
  },
  server: {
    port: 5173,
    host: true,
    proxy: {
      "^/(auth|me|game|shop|quests|cosmetics|leaderboard|players|referral|share|clan|season|exchange|loot|slot|legal|admin|webhook|broadcast-media)(/|$)":
        {
          target: "http://127.0.0.1:3000",
          changeOrigin: true,
        },
    },
  },
  resolve: {
    alias: {
      "@tapforge/shared": resolve(repoRoot, "packages/shared/src/index.ts"),
    },
  },
});
