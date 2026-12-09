import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { ensureAppAssetsPreloaded } from "./lib/preloadAssets";
import {
  applyCompositorSafeClass,
  bootstrapTelegramMiniApp,
} from "./telegram";
import "./styles/tokens.css";
import "./styles/ui.css";
import "./styles/compositor-safe.css";
import "./index.css";

try {
  bootstrapTelegramMiniApp();
} catch {
  applyCompositorSafeClass();
}

void ensureAppAssetsPreloaded();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);