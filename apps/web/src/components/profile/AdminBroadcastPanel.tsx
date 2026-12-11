import { useEffect, useRef, useState } from "react";
import {
  fetchAdminMessagingLookup,
  fetchAdminMessagingStats,
  sendAdminBroadcast,
  uploadAdminBroadcastImage,
  type AdminMessageButtonRow,
  type AdminMessagingStats,
} from "../../api";
import { compressBroadcastImageFile } from "../../lib/compressBroadcastImage";
import "./AdminBroadcastPanel.css";

type Props = {
  token: string;
  myTelegramId: string;
};

function redactSecrets(msg: string): string {
  return msg
    .replace(/\/bot\d+:[A-Za-z0-9_-]+\//gi, "/bot***/")
    .replace(/\b\d{6,12}:[A-Za-z0-9_-]{20,}\b/g, "***:***");
}

function explainSendError(msg: string): string {
  const safe = redactSecrets(msg);
  const m = safe.toLowerCase();
  if (m.includes("chat not found") || m.includes("user not found")) {
    return "Открой личку с ботом и нажми /start (одного Mini App мало).";
  }
  if (m.includes("bot was blocked")) {
    return "Этот аккаунт заблокировал бота.";
  }
  if (m.includes("401") || m.includes("unauthorized")) {
    return "BOT_TOKEN неверный или отозван. В BotFather сделай Revoke и обнови токен на сервере.";
  }
  if (m.includes("network request") || m.includes("telegram_probe_timeout")) {
    return "С VPS нет исходящего доступа к api.telegram.org (часто из‑за блокировок в РФ). Нужен TELEGRAM_PROXY в /opt/tapforge/.env и restart API. Пока — шли скриптом с ПК.";
  }
  if (
    m.includes("failed to get http") ||
    m.includes("wrong file") ||
    m.includes("photo_http_") ||
    m.includes("photo_not_image")
  ) {
    return "Картинка недоступна — сними галку «Прикрепить картинку» или загрузи другое фото.";
  }
  if (m.includes("can't parse entities") || m.includes("parse")) {
    return "Ошибка разметки HTML — закрой теги <b>, <i> или упрости текст.";
  }
  if (m.includes("button") && m.includes("invalid")) {
    return "Кнопка Mini App: в .env нужен WEBAPP_URL с https://…/tapforge/";
  }
  return safe;
}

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
  const [withPhoto, setWithPhoto] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoUploadBusy, setPhotoUploadBusy] = useState(false);
  const [customPhotoUrl, setCustomPhotoUrl] = useState("");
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
          "<b>TapForge обновился</b>\n\nНовый дизайн — заходи в игру: слоты, колесо, кейсы.",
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

  const effectivePhotoUrl = (() => {
    if (!withPhoto) return undefined;
    const custom = customPhotoUrl.trim();
    if (custom.startsWith("https://")) return custom;
    return photoUrl ?? undefined;
  })();

  const onPickPhoto = (file: File | undefined) => {
    if (!file || !file.type.startsWith("image/")) return;
    void (async () => {
      setPhotoUploadBusy(true);
      setLog(null);
      try {
        const prepared = await compressBroadcastImageFile(file);
        if (prepared.size > 4 * 1024 * 1024) {
          setLog("Картинка больше 4 МБ — выбери другое фото или меньшее разрешение");
          return;
        }
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === "string") resolve(reader.result);
            else reject(new Error("read_failed"));
          };
          reader.onerror = () => reject(reader.error ?? new Error("read_failed"));
          reader.readAsDataURL(prepared);
        });
        if (dataUrl.length > 5_900_000) {
          setLog(
            "Даже после сжатия файл слишком большой — выбери другое фото или меньшее разрешение.",
          );
          return;
        }
        const up = await uploadAdminBroadcastImage(token, dataUrl);
        setCustomPhotoUrl("");
        setPhotoUrl(up.url);
        setWithPhoto(true);
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Не загрузилось";
        const low = msg.toLowerCase();
        if (
          low.includes("too large") ||
          msg === "image_too_large" ||
          msg.includes("invalid_body")
        ) {
          setLog(
            "Файл слишком большой для загрузки — выбери другое фото; на сервере должен быть обновлённый API (лимит 8 МБ).",
          );
        } else if (msg === "compress_failed" || msg === "read_failed") {
          setLog("Не удалось обработать картинку — попробуй JPG/PNG поменьше.");
        } else {
          setLog(msg);
        }
      } finally {
        setPhotoUploadBusy(false);
      }
    })();
  };

  const onSend = async () => {
    const trimmed = text.trim();
    if (!trimmed) return;

    if (withPhoto && !effectivePhotoUrl) {
      setLog(
        "Включена картинка, но файл не выбран — «Своё фото», «Карточка TapForge» или ссылка HTTPS.",
      );
      return;
    }

    if (withPhoto && effectivePhotoUrl && trimmed.length > 1024) {
      setLog("С картинкой текст до 1024 символов — сократи текст");
      return;
    }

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
        photoUrl: effectivePhotoUrl,
      });
      if (res.dryRun) {
        setLog(
          `Готово к проверке: получателей ${res.audience}. Сними «Только посчитать» и нажми снова — уйдёт в бот.`,
        );
      } else if (res.queued) {
        setLog(
          `Рассылка запущена на ${res.audience} чел. Сообщения уходят в фоне за 1–3 мин — можно закрыть экран.`,
        );
      } else {
        let line =
          `Отправлено: ${res.sent} из ${res.audience}` +
          (res.failed > 0 ? `, не дошло: ${res.failed}` : "");
        const firstFail = res.failures?.[0];
        if (firstFail?.error) {
          const hint = explainSendError(firstFail.error);
          line += `\n\n${hint}`;
          if (hint !== firstFail.error) {
            line += `\n(${firstFail.error})`;
          }
        }
        setLog(line);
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
          Рассылка в личку от бота: текст (картинка и кнопка — по желанию).
          Сначала «Посчитать», потом сними галочку и отправь. На VPS в РФ нужен
          исходящий <code>TELEGRAM_PROXY</code>, иначе отправка с сервера не
          дойдёт.
        </p>

        {stats ? (
          <p className="admin-broadcast__chipline muted small">
            В базе игроков: {stats.activeUsers}
            {!stats.botConfigured ? " · нет BOT_TOKEN" : ""}
            {stats.botConfigured &&
            stats.botApiReachable === true &&
            stats.botUsername
              ? ` · @${stats.botUsername} ок`
              : ""}
            {stats.botConfigured && stats.botApiReachable === false
              ? " · API Telegram с сервера недоступен"
              : ""}
          </p>
        ) : null}

        {stats?.botConfigured && stats.botApiReachable === false ? (
          <p className="error small admin-broadcast__hint">
            Рассылка не уйдёт: с VPS не достучаться до api.telegram.org.
            {stats.telegramProxyConfigured
              ? " Проверь, что прокси запущен и совпадает с pyBot."
              : " Добавь в /opt/tapforge/.env TELEGRAM_PROXY (как у pyBot), затем systemctl restart tapforge-api."}
            {stats.botApiError
              ? ` ${
                  stats.botApiError === "telegram_probe_timeout"
                    ? "Таймаут до api.telegram.org — нужен TELEGRAM_PROXY"
                    : redactSecrets(stats.botApiError)
                }`
              : ""}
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
          <h3 className="admin-broadcast__step-title">2. Картинка</h3>
          <label className="admin-broadcast__check">
            <input
              type="checkbox"
              checked={withPhoto}
              onChange={(e) => setWithPhoto(e.target.checked)}
            />
            Прикрепить картинку (текст станет подписью под фото)
          </label>
          {withPhoto ? (
            <>
              {effectivePhotoUrl ? (
                <img
                  className="admin-broadcast__preview-img"
                  src={effectivePhotoUrl}
                  alt=""
                />
              ) : null}
              <div className="admin-broadcast__photo-actions">
                {stats?.broadcastCardUrl ? (
                  <button
                    type="button"
                    className="admin-broadcast__mini-btn"
                    onClick={() => {
                      setCustomPhotoUrl("");
                      setPhotoUrl(stats.broadcastCardUrl);
                    }}
                  >
                    Карточка TapForge
                  </button>
                ) : null}
                <label className="admin-broadcast__file-btn">
                  {photoUploadBusy ? "Загрузка…" : "Своё фото"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    hidden
                    disabled={photoUploadBusy}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      onPickPhoto(file);
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>
              <p className="muted small admin-broadcast__hint">
                Фото с телефона сожмётся автоматически (до 4 МБ). С картинкой — до
                1024 символов в тексте.
                {text.length > 900 && withPhoto
                  ? ` Сейчас: ${text.length}`
                  : ""}
              </p>
            </>
          ) : null}
        </section>

        <section className="admin-broadcast__step">
          <h3 className="admin-broadcast__step-title">3. Кнопка под сообщением</h3>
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
          <h3 className="admin-broadcast__step-title">4. Кому</h3>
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
          <div className="admin-broadcast__step">
            {!withPhoto ? (
              <label className="admin-broadcast__check">
                <input
                  type="checkbox"
                  checked={noPreview}
                  onChange={(e) => setNoPreview(e.target.checked)}
                />
                Не показывать превью ссылок (только без картинки)
              </label>
            ) : null}
            <label className="admin-broadcast__label" htmlFor="admin-photo-url">
              Ссылка на картинку (HTTPS)
            </label>
            <input
              id="admin-photo-url"
              className="admin-broadcast__input"
              value={customPhotoUrl}
              onChange={(e) => {
                setCustomPhotoUrl(e.target.value);
                if (e.target.value.trim().startsWith("https://")) {
                  setPhotoUrl(null);
                }
              }}
              placeholder="https://..."
            />
          </div>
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
          disabled={
            busy ||
            !text.trim() ||
            Boolean(stats?.botConfigured && stats.botApiReachable === false)
          }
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