"use client";

import React from "react";
import Link from "next/link";
import type { DeviceSpec } from "@/data/deviceSpecs";

interface CompareTrayProps {
  selectedSpecs: DeviceSpec[];
  onRemove: (id: string) => void;
  onClear: () => void;
}

export default function CompareTray({
  selectedSpecs,
  onRemove,
  onClear,
}: CompareTrayProps) {
  if (selectedSpecs.length === 0) {
    return null;
  }

  const queryIds = selectedSpecs.map((s) => s.id).join(",");

  return (
    <div className="fixed bottom-4 left-1/2 z-40 w-[calc(100%-2rem)] max-w-4xl -translate-x-1/2 rounded-2xl border border-violet-300 bg-slate-950/95 p-3 text-white shadow-2xl backdrop-blur">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-violet-600 px-2.5 py-1 text-[11px] font-black uppercase tracking-wider">
            Kıyas Listesi ({selectedSpecs.length}/3)
          </span>
          {selectedSpecs.map((spec) => (
            <span
              key={spec.id}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-2.5 py-1 text-xs font-bold"
            >
              <span>
                {spec.brand} {spec.model}
              </span>
              <button
                type="button"
                onClick={() => onRemove(spec.id)}
                aria-label={`${spec.brand} ${spec.model} kaldır`}
                className="text-slate-300 hover:text-white"
              >
                ×
              </button>
            </span>
          ))}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onClear}
            className="rounded-xl border border-white/20 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-white/10"
          >
            Temizle
          </button>
          <Link
            href={`/karsilastir?models=${encodeURIComponent(queryIds)}`}
            className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-black text-slate-950 hover:bg-amber-300"
          >
            Karşılaştır ({selectedSpecs.length})
          </Link>
        </div>
      </div>
    </div>
  );
}
