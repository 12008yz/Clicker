import {
  CLAN_CHAT_START_PREFIX,
  REFERRAL_START_PREFIX,
} from "@tapforge/shared";

export function parseReferrerId(startParam: string | null | undefined): string | null {
  if (!startParam?.startsWith(REFERRAL_START_PREFIX)) return null;
  const id = startParam.slice(REFERRAL_START_PREFIX.length);
  return id.length >= 8 ? id : null;
}

export function isReferralStartParam(
  startParam: string | null | undefined,
): boolean {
  return parseReferrerId(startParam) !== null;
}

export function parseClanChatKey(startParam: string | null | undefined): string | null {
  if (!startParam?.startsWith(CLAN_CHAT_START_PREFIX)) return null;
  const key = startParam.slice(CLAN_CHAT_START_PREFIX.length);
  return key.length >= 2 ? startParam : null;
}