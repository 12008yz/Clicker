import { useEffect, useRef, useState } from "react";
import {
  fetchAdminMessagingLookup,
  fetchAdminMessagingStats,
  sendAdminBroadcast,
  type AdminMessageButtonRow,
  type AdminMessagingStats,
} from "../../api";
import "./AdminBroadcastPanel.css";

type Props = {
  token: string;
  myTelegramId: string;
};

export function AdminBroadcastPanel({ token, myTelegramId }: Props) {
  const [stats, setStats] = useState<AdminMessagingStats | null>(null);
  const [text, setText] = useState("");
  const [webAppUrl, setWebAppUrl] = useState("");
  const [withPlayButton, setWithPlayButton] = useState(true);
  const [buttonLabel, setButtonLabel] = useState("Играть");
  const [audience, setAudience] = useState<"all" | "self" | "one">("all");
  const [lookupQ, setLookupQ] = useState("");
  const [lookupHint, setLookupHint] = useState<string | null>(null);
  const [userId, setUserId] = useState("");
  const [telegramId, setTelegramId] = useState("");
  const [dryRun, setDryRun] = useState(true);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [noPreview, setNoPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    void (async () => {
      try {
        const s = await fetchAdminMessagingStats(token);
        setStats(s);
        setWebAppUrl(s.webAppUrl);
        setText(
          "<b>TapForge</b>\n\nЗамени этот текст на своё объявление для игроков.",
        );
        setLoadError(null);
      } catch (e) {
        setLoadError(e instanceof Error ? e.message : "forbidden");
      }
    })();
  }, [token]);

  const wrapBold = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const chunk = ta.value.slice(start, end) || "важное";
    ta.setRangeText(`<b>${chunk}</b>`, start, end, "end");
    setText(ta.value);
    ta.focus();
  };

  const buildButtonRows = (): AdminMessageButtonRow[] | undefined => {
    if (!withPlayButton) return undefined;
    const label = buttonLabel.trim() || "Играть";
    return [[{ text: label, webAppUrl: webAppUrl }]];
  };

  const resolveTarget = (): {
    target: "all" | "user";
    userId?: string;
    telegramId?: string;
  } => {
    if (audience === "all") return { target: "all" };
    if (audience === "self") {
      return { target: "user", telegramId: myTelegramId };
    }
    return {
      target: "user",
      userId: userId || undefined,
      telegramId: telegramId || undefined,
    };
  };

  const onLookup = async () => {
    const q = lookupQ.trim();
    setLookupHint("Ищем…");
    try {
      const params: {
        username?: string;
        telegramId?: string;
        userId?: string;
      } = {};
      if (q.startsWith("@")) params.username = q.slice(1);
      else if (/^\d+$/.test(q)) params.telegramId = q;
      else if (q.length >= 8) params.userId = q;
      else params.username = q;
      const u = await fetchAdminMessagingLookup(token, params);
      setUserId(u.id);
      setTelegramId(u.telegramId);
      setLookupHint(
        `Нашли: ${u.firstName ?? "игрок"} @${u.username ?? "—"}` +
          (u.bannedAt ? " (в бане — не уйдёт)" : ""),
      );
    } catch {
      setUserId("");
      setTelegramId("");
      setLookupHint("Не нашли — проверь @ник или id");
    }
  };

  const onSend = async () => {
    const trimmed = text.trim();
    if (!trimmed) return;

    if (audience === "one" && !userId && !telegramId) {
      setLog("Сначала найди игрока по @нику или id");
      return;
    }

    setBusy(true);
    setLog(null);
    try {
      const t = resolveTarget();
      const res = await sendAdminBroadcast(token, {
        text: trimmed,
        parseMode: "HTML",
        buttonRows: buildButtonRows(),
        target: t.target,
        userId: t.userId,
        telegramId: t.telegramId,
        dryRun,
        disableWebPagePreview: noPreview,
      });
      if (res.dryRun) {
        setLog(
          `Готово к проверке: получателей ${res.audience}. Сними «Только посчитать» и нажми снова — уйдёт в бот.`,
        );
      } else {
        setLog(
          `Отправлено: ${res.sent} из ${res.audience}` +
            (res.failed > 0 ? `, не дошло: ${res.failed}` : ""),
        );
      }
    } catch (e) {
      setLog(e instanceof Error ? e.message : "Не удалось отправить");
    } finally {
      setBusy(false);
    }
  };

  if (loadError) {
    return (
      <p className="admin-broadcast admin-broadcast--pad error small">
        Нет доступа ({loadError})
      </p>
    );
  }

  const primaryLabel = dryRun
    ? "Посчитать получателей"
    : audience === "self"
      ? "Отправить себе в бот"
      : audience === "one"
        ? "Отправить одному"
        : "Отправить всем";

  return (
    <div className="admin-broadcast">
      <div className="admin-broadcast__content">
        <p className="admin-broadcast__lead">
          Сообщение придёт в <strong>личку от бота</strong>. Сначала «Посчитать»,
          потом сними галочку внизу и отправь по-настоящему.
        </p>

        {stats ? (
          <p className="admin-broadcast__chipline muted small">
            В базе игроков: {stats.activeUsers}
            {!stats.botConfigured ? " · нет BOT_TOKEN" : ""}
          </p>
        ) : null}

        <section className="admin-broadcast__step">
          <h3 className="admin-broadcast__step-title">1. Текст</h3>
          <button
            type="button"
            className="admin-broadcast__mini-btn"
            onClick={wrapBold}
          >
            Выделить жирным
          </button>
          <textarea
            ref={textareaRef}
            className="admin-broadcast__text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={5}
            placeholder="Текст сообщения…"
          />
          <p className="muted small admin-broadcast__hint">
            Можно теги: &lt;b&gt;жирный&lt;/b&gt;, &lt;i&gt;курсив&lt;/i&gt;
          </p>
        </section>

        <section className="admin-broadcast__step">
          <h3 className="admin-broadcast__step-title">2. Кнопка под текстом</h3>
          <label className="admin-broadcast__check">
            <input
              type="checkbox"
              checked={withPlayButton}
              onChange={(e) => setWithPlayButton(e.target.checked)}
            />
            Кнопка «Играть» → открывает игру
          </label>
          {withPlayButton ? (
            <input
              className="admin-broadcast__input"
              value={buttonLabel}
              onChange={(e) => setButtonLabel(e.target.value)}
              placeholder="Надпись на кнопке"
            />
          ) : null}
        </section>

        <section className="admin-broadcast__step">
          <h3 className="admin-broadcast__step-title">3. Кому</h3>
          <div className="admin-broadcast__segments" role="group" aria-label="Кому отправить">
            <button
              type="button"
              className={
                audience === "all" ? "admin-broadcast__seg is-on" : "admin-broadcast__seg"
              }
              onClick={() => setAudience("all")}
            >
              Всем
            </button>
            <button
              type="button"
              className={
                audience === "self" ? "admin-broadcast__seg is-on" : "admin-broadcast__seg"
              }
              onClick={() => setAudience("self")}
            >
              Себе
            </button>
            <button
              type="button"
              className={
                audience === "one" ? "admin-broadcast__seg is-on" : "admin-broadcast__seg"
              }
              onClick={() => setAudience("one")}
            >
              Одному
            </button>
          </div>
          {audience === "one" ? (
            <div className="admin-broadcast__lookup">
              <input
                value={lookupQ}
                onChange={(e) => setLookupQ(e.target.value)}
                placeholder="@username или telegram id"
              />
              <button type="button" className="btn-ghost" onClick={() => void onLookup()}>
                Найти
              </button>
              {lookupHint ? <p className="muted small">{lookupHint}</p> : null}
            </div>
          ) : null}
          {audience === "self" ? (
            <p className="muted small admin-broadcast__hint">
              Тест на твой id {myTelegramId} — нужен /start у бота.
            </p>
          ) : null}
        </section>

        <button
          type="button"
          className="admin-broadcast__more"
          onClick={() => setShowAdvanced((v) => !v)}
        >
          {showAdvanced ? "Скрыть доп. настройки" : "Доп. настройки"}
        </button>
        {showAdvanced ? (
          <label className="admin-broadcast__check admin-broadcast__step">
            <input
              type="checkbox"
              checked={noPreview}
              onChange={(e) => setNoPreview(e.target.checked)}
            />
            Не показывать превью ссылок в тексте
          </label>
        ) : null}

        <p className="muted small admin-broadcast__spacer-hint">
          Дойдёт только тем, кто хоть раз нажал /start в боте.
        </p>
      </div>

      <div className="admin-broadcast__footer">
        <label className="admin-broadcast__check admin-broadcast__check--footer">
          <input
            type="checkbox"
            checked={dryRun}
            onChange={(e) => setDryRun(e.target.checked)}
          />
          Только посчитать (не слать)
        </label>
        <button
          type="button"
          className="btn-primary admin-broadcast__submit"
          disabled={busy || !text.trim()}
          onClick={() => void onSend()}
        >
          {busy ? "Подождите…" : primaryLabel}
        </button>
        {log ? (
          <p className="admin-broadcast__log small" role="status">
            {log}
          </p>
        ) : null}
      </div>
    </div>
  );
}