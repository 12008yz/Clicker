import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";

try {
  const tg = window.Telegram?.WebApp;
  tg?.ready();
  tg?.expand();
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