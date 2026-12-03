import { useEffect, useState } from "react";

/** Тик раз в секунду, пока есть активные бусты (таймеры на HUD / в магазине). */
export function useBoostClock(activeCount: number): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (activeCount <= 0) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [activeCount]);

  return now;
}