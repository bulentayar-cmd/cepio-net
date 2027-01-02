"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { getAllDeviceSpecs, type DeviceSpec } from "@/data/deviceSpecs";

interface ListingPriceSummary {
  count: number;
  minPrice: number | null;
}

function formatPriceTRY(value: number | null): string {
  if (typeof value !== "number" || Number.isNaN(value) || value <= 0) {
    return "Aktif ilan yok";
  }
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
    maximumFractionDigits: 0,
  }).format(value);
}

function CompareInner() {
  const searchParams = useSearchParams();
  const allSpecs = useMemo(() => getAllDeviceSpecs(), []);

  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    const param = searchParams.get("models") || "";
    const parsed = param
      .split(",")
      .map((s) => s.trim())
      .filter((id) => allSpecs.some((item) => item.id === id))
      .slice(0, 3);

    if (parsed.length >= 2) return parsed;
    if (parsed.length === 1) {
      const fallback = allSpecs.find((item) => item.id !== parsed[0]);
      return fallback ? [parsed[0], fallback.id] : parsed;
    }
    return [
      "apple-iphone-16-pro",
      "samsung-galaxy-s25-ultra",
      "xiaomi-14t-pro",
    ].filter((id) => allSpecs.some((item) => item.id === id));
  });

  const [brandFilter, setBrandFilter] = useState<string>("all");
  const [marketStats, setMarketStats] = useState<Record<string, ListingPriceSummary>>({});

  const brands = useMemo(() => {
    return Array.from(new Set(allSpecs.map((item) => item.brand)));
  }, [allSpecs]);

  const visibleSpecs = useMemo(() => {
    if (brandFilter === "all") return allSpecs;
    return allSpecs.filter((item) => item.brand === brandFilter);
  }, [allSpecs, brandFilter]);

  const comparedDevices: DeviceSpec[] = useMemo(() => {
    return selectedIds
      .map((id) => allSpecs.find((item) => item.id === id))
      .filter((item): item is DeviceSpec => Boolean(item));
  }, [selectedIds, allSpecs]);

  useEffect(() => {
    let active = true;

    async function loadMarketStats() {
      const { data, error } = await supabase
        .from("listings")
        .select("brand,model,price,status")
        .eq("status", "approved")
        .limit(300);

      if (!active || error || !Array.isArray(data)) return;

      const nextStats: Record<string, ListingPriceSummary> = {};
      for (const row of data as Array<{
        brand?: string | null;
        model?: string | null;
        price?: number | null;
      }>) {
        const key = `${(row.brand || "").trim().toLowerCase()}|${(row.model || "")
          .trim()
          .toLowerCase()}`;
        if (!key.replace("|", "")) continue;
        const current = nextStats[key] || { count: 0, minPrice: null };
        current.count += 1;
        if (typeof row.price === "number" && row.price > 0) {
          current.minPrice =
            current.minPrice === null ? row.price : Math.min(current.minPrice, row.price);
        }
        nextStats[key] = current;
      }

      setMarketStats(nextStats);
    }

    void loadMarketStats();
    return () => {
      active = false;
    };
  }, []);

  const updateSlot = (slotIndex: number, nextId: string) => {
    setSelectedIds((prev) => {
      const copy = [...prev];
      copy[slotIndex] = nextId;
      return copy.filter(Boolean).slice(0, 3);
    });
  };

  const addSlot = () => {
    if (selectedIds.length >= 3) return;
    const candidate = allSpecs.find((item) => !selectedIds.includes(item.id));
    if (candidate) {
      setSelectedIds((prev) => [...prev, candidate.id]);
    }
  };

  const removeSlot = (slotIndex: number) => {
    if (selectedIds.length <= 2) return;
    setSelectedIds((prev) => prev.filter((_, idx) => idx !== slotIndex));
  };

  const rows: Array<{
    label: string;
    render: (device: DeviceSpec) => React.ReactNode;
  }> = [
    { label: "Kategori", render: (d) => d.category },
    { label: "Çıkış Yılı", render: (d) => d.releaseYear },
    { label: "İşletim Sistemi", render: (d) => d.os },
    { label: "Ekran", render: (d) => d.display },
    { label: "Yenileme Hızı", render: (d) => d.refreshRate },
    { label: "İşlemci", render: (d) => d.chipset },
    { label: "RAM Seçenekleri", render: (d) => d.ramOptions.join(", ") },
    { label: "Depolama", render: (d) => d.storageOptions.join(", ") },
    { label: "Arka Kamera", render: (d) => d.rearCamera },
    { label: "Ön Kamera", render: (d) => d.frontCamera },
    { label: "Batarya", render: (d) => `${d.batteryMah} mAh` },
    { label: "Şarj", render: (d) => d.charging },
    { label: "Ağırlık", render: (d) => `${d.weightGrams} g` },
    { label: "Bağlantı", render: (d) => d.connectivity },
    { label: "Dayanıklılık", render: (d) => d.waterResistance },
    {
      label: "cepio.net Vitrini",
      render: (d) => {
        const key = `${d.brand.toLowerCase()}|${d.model.toLowerCase()}`;
        const stat = marketStats[key];
        if (!stat || stat.count === 0) {
          return <span className="text-slate-500">Şu an onaylı ilan yok</span>;
        }
        return (
          <div className="space-y-1">
            <div className="font-black text-violet-900">
              {stat.count} ilan • En düşük {formatPriceTRY(stat.minPrice)}
            </div>
            <Link
              href={`/?q=${encodeURIComponent(d.model)}`}
              className="inline-block rounded-lg bg-violet-700 px-2.5 py-1 text-[11px] font-extrabold text-white hover:bg-violet-600"
            >
              İlanları Gör
            </Link>
          </div>
        );
      },
    },
  ];

  return (
    <div className="min-h-screen bg-[#F6F7FB] text-slate-900">
      <header className="sticky top-0 z-20 border-b border-violet-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="rounded-xl bg-violet-950 px-3 py-1.5 text-sm font-black text-white"
            >
              cepio.net
            </Link>
            <h1 className="text-sm font-black sm:text-base">Cihaz Karşılaştırma</h1>
          </div>
          <div className="flex items-center gap-2 text-xs font-bold">
            <Link
              href="/toptan"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-800 hover:bg-slate-50"
            >
              Toptan B2B
            </Link>
            <Link
              href="/"
              className="rounded-xl bg-violet-700 px-3.5 py-2 font-extrabold text-white hover:bg-violet-600"
            >
              Vitrini Aç
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-slate-900">
                2 veya 3 Cihazı Yan Yana Kıyasla
              </h2>
              <p className="text-xs text-slate-600">
                Teknik özellikleri karşılaştırın ve cepio.net üzerindeki güncel ilan fiyatlarını görün.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={brandFilter}
                onChange={(e) => setBrandFilter(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800"
              >
                <option value="all">Tüm Markalar</option>
                {brands.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
              {selectedIds.length < 3 && (
                <button
                  type="button"
                  onClick={addSlot}
                  className="rounded-xl border border-violet-300 bg-violet-50 px-3 py-2 text-xs font-extrabold text-violet-900 hover:bg-violet-100"
                >
                  + 3. Cihaz Ekle
                </button>
              )}
            </div>
          </div>

          <div
            className={`grid gap-3 ${
              selectedIds.length === 3 ? "grid-cols-1 md:grid-cols-3" : "grid-cols-1 md:grid-cols-2"
            }`}
          >
            {selectedIds.map((id, idx) => (
              <div
                key={`slot-${idx}`}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3"
              >
                <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>Cihaz {idx + 1}</span>
                  {selectedIds.length > 2 && (
                    <button
                      type="button"
                      onClick={() => removeSlot(idx)}
                      className="text-rose-700 hover:underline"
                    >
                      Kaldır
                    </button>
                  )}
                </div>
                <select
                  value={id}
                  onChange={(e) => updateSlot(idx, e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-900"
                >
                  {visibleSpecs.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.brand} — {item.model}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </section>

        <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-violet-950 text-white">
                <th className="w-44 px-4 py-3 font-extrabold">Özellik</th>
                {comparedDevices.map((device) => (
                  <th key={device.id} className="px-4 py-3 font-black">
                    <div>
                      {device.brand} {device.model}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {device.highlights.slice(0, 2).map((h) => (
                        <span
                          key={h}
                          className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-semibold"
                        >
                          {h}
                        </span>
                      ))}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label} className="border-b border-slate-100 last:border-b-0">
                  <td className="bg-slate-50/80 px-4 py-3 font-extrabold text-slate-700">
                    {row.label}
                  </td>
                  {comparedDevices.map((device) => (
                    <td key={`${row.label}-${device.id}`} className="px-4 py-3 font-medium text-slate-900">
                      {row.render(device)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </main>
    </div>
  );
}

export default function KarsilastirPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F6F7FB] text-sm font-bold text-slate-700">
          Karşılaştırma tablosu yükleniyor...
        </div>
      }
    >
      <CompareInner />
    </Suspense>
  );
}