import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { bootstrapTelegramMiniApp } from "./telegram";

try {
  bootstrapTelegramMiniApp();
} catch {
  /* ignore outside Telegram */
}
import "./styles/tokens.css";
import "./styles/ui.css";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);