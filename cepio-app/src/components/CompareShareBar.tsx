"use client";

import React, { useMemo, useState } from "react";
import type { DeviceSpec } from "@/data/deviceSpecs";
import {
  buildCompareSeoMeta,
  buildCompareUrl,
  buildWhatsAppShareUrl,
  buildXShareUrl,
} from "@/lib/compareShare";

interface CompareShareBarProps {
  specs: DeviceSpec[];
}

export default function CompareShareBar({ specs }: CompareShareBarProps) {
  const [copied, setCopied] = useState(false);

  const shareUrl = useMemo(
    () => buildCompareUrl(specs.map((s) => s.id)),
    [specs]
  );
  const meta = useMemo(() => buildCompareSeoMeta(specs), [specs]);

  if (specs.length === 0) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-violet-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-[11px] font-black uppercase tracking-wider text-violet-700">
          Paylaşılabilir Kıyas Linki
        </p>
        <p className="truncate text-xs font-semibold text-slate-700">{shareUrl}</p>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="rounded-xl bg-violet-900 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-violet-800"
        >
          {copied ? "Kopyalandı ✓" : "Linki Kopyala"}
        </button>
        <a
          href={buildWhatsAppShareUrl(meta.shareText, shareUrl)}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-emerald-500"
        >
          WhatsApp
        </a>
        <a
          href={buildXShareUrl(meta.shareText, shareUrl)}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-extrabold text-slate-900 hover:bg-slate-100"
        >
          X&apos;te Paylaş
        </a>
      </div>
    </div>
  );
}
