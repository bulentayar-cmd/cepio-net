"use client";

import React, { useMemo, useState } from "react";
import { buildReferralInviteUrl, type ProfileReferralInfo } from "@/lib/referral";

interface Props {
  profile: ProfileReferralInfo;
}

export function ReferralCreditCard({ profile }: Props) {
  const [copied, setCopied] = useState(false);

  const code = profile.referral_code ?? "";
  const inviteUrl = useMemo(() => {
    if (!code) return "";
    if (typeof window === "undefined") return `/kayit?ref=${code}`;
    return buildReferralInviteUrl(window.location.origin, code);
  }, [code]);

  async function handleCopy() {
    if (!inviteUrl || typeof navigator === "undefined") return;
    await navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <section className="rounded-xl border p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Davet Kodu &amp; Ücretsiz İlan Kredisi</h2>
          <p className="text-xs text-neutral-600">
            Davet ettiğiniz kişinin ilk ilanı onaylandığında ikinize de +1 ücretsiz ilan hakkı eklenir.
          </p>
        </div>
        <div className="rounded-lg bg-neutral-100 px-3 py-2 text-right">
          <div className="text-[11px] uppercase text-neutral-500">Kalan Kredi</div>
          <div className="text-lg font-bold">{profile.free_listing_credits}</div>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          readOnly
          value={inviteUrl}
          className="flex-1 rounded-lg border bg-neutral-50 px-3 py-2 text-xs"
        />
        <button
          type="button"
          onClick={handleCopy}
          className="rounded-lg bg-black px-4 py-2 text-xs font-medium text-white"
        >
          {copied ? "Kopyalandı" : "Davet Linkini Kopyala"}
        </button>
      </div>

      {code && (
        <p className="mt-2 text-xs text-neutral-500">
          Kodunuz: <span className="font-mono font-semibold text-neutral-800">{code}</span>
        </p>
      )}
    </section>
  );
}
