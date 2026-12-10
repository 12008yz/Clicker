import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { lootWinSourceLabel } from "@tapforge/shared";
import {
  fetchAdminDashboardStats,
  type AdminDashboardStats,
  type AdminStatsPeriod,
} from "../../api";
import "./AdminStatsPanel.css";

type Props = {
  token: string;
  onOpenVoucherQueue?: () => void;
};

const PERIODS: { id: AdminStatsPeriod; label: string; title: string }[] = [
  { id: "today", label: "Сегодня", title: "Сегодня" },
  { id: "7d", label: "7 дней", title: "Последние 7 дней" },
  { id: "30d", label: "30 дней", title: "Последние 30 дней" },
];

function periodTitleUi(p: AdminStatsPeriod): string {
  return PERIODS.find((x) => x.id === p)?.title ?? "Последние 7 дней";
}

function fmt(n: number): string {
  return n.toLocaleString("ru-RU");
}

function compareLine(current: number, previous: number): string {
  if (current === previous) {
    return previous === 0
      ? "За прошлый такой же срок тоже было 0"
      : `Как за прошлый такой же срок (${fmt(previous)})`;
  }
  const diff = current - previous;
  const more = diff > 0;
  return `${more ? "Больше" : "Меньше"} на ${fmt(Math.abs(diff))} (было ${fmt(previous)})`;
}

function formatWeekRange(start: string, end: string): string {
  return `${shortDay(start)} — ${shortDay(end)}`;
}

function shortDay(key: string): string {
  try {
    return new Date(`${key}T12:00:00.000Z`).toLocaleDateString("ru-RU", {
      day: "numeric",
      month: "short",
    });
  } catch {
    return key;
  }
}

function MiniBars({
  points,
  field,
  ariaLabel,
}: {
  points: AdminDashboardStats["activity"]["chartDays"];
  field: "players" | "clicks";
  ariaLabel: string;
}) {
  const max = useMemo(
    () => Math.max(1, ...points.map((p) => p[field])),
    [points, field],
  );
  return (
    <div className="admin-stats__chart" role="img" aria-label={ariaLabel}>
      {points.map((p) => (
        <div key={p.date} className="admin-stats__chart-col">
          <div
            className="admin-stats__chart-bar"
            style={{ height: `${Math.round((p[field] / max) * 100)}%` }}
            title={`${p.label}: ${fmt(p[field])}`}
          />
          <span className="admin-stats__chart-label">{p.label}</span>
        </div>
      ))}
    </div>
  );
}

export function AdminStatsPanel({ token, onOpenVoucherQueue }: Props) {
  const [period, setPeriod] = useState<AdminStatsPeriod>("7d");
  const [data, setData] = useState<AdminDashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const loadSeq = useRef(0);

  const load = useCallback(() => {
    const seq = ++loadSeq.current;
    setLoading(true);
    setError(null);
    void fetchAdminDashboardStats(token, period)
      .then((next) => {
        if (seq === loadSeq.current) setData(next);
      })
      .catch(() => {
        if (seq === loadSeq.current) {
          setError(
            "Не удалось загрузить статистику. Нажми «Обновить» ещё раз.",
          );
        }
      })
      .finally(() => {
        if (seq === loadSeq.current) setLoading(false);
      });
  }, [token, period]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !data) {
    return <p className="admin-stats__status muted">Загружаем цифры…</p>;
  }

  if (error && !data) {
    return (
      <div className="admin-stats admin-stats--pad">
        <p className="admin-stats__error">{error}</p>
        <button type="button" className="admin-stats__refresh" onClick={load}>
          Обновить
        </button>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="admin-stats">
      <div
        className={
          loading ? "admin-stats__content admin-stats__content--loading" : "admin-stats__content"
        }
      >
        <p className="admin-stats__lead">
          Краткая сводка по игре. Игровые сутки — часовой пояс{" "}
          <strong>{data.timezone}</strong>. Сейчас смотришь:{" "}
          <strong>{periodTitleUi(period)}</strong>.
        </p>

        <div className="admin-stats__period" role="tablist" aria-label="Период">
          {PERIODS.map((p) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={period === p.id}
              className={
                period === p.id
                  ? "admin-stats__period-btn admin-stats__period-btn--active"
                  : "admin-stats__period-btn"
              }
              onClick={() => setPeriod(p.id)}
            >
              {p.label}
            </button>
          ))}
        </div>

        {error ? <p className="admin-stats__error small">{error}</p> : null}

        <section className="admin-stats__section">
          <h3 className="admin-stats__section-title">Игроки</h3>
          <p className="admin-stats__section-hint">
            Сколько людей в базе и кто реально заходил / тапал за выбранный срок.
          </p>
          <dl className="admin-stats__grid">
            <Stat
              name="Всего аккаунтов"
              value={fmt(data.players.total)}
              note={`${fmt(data.players.notBanned)} не в бане`}
            />
            <Stat
              name="Новых за период"
              value={fmt(data.players.newInPeriod)}
              note={compareLine(
                data.players.newInPeriod,
                data.players.newPreviousPeriod,
              )}
            />
            <Stat
              name="Зашли сегодня"
              value={fmt(data.players.loggedInToday)}
              note="Открыли игру хотя бы раз сегодня"
            />
            <Stat
              name="Тапали за период"
              value={fmt(data.players.clickedInPeriod)}
              note={compareLine(
                data.players.clickedInPeriod,
                data.players.clickedPreviousPeriod,
              )}
            />
          </dl>
        </section>

        <section className="admin-stats__section">
          <h3 className="admin-stats__section-title">Активность</h3>
          <p className="admin-stats__section-hint">
            Клики и квесты за выбранный период. Ниже — последние 14 дней на
            глаз.
          </p>
          <dl className="admin-stats__grid">
            <Stat
              name="Кликов всего"
              value={fmt(data.activity.clicksInPeriod)}
              note={compareLine(
                data.activity.clicksInPeriod,
                data.activity.clicksPreviousPeriod,
              )}
            />
            <Stat
              name="Квестов забрали"
              value={fmt(data.activity.questsClaimedInPeriod)}
              note="Награды за ежедневные задания"
            />
          </dl>
          <p className="admin-stats__chart-title">Заходы в игру по дням</p>
          <MiniBars
            points={data.activity.chartDays}
            field="players"
            ariaLabel="График заходов по дням"
          />
          <p className="admin-stats__chart-title">Клики по дням</p>
          <MiniBars
            points={data.activity.chartDays}
            field="clicks"
            ariaLabel="График кликов по дням"
          />
        </section>

        <section className="admin-stats__section">
          <h3 className="admin-stats__section-title">Покупки за Stars</h3>
          <p className="admin-stats__section-hint">
            Только успешно оплаченные. «Висит» — счёт выставили, но оплаты ещё
            нет.
          </p>
          <dl className="admin-stats__grid">
            <Stat
              name="Оплат за период"
              value={fmt(data.money.completedPurchases)}
              note={compareLine(
                data.money.completedPurchases,
                data.money.completedPreviousPeriod,
              )}
            />
            <Stat
              name="Stars за период"
              value={fmt(data.money.starsTotal)}
              note={compareLine(
                data.money.starsTotal,
                data.money.starsPreviousPeriod,
              )}
            />
            <Stat
              name="Счетов без оплаты"
              value={fmt(data.money.pendingPurchases)}
              note="Можно игнорировать, если их мало"
            />
          </dl>
          {data.money.topSkus.length > 0 ? (
            <ul className="admin-stats__list">
              <li className="admin-stats__list-head">Что покупали чаще всего</li>
              {data.money.topSkus.map((row) => (
                <li key={row.sku} className="admin-stats__list-row">
                  <span>{row.title}</span>
                  <span className="muted">
                    {fmt(row.count)} раз · {fmt(row.stars)} ★
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted small">За этот период оплат не было.</p>
          )}
        </section>

        <section className="admin-stats__section">
          <h3 className="admin-stats__section-title">Друзья и кланы</h3>
          <dl className="admin-stats__grid">
            <Stat
              name="Новых приглашений"
              value={fmt(data.social.referralsInPeriod)}
              note="Кто-то перешёл по реферальной ссылке"
            />
            <Stat
              name="Наград за друзей"
              value={fmt(data.social.referralsRewardedInPeriod)}
              note="Реферал выполнил условие — выдали бонус"
            />
            <Stat
              name="Кланов"
              value={fmt(data.social.clansTotal)}
              note={`${fmt(data.social.playersInClans)} игроков в кланах`}
            />
          </dl>
        </section>

        <section className="admin-stats__section">
          <h3 className="admin-stats__section-title">Призы и подарки</h3>
          <dl className="admin-stats__grid">
            <Stat
              name="Выигрышей за период"
              value={fmt(data.loot.winsInPeriod)}
              note="Кейсы, слот, сундук и т.д."
            />
            <Stat
              name="Ждут выдачи"
              value={fmt(data.loot.vouchersPending)}
              note="Telegram-подарки из очереди"
            />
          </dl>
          {data.loot.vouchersPending > 0 && onOpenVoucherQueue ? (
            <button
              type="button"
              className="admin-stats__link-btn"
              onClick={onOpenVoucherQueue}
            >
              Открыть очередь подарков →
            </button>
          ) : null}
          {data.loot.bySource.length > 0 ? (
            <ul className="admin-stats__list">
              {data.loot.bySource.map((row) => (
                <li key={row.source} className="admin-stats__list-row">
                  <span>{lootWinSourceLabel(row.source)}</span>
                  <span>{fmt(row.count)}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </section>

        <section className="admin-stats__section">
          <h3 className="admin-stats__section-title">Неделя и сезон</h3>
          <dl className="admin-stats__grid">
            <Stat
              name="Рейтинг этой недели"
              value={fmt(data.week.playersWithActivity)}
              note={`Игроков с очками · ${formatWeekRange(data.week.weekStart, data.week.weekEnd)}`}
            />
            {data.season ? (
              <Stat
                name={data.season.title}
                value={fmt(data.season.premiumBuyers)}
                note="Купили премиум-пропуск сезона"
              />
            ) : (
              <Stat
                name="Сезон"
                value="—"
                note="Сейчас активного сезона нет"
              />
            )}
          </dl>
        </section>

        <section className="admin-stats__section">
          <h3 className="admin-stats__section-title">Проблемные аккаунты</h3>
          <p className="admin-stats__section-hint">
            Не список людей — только сколько таких записей в базе.
          </p>
          <dl className="admin-stats__grid">
            <Stat name="В бане" value={fmt(data.moderation.banned)} />
            <Stat
              name="Помечены как fraud"
              value={fmt(data.moderation.fraudFlagged)}
            />
            <Stat
              name="Странные комбо"
              value={fmt(data.moderation.comboAnomalies)}
              note="Срабатывала защита от накрутки"
            />
          </dl>
        </section>
      </div>

      <div className="admin-stats__footer">
        <button
          type="button"
          className="admin-stats__refresh"
          onClick={load}
          disabled={loading}
        >
          {loading ? "Обновляем…" : "Обновить"}
        </button>
        <p className="muted small admin-stats__updated">
          Данные на {new Date(data.generatedAt).toLocaleString("ru-RU")}
        </p>
      </div>
    </div>
  );
}

function Stat({
  name,
  value,
  note,
}: {
  name: string;
  value: string;
  note?: string;
}) {
  return (
    <div className="admin-stats__stat">
      <dt className="admin-stats__stat-name">{name}</dt>
      <dd className="admin-stats__stat-value">{value}</dd>
      {note ? <dd className="admin-stats__stat-note muted small">{note}</dd> : null}
    </div>
  );
}