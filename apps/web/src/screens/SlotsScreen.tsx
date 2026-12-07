import "./SlotsScreen.css";

export function SlotsScreen() {
  return (
    <div className="slots-screen">
      <header className="slots-screen__head">
        <p className="slots-screen__eyebrow">Зал игр</p>
        <h1 className="slots-screen__title">Слоты</h1>
      </header>
      <div className="slots-screen__hero game-panel" aria-hidden>
        <span className="slots-screen__icon">🎰</span>
      </div>
      <p className="slots-screen__lead muted">
        Классические слоты и джекпоты — готовим столы. Пока пополняй золото через ★ в шапке и
        заходи в лавку за колесом и кейсами.
      </p>
      <span className="slots-screen__badge">Скоро</span>
    </div>
  );
}