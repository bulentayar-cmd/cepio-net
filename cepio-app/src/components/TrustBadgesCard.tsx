"use client";

import React from "react";

export const TRUST_BADGE_OPTIONS = [
  { key: "invoice", label: "Fatura Mevcut" },
  { key: "unopened", label: "Değişensiz" },
  { key: "trade", label: "Takasa Açık" },
  { key: "full_box", label: "Kutu/Aksesuar Tam" },
] as const;

export type TrustBadgeKey = (typeof TRUST_BADGE_OPTIONS)[number]["key"];

const BADGE_TAG_PREFIX = "[CEPIO_BADGES:";

export function encodeDescriptionWithBadges(
  description: string,
  badges: TrustBadgeKey[]
): string {
  const cleanDesc = stripBadgeTag(description).trim();
  if (badges.length === 0) return cleanDesc;
  const tag = `${BADGE_TAG_PREFIX}${badges.join(",")}]`;
  return cleanDesc ? `${tag}\n${cleanDesc}` : tag;
}

export function decodeDescriptionWithBadges(raw?: string | null): {
  badges: TrustBadgeKey[];
  description: string;
} {
  const text = raw || "";
  const match = text.match(/^\[CEPIO_BADGES:([^\]]+)\]\s*\r?\n?/);
  if (!match) {
    return { badges: [], description: text.trim() };
  }
  const validKeys = new Set<string>(TRUST_BADGE_OPTIONS.map((b) => b.key));
  const badges = match[1]
    .split(",")
    .map((s) => s.trim())
    .filter((k): k is TrustBadgeKey => validKeys.has(k));

  return {
    badges,
    description: text.slice(match[0].length).trim(),
  };
}

export function stripBadgeTag(raw?: string | null): string {
  return decodeDescriptionWithBadges(raw).description;
}

interface TrustBadgesCardProps {
  badges: TrustBadgeKey[];
  showChecklist?: boolean;
  compact?: boolean;
}

export default function TrustBadgesCard({
  badges,
  showChecklist = false,
  compact = false,
}: TrustBadgesCardProps) {
  const activeLabels = TRUST_BADGE_OPTIONS.filter((b) => badges.includes(b.key));

  if (activeLabels.length === 0 && !showChecklist) {
    return null;
  }

  return (
    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5">
      {activeLabels.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {activeLabels.map((b) => (
            <span
              key={b.key}
              className="inline-flex items-center rounded-full bg-emerald-700 px-2.5 py-0.5 text-[11px] font-extrabold text-white"
            >
              ✓ {b.label}
            </span>
          ))}
        </div>
      )}

      {showChecklist && !compact && (
        <div className={activeLabels.length > 0 ? "mt-3" : ""}>
          <p className="text-[11px] font-black uppercase tracking-wider text-emerald-900">
            Alıcı Kontrol Listesi
          </p>
          <ul className="mt-1.5 grid grid-cols-1 gap-1.5 text-xs font-medium text-slate-800 sm:grid-cols-2">
            <li className="rounded-xl bg-white px-2.5 py-1.5">
              • e-Devlet IMEI &amp; kayıt kontrolü yapın
            </li>
            <li className="rounded-xl bg-white px-2.5 py-1.5">
              • Ekran, True Tone/Face ID ve sensörleri test edin
            </li>
            <li className="rounded-xl bg-white px-2.5 py-1.5">
              • Pil sağlığı ve şarj soketi tepkisini kontrol edin
            </li>
            <li className="rounded-xl bg-white px-2.5 py-1.5">
              • Fatura/seri no eşleşmesini teslimde teyit edin
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}
