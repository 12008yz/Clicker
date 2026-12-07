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
};

type ButtonDraft = {
  id: string;
  text: string;
  kind: "webapp" | "url";
  url: string;
};

function snippetInsert(
  ta: HTMLTextAreaElement,
  open: string,
  close: string,
) {
  const start = ta.selectionStart;
  const end = ta.selectionEnd;
  const selected = ta.value.slice(start, end);
  const next = open + selected + close;
  ta.setRangeText(next, start, end, "end");
  ta.focus();
}

function collectRows(
  drafts: ButtonDraft[][],
  webAppUrl: string,
): AdminMessageButtonRow[] {
  const rows: AdminMessageButtonRow[] = [];
  for (const row of drafts) {
    const out: AdminMessageButtonRow[number][] = [];
    for (const b of row) {
      const text = b.text.trim();
      if (!text) continue;
      if (b.kind === "webapp") {
        out.push({ text, webAppUrl: b.url.trim() || webAppUrl });
      } else {
        const url = b.url.trim();
        if (url) out.push({ text, url });
      }
    }
    if (out.length) rows.push(out);
  }
  return rows;
}

let btnSeq = 0;
function newBtn(webAppUrl: string): ButtonDraft {
  return {
    id: `b-${++btnSeq}`,
    text: "Играть",
    kind: "webapp",
    url: webAppUrl,
  };
}

export function AdminBroadcastPanel({ token }: Props) {
  const [stats, setStats] = useState<AdminMessagingStats | null>(null);
  const [text, setText] = useState(
    "<b>TapForge</b>\n\nКороткое сообщение для игроков.",
  );
  const [webAppUrl, setWebAppUrl] = useState("");
  const [buttonRows, setButtonRows] = useState<ButtonDraft[][]>([]);
  const [target, setTarget] = useState<"all" | "user">("all");
  const [lookupQ, setLookupQ] = useState("");
  const [lookupHint, setLookupHint] = useState<string | null>(null);
  const [userId, setUserId] = useState("");
  const [telegramId, setTelegramId] = useState("");
  const [dryRun, setDryRun] = useState(true);
  const [noPreview, setNoPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const rowsInitialized = useRef(false);

  useEffect(() => {
    void (async () => {
      try {
        const s = await fetchAdminMessagingStats(token);
        setStats(s);
        setWebAppUrl(s.webAppUrl);
        if (!rowsInitialized.current) {
          rowsInitialized.current = true;
          setButtonRows([[newBtn(s.webAppUrl)]]);
        }
        setLoadError(null);
      } catch (e) {
        setLoadError(e instanceof Error ? e.message : "forbidden");
      }
    })();
  }, [token]);

  const onLookup = async () => {
    const q = lookupQ.trim();
    setLookupHint("…");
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
        `${u.firstName ?? "—"} @${u.username ?? "—"}` +
          (u.bannedAt ? " (в бане)" : ""),
      );
    } catch {
      setUserId("");
      setTelegramId("");
      setLookupHint("Не найден");
    }
  };

  const onSend = async () => {
    setBusy(true);
    setLog("Отправка…");
    try {
      const res = await sendAdminBroadcast(token, {
        text: text.trim(),
        parseMode: "HTML",
        buttonRows: collectRows(buttonRows, webAppUrl),
        target,
        userId: userId || undefined,
        telegramId: telegramId || undefined,
        dryRun,
        disableWebPagePreview: noPreview,
      });
      setLog(
        res.dryRun
          ? `Пробный: аудитория ${res.audience}`
          : `Отправлено ${res.sent} из ${res.audience}, ошибок ${res.failed}`,
      );
    } catch (e) {
      setLog(e instanceof Error ? e.message : "Ошибка");
    } finally {
      setBusy(false);
    }
  };

  if (loadError) {
    return <p className="error small">Нет доступа ({loadError})</p>;
  }

  return (
    <div className="admin-broadcast">
      {stats ? (
        <p className="admin-broadcast__stats muted small">
          Игроков {stats.activeUsers} / {stats.totalUsers}
          {!stats.botConfigured ? " · бот не настроен" : null}
        </p>
      ) : null}

      <div className="admin-broadcast__toolbar">
        {(
          [
            ["<b>", "</b>", "Ж"],
            ["<i>", "</i>", "К"],
            ["<u>", "</u>", "Ч"],
            ["<code>", "</code>", "</>"],
          ] as const
        ).map(([open, close, label]) => (
          <button
            key={label}
            type="button"
            className="admin-broadcast__chip"
            onClick={() => {
              const ta = document.getElementById(
                "admin-broadcast-text",
              ) as HTMLTextAreaElement | null;
              if (ta) snippetInsert(ta, open, close);
              setText(
                (document.getElementById("admin-broadcast-text") as HTMLTextAreaElement)
                  ?.value ?? text,
              );
            }}
          >
            {label}
          </button>
        ))}
      </div>

      <label className="admin-broadcast__label" htmlFor="admin-broadcast-text">
        Текст (HTML)
      </label>
      <textarea
        id="admin-broadcast-text"
        className="admin-broadcast__text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={6}
      />

      <div
        className="admin-broadcast__preview"
        dangerouslySetInnerHTML={{
          __html: text.replace(/\n/g, "<br>"),
        }}
      />

      <label className="admin-broadcast__check">
        <input
          type="checkbox"
          checked={noPreview}
          onChange={(e) => setNoPreview(e.target.checked)}
        />
        Без превью ссылок
      </label>

      <p className="admin-broadcast__label">Кнопки</p>
      {buttonRows.map((row, ri) => (
        <div key={ri} className="admin-broadcast__row">
          {row.map((b) => (
            <div key={b.id} className="admin-broadcast__btn-edit">
              <input
                value={b.text}
                placeholder="Текст"
                onChange={(e) => {
                  const next = buttonRows.map((r, i) =>
                    i === ri
                      ? r.map((x) =>
                          x.id === b.id ? { ...x, text: e.target.value } : x,
                        )
                      : r,
                  );
                  setButtonRows(next);
                }}
              />
              <select
                value={b.kind}
                onChange={(e) => {
                  const kind = e.target.value as "webapp" | "url";
                  const next = buttonRows.map((r, i) =>
                    i === ri
                      ? r.map((x) =>
                          x.id === b.id
                            ? {
                                ...x,
                                kind,
                                url:
                                  kind === "webapp"
                                    ? webAppUrl
                                    : x.url === webAppUrl
                                      ? "https://"
                                      : x.url,
                              }
                            : x,
                        )
                      : r,
                  );
                  setButtonRows(next);
                }}
              >
                <option value="webapp">Mini App</option>
                <option value="url">Ссылка</option>
              </select>
              <input
                value={b.url}
                readOnly={b.kind === "webapp"}
                onChange={(e) => {
                  const next = buttonRows.map((r, i) =>
                    i === ri
                      ? r.map((x) =>
                          x.id === b.id ? { ...x, url: e.target.value } : x,
                        )
                      : r,
                  );
                  setButtonRows(next);
                }}
              />
            </div>
          ))}
          <button
            type="button"
            className="btn-ghost small"
            onClick={() => {
              setButtonRows(
                buttonRows.map((r, i) =>
                  i === ri ? [...r, newBtn(webAppUrl)] : r,
                ),
              );
            }}
          >
            + кнопка
          </button>
        </div>
      ))}
      <button
        type="button"
        className="btn-ghost small admin-broadcast__add-row"
        onClick={() => setButtonRows([...buttonRows, [newBtn(webAppUrl)]])}
      >
        + ряд
      </button>

      <label className="admin-broadcast__label" htmlFor="admin-target">
        Кому
      </label>
      <select
        id="admin-target"
        className="admin-broadcast__select"
        value={target}
        onChange={(e) => setTarget(e.target.value as "all" | "user")}
      >
        <option value="all">Все (не в бане)</option>
        <option value="user">Один игрок</option>
      </select>

      {target === "user" ? (
        <div className="admin-broadcast__lookup">
          <input
            value={lookupQ}
            onChange={(e) => setLookupQ(e.target.value)}
            placeholder="@username или telegram id"
          />
          <button type="button" className="btn-ghost" onClick={() => void onLookup()}>
            Найти
          </button>
          {lookupHint ? (
            <p className="muted small">{lookupHint}</p>
          ) : null}
        </div>
      ) : null}

      <label className="admin-broadcast__check">
        <input
          type="checkbox"
          checked={dryRun}
          onChange={(e) => setDryRun(e.target.checked)}
        />
        Пробный запуск
      </label>

      <button
        type="button"
        className="btn-primary profile-sheet__cta"
        disabled={busy || !text.trim()}
        onClick={() => void onSend()}
      >
        {busy ? "…" : dryRun ? "Проверить" : "Отправить"}
      </button>
      {log ? <p className="admin-broadcast__log small">{log}</p> : null}
      <p className="muted small admin-broadcast__foot">
        Дойдёт только тем, кто писал боту (/start).
      </p>
    </div>
  );
}