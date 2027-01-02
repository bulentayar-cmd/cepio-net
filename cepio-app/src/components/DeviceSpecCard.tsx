"use client";

import React from "react";
import Link from "next/link";
import { getDeviceSpec } from "@/data/deviceSpecs";

interface DeviceSpecCardProps {
  brand?: string | null;
  model?: string | null;
  compact?: boolean;
}

export default function DeviceSpecCard({
  brand,
  model,
  compact = false,
}: DeviceSpecCardProps) {
  const spec = getDeviceSpec(brand, model);
  if (!spec) return null;

  return (
    <div className="rounded-2xl border border-violet-200 bg-violet-50/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-black uppercase tracking-wider text-violet-700">
            Otomatik Teknik Özellikler
          </p>
          <h4 className="text-sm font-black text-slate-900">
            {spec.brand} {spec.model} ({spec.releaseYear})
          </h4>
        </div>
        <Link
          href={`/karsilastir?models=${encodeURIComponent(spec.id)}`}
          className="rounded-lg border border-violet-300 bg-white px-2.5 py-1 text-xs font-extrabold text-violet-900 hover:bg-violet-100"
        >
          Kıyasla
        </Link>
      </div>

      <dl
        className={`mt-3 grid gap-2 text-xs ${
          compact ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-2"
        }`}
      >
        <div className="rounded-xl bg-white p-2.5">
          <dt className="font-semibold text-slate-500">Ekran</dt>
          <dd className="mt-0.5 font-bold text-slate-900">
            {spec.display} • {spec.refreshRate}
          </dd>
        </div>
        <div className="rounded-xl bg-white p-2.5">
          <dt className="font-semibold text-slate-500">İşlemci</dt>
          <dd className="mt-0.5 font-bold text-slate-900">{spec.chipset}</dd>
        </div>
        <div className="rounded-xl bg-white p-2.5">
          <dt className="font-semibold text-slate-500">Kamera</dt>
          <dd className="mt-0.5 font-bold text-slate-900">{spec.rearCamera}</dd>
        </div>
        <div className="rounded-xl bg-white p-2.5">
          <dt className="font-semibold text-slate-500">Batarya &amp; Şarj</dt>
          <dd className="mt-0.5 font-bold text-slate-900">
            {spec.batteryMah} mAh • {spec.charging}
          </dd>
        </div>
      </dl>

      {!compact && spec.highlights.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {spec.highlights.map((tag) => (
            <span
              key={tag}
              className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-violet-900 ring-1 ring-violet-200"
            >
              {tag}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
