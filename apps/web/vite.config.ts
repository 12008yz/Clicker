import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

export default defineConfig({
  // Прод на том же домене, что и pyBot: VITE_BASE_PATH=/tapforge/
  base: process.env.VITE_BASE_PATH || "/",
  envDir: repoRoot,
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
  },
  resolve: {
    alias: {
      "@tapforge/shared": resolve(repoRoot, "packages/shared/src/index.ts"),
    },
  },
});
