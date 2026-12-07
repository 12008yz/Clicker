const STORAGE_KEY = "tapforge:withdraw-stub:v1";

function readIds(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}

export function isWithdrawStubbed(winId: string): boolean {
  return readIds().includes(winId);
}

export function markWithdrawStubbed(winId: string): void {
  const ids = readIds();
  if (ids.includes(winId)) return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify([winId, ...ids].slice(0, 200)));
}