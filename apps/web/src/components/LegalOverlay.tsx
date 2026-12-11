import { useEffect, useState } from "react";
import type { LegalDoc, LegalDocId } from "@tapforge/shared";
import { LEGAL_DOCS } from "@tapforge/shared";
import { fetchLegalDoc } from "../api";
import "./LegalOverlay.css";

type Props = {
  docId: LegalDocId;
  onClose: () => void;
};

export function LegalOverlay({ docId, onClose }: Props) {
  const [doc, setDoc] = useState<LegalDoc | null>(LEGAL_DOCS[docId] ?? null);

  useEffect(() => {
    void fetchLegalDoc(docId)
      .then(setDoc)
      .catch(() => {
        /* bundled fallback */
      });
  }, [docId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!doc) return null;

  return (
    <div
      className="legal-overlay"
      role="dialog"
      aria-modal
      aria-labelledby="legal-title"
    >
      <button
        type="button"
        className="legal-overlay__backdrop"
        onClick={onClose}
        aria-label="Закрыть"
      />
      <div className="legal-overlay__panel">
        <header className="legal-overlay__head">
          <h2 id="legal-title">{doc.title}</h2>
          <p className="muted small">
            v{doc.version} · обновлено {doc.updated}
          </p>
          <button type="button" className="legal-overlay__close" onClick={onClose}>
            ✕
          </button>
        </header>
        <div className="legal-overlay__body">
          {doc.paragraphs.map((p, i) => (
            <p key={i}>
              {p.split(/(https:\/\/[^\s]+)/g).map((part, j) =>
                part.startsWith("https://") ? (
                  <a
                    key={j}
                    href={part}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="legal-overlay__link"
                  >
                    {part}
                  </a>
                ) : (
                  part
                ),
              )}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}