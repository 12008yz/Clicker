import type { ReactNode } from "react";

type Props = {
  visible: boolean;
  children: ReactNode;
  className?: string;
};

/** Держим вкладку в DOM, чтобы при переключении не сбрасывать состояние и не дёргать API. */
export function TabPane({ visible, children, className = "" }: Props) {
  return (
    <div
      className={`app-tab-pane${visible ? "" : " app-tab-pane--hidden"}${className ? ` ${className}` : ""}`}
      hidden={!visible}
      aria-hidden={!visible}
    >
      {children}
    </div>
  );
}