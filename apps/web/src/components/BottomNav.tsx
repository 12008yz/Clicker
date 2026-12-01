import "./BottomNav.css";

export type Tab = "game" | "mine" | "friends" | "rewards" | "shop";

type Item = { id: Tab; label: string; icon: string };

const items: Item[] = [
  { id: "game", label: "Кузница", icon: "⚒" },
  { id: "shop", label: "Усиления", icon: "🛒" },
  { id: "rewards", label: "Награды", icon: "🎁" },
  { id: "friends", label: "Друзья", icon: "👥" },
  { id: "mine", label: "Шахта", icon: "⛏" },
];

type Props = {
  tab: Tab;
  onTab: (t: Tab) => void;
};

export function BottomNav({ tab, onTab }: Props) {
  return (
    <nav className="bottom-nav bottom-nav--five">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className={tab === item.id ? "active" : ""}
          onClick={() => onTab(item.id)}
        >
          <span className="bottom-nav__icon">{item.icon}</span>
          <span className="bottom-nav__label">{item.label}</span>
        </button>
      ))}
    </nav>
  );
}