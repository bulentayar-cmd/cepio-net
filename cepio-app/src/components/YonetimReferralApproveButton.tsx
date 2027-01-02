"use client";

import React, { useState } from "react";

interface Props {
  listingId: string;
  currentStatus: string;
  onApproved?: (rewardGranted: boolean) => void;
}

export function YonetimReferralApproveButton({
  listingId,
  currentStatus,
  onApproved,
}: Props) {
  const [loading, setLoading] = useState(false);
  const [statusText, setStatusText] = useState(currentStatus);
  const [note, setNote] = useState<string | null>(null);

  async function handleApprove() {
    setLoading(true);
    setNote(null);

    try {
      const res = await fetch(`/api/yonetim/listings/${encodeURIComponent(listingId)}/approve`, {
        method: "POST",
      });
      const json = await res.json();

      if (!res.ok || !json.ok) {
        setNote(json.error || "Onay işlemi başarısız.");
        return;
      }

      setStatusText("approved");
      const granted = Boolean(json.reward_granted);
      setNote(
        granted
          ? "Onaylandı + davet eden ve davet edilene +1 kredi tanımlandı."
          : "Onaylandı (ek referans kredisi gerekmedi)."
      );
      onApproved?.(granted);
    } catch {
      setNote("Ağ hatası oluştu.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        disabled={loading || statusText === "approved"}
        onClick={handleApprove}
        className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
      >
        {statusText === "approved" ? "Onaylandı" : loading ? "Onaylanıyor..." : "Onayla & Kredi Kontrolü"}
      </button>
      {note && <span className="text-xs text-neutral-600">{note}</span>}
    </div>
  );
}
