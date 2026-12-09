import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import "./ProfileSheet.css";

type Props = {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Выше лист — для длинных форм (рассылка). */
  size?: "default" | "tall";
  variant?: "default" | "casino";
};

export function ProfileSheet({
  open,
  title,
  onClose,
  children,
  size = "default",
  variant = "casino",
}: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      className={[
        "profile-sheet",
        size === "tall" ? "profile-sheet--tall" : "",
        variant === "casino" ? "profile-sheet--casino" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      role="dialog"
      aria-modal
      aria-labelledby="profile-sheet-title"
    >
      <button
        type="button"
        className="profile-sheet__backdrop"
        onClick={onClose}
        aria-label="Закрыть"
      />
      <div
        className={[
          "profile-sheet__panel",
          variant === "casino" ? "profile-sheet__panel--casino" : "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        <div className="profile-sheet__grab" aria-hidden />
        <header className="profile-sheet__head">
          <h2 id="profile-sheet-title">{title}</h2>
          <button type="button" className="profile-sheet__close" onClick={onClose}>
            ✕
          </button>
        </header>
        <div className="profile-sheet__body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}