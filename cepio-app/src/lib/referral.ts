export interface ProfileReferralInfo {
  id: string;
  referral_code: string | null;
  referred_by_code: string | null;
  referral_reward_granted: boolean;
  free_listing_credits: number;
}

export function normalizeReferralCode(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function buildReferralInviteUrl(origin: string, code: string): string {
  const cleanOrigin = origin.replace(/\/+$/, "");
  const cleanCode = normalizeReferralCode(code);
  return `${cleanOrigin}/kayit?ref=${encodeURIComponent(cleanCode)}`;
}
