const SESSION_KEY_PREFIX = "tapforge-cases-await-shown:";

export function shouldShowCasesAwaitPrompt(userId: string): boolean {
  try {
    return sessionStorage.getItem(`${SESSION_KEY_PREFIX}${userId}`) !== "1";
  } catch {
    return true;
  }
}

export function markCasesAwaitPromptShown(userId: string): void {
  try {
    sessionStorage.setItem(`${SESSION_KEY_PREFIX}${userId}`, "1");
  } catch {
    /* ignore */
  }
}

export type CasesAwaitAvailability = {
  daily: boolean;
  weekly: boolean;
};

export function pickCasesAwaitAvailability(
  welcomeCaseAvailable: boolean,
  chest: { canClaim: boolean; claimed: boolean },
): CasesAwaitAvailability | null {
  const daily = welcomeCaseAvailable;
  const weekly = chest.canClaim && !chest.claimed;
  if (!daily && !weekly) return null;
  return { daily, weekly };
}