import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { ensureAppAssetsPreloaded } from "./lib/preloadAssets";
import { bootstrapTelegramMiniApp } from "./telegram";

try {
  bootstrapTelegramMiniApp();
} catch {
  /* ignore outside Telegram */
}

void ensureAppAssetsPreloaded();
import "./styles/tokens.css";
import "./styles/ui.css";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);