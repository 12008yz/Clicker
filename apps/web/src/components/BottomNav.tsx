import { SLOTS_TAB_ENABLED } from "../lib/features";
import "./BottomNav.css";

export type Tab = "game" | "slots" | "rewards" | "friends" | "mine";

type Item = {
  id: Tab;
  label: string;
  Icon: (props: { active: boolean }) => JSX.Element;
};

function stroke(active: boolean) {
  return active ? "var(--nav-active)" : "var(--nav-icon)";
}

function IconHome({ active }: { active: boolean }) {
  const c = stroke(active);
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M5 10.5 12 5l7 5.5V19a1.5 1.5 0 0 1-1.5 1.5H15v-6h-6v6H6.5A1.5 1.5 0 0 1 5 19v-8.5Z"
        stroke={c}
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <circle cx="17.5" cy="8" r="2.25" stroke={c} strokeWidth="1.5" />
      <circle cx="19.25" cy="8" r="0.55" fill={c} />
    </svg>
  );
}

function IconSlots({ active }: { active: boolean }) {
  const c = stroke(active);
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect
        x="4"
        y="5"
        width="16"
        height="14"
        rx="2.5"
        stroke={c}
        strokeWidth="1.75"
      />
      <path d="M4 10h16" stroke={c} strokeWidth="1.75" />
      <circle cx="8.5" cy="13.5" r="1.25" fill={c} />
      <circle cx="12" cy="13.5" r="1.25" fill={c} />
      <circle cx="15.5" cy="13.5" r="1.25" fill={c} />
      <path d="M9 3.5v2M15 3.5v2" stroke={c} strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

function IconGift({ active }: { active: boolean }) {
  const c = stroke(active);
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect
        x="4"
        y="10"
        width="16"
        height="10"
        rx="2"
        stroke={c}
        strokeWidth="1.75"
      />
      <path d="M4 14h16M12 10v10" stroke={c} strokeWidth="1.75" />
      <path
        d="M12 10c-2-3-5-3-5-1.2S9.5 11 12 10c2.5 1 5 .6 5-1.2S14 7 12 10Z"
        stroke={c}
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconTrophy({ active }: { active: boolean }) {
  const c = stroke(active);
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M8 5h8v5a4 4 0 0 1-8 0V5Z"
        stroke={c}
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M8 7H5.5A2.5 2.5 0 0 0 5.5 12H8M16 7h2.5A2.5 2.5 0 0 1 18.5 12H16"
        stroke={c}
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M10 14h4v2a2 2 0 0 1-2 2h0a2 2 0 0 1-2-2v-2ZM9 20h6"
        stroke={c}
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

function IconUser({ active }: { active: boolean }) {
  const c = stroke(active);
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="8" r="3.25" stroke={c} strokeWidth="1.75" />
      <path
        d="M5.5 19c1.5-3 4-4.5 6.5-4.5S17 16 18.5 19"
        stroke={c}
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

const TOUR_ATTR: Partial<Record<Tab, string>> = {
  rewards: "nav-rewards",
  slots: "nav-slots",
};

const NAV_ITEMS: Item[] = [
  { id: "game", label: "Главная", Icon: IconHome },
  { id: "slots", label: "Слоты", Icon: IconSlots },
  { id: "rewards", label: "Лавка", Icon: IconGift },
  { id: "friends", label: "Топ", Icon: IconTrophy },
  { id: "mine", label: "Профиль", Icon: IconUser },
];

const items = NAV_ITEMS.filter(
  (item) => SLOTS_TAB_ENABLED || item.id !== "slots",
);

type Props = {
  tab: Tab;
  onTab: (t: Tab) => void;
};

export function BottomNav({ tab, onTab }: Props) {
  return (
    <nav className="bottom-nav" aria-label="Основное меню">
      <div
        className="bottom-nav__dock"
        style={{
          gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`,
        }}
      >
        {items.map((item) => {
          const active = tab === item.id;
          const Icon = item.Icon;
          return (
            <button
              key={item.id}
              type="button"
              className={`bottom-nav__btn${active ? " bottom-nav__btn--active" : ""}${
                item.id === "game" ? " bottom-nav__btn--home" : ""
              }`}
              aria-current={active ? "page" : undefined}
              data-tour={TOUR_ATTR[item.id]}
              onClick={() => {
                try {
                  window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("light");
                } catch {
                  /* outside TMA */
                }
                onTab(item.id);
              }}
            >
              <span className="bottom-nav__icon-wrap">
                <Icon active={active} />
              </span>
              <span className="bottom-nav__label">{item.label}</span>
              {active && <span className="bottom-nav__shine" aria-hidden />}
            </button>
          );
        })}
      </div>
    </nav>
  );
}