"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { MODEL_CATALOG } from "@/lib/catalog";
import { getAllDeviceSpecs } from "@/data/deviceSpecs";

export interface B2bStockAlert {
  id: string;
  brand: string;
  model: string;
  targetPrice: number;
  minQty: number;
  channel: "email" | "whatsapp" | "panel";
  createdAt: string;
  active: boolean;
}

interface MarketSnapshotItem {
  brand?: string | null;
  model?: string | null;
  price?: number | null;
}

interface B2bStockAlertCardProps {
  listings?: MarketSnapshotItem[];
  defaultBrand?: string;
  defaultModel?: string;
}

const STORAGE_KEY = "cepio_b2b_alerts_v1";

function formatTRY(value: number): string {
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
    maximumFractionDigits: 0,
  }).format(value);
}

export default function B2bStockAlertCard({
  listings = [],
  defaultBrand = "Apple",
  defaultModel,
}: B2bStockAlertCardProps) {
  const allSpecs = useMemo(() => getAllDeviceSpecs(), []);
  const brands = useMemo(() => {
    const fromCatalog = Object.keys(MODEL_CATALOG || {});
    const fromSpecs = allSpecs.map((s) => s.brand);
    return Array.from(new Set([...fromCatalog, ...fromSpecs]));
  }, [allSpecs]);

  const [alerts, setAlerts] = useState<B2bStockAlert[]>([]);
  const [brand, setBrand] = useState<string>(defaultBrand);
  const [model, setModel] = useState<string>(
    defaultModel || MODEL_CATALOG?.[defaultBrand]?.[0] || "iPhone 15 Pro"
  );
  const [targetPrice, setTargetPrice] = useState<string>("45000");
  const [minQty, setMinQty] = useState<string>("5");
  const [channel, setChannel] = useState<B2bStockAlert["channel"]>("panel");
  const [feedback, setFeedback] = useState<string | null>(null);

  const modelOptions = useMemo(() => {
    return MODEL_CATALOG?.[brand] || ["Diğer Model"];
  }, [brand]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        setAlerts(parsed as B2bStockAlert[]);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const saveAlerts = useCallback((next: B2bStockAlert[]) => {
    setAlerts(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleAddAlert = (e: React.FormEvent) => {
    e.preventDefault();
    const numericPrice = Number(targetPrice.replace(/[^\d]/g, ""));
    const numericQty = Math.max(1, Number(minQty.replace(/[^\d]/g, "")) || 1);

    if (!numericPrice || numericPrice <= 0) {
      setFeedback("Geçerli bir hedef birim fiyat girin.");
      return;
    }

    const item: B2bStockAlert = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      brand,
      model,
      targetPrice: numericPrice,
      minQty: numericQty,
      channel,
      createdAt: new Date().toISOString(),
      active: true,
    };

    saveAlerts([item, ...alerts].slice(0, 20));
    setFeedback(`${brand} ${model} için ${formatTRY(numericPrice)} hedef alarmı kuruldu.`);
  };

  const toggleAlert = (id: string) => {
    saveAlerts(
      alerts.map((a) => (a.id === id ? { ...a, active: !a.active } : a))
    );
  };

  const removeAlert = (id: string) => {
    saveAlerts(alerts.filter((a) => a.id !== id));
  };

  const getMatchInfo = (alert: B2bStockAlert) => {
    const matches = listings.filter((row) => {
      const bMatch = (row.brand || "").toLowerCase() === alert.brand.toLowerCase();
      const mMatch = (row.model || "").toLowerCase() === alert.model.toLowerCase();
      return bMatch && mMatch;
    });
    const underTarget = matches.filter(
      (row) => typeof row.price === "number" && row.price > 0 && row.price <= alert.targetPrice
    );
    return {
      totalMatches: matches.length,
      underTargetCount: underTarget.length,
    };
  };

  return (
    <section className="rounded-2xl border border-violet-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-black uppercase tracking-wider text-violet-700">
            B2B Stok &amp; Fiyat Alarmı
          </p>
          <h2 className="text-base font-black text-slate-900">
            Hedef Fiyat Gelince Haber Ver
          </h2>
        </div>
        <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-extrabold text-violet-900 ring-1 ring-violet-200">
          {alerts.filter((a) => a.active).length} Aktif Alarm
        </span>
      </div>

      <form onSubmit={handleAddAlert} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <label className="mb-1 block text-[11px] font-bold text-slate-700">Marka</label>
          <select
            value={brand}
            onChange={(e) => {
              const nextBrand = e.target.value;
              setBrand(nextBrand);
              setModel(MODEL_CATALOG?.[nextBrand]?.[0] || "Diğer Model");
            }}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-900"
          >
            {brands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-bold text-slate-700">Model</label>
          <select
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-900"
          >
            {modelOptions.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-bold text-slate-700">Hedef Fiyat (TL)</label>
          <input
            type="number"
            required
            value={targetPrice}
            onChange={(e) => setTargetPrice(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-900"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-bold text-slate-700">Min. Adet / Bildirim</label>
          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="number"
              min={1}
              value={minQty}
              onChange={(e) => setMinQty(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-bold text-slate-900"
            />
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value as B2bStockAlert["channel"])}
              className="w-full rounded-xl border border-slate-300 bg-white px-2 py-2 text-xs font-bold text-slate-900"
            >
              <option value="panel">Panel</option>
              <option value="whatsapp">WP</option>
              <option value="email">E-posta</option>
            </select>
          </div>
        </div>

        <div className="flex items-end">
          <button
            type="submit"
            className="w-full rounded-xl bg-violet-700 px-3 py-2 text-xs font-black text-white hover:bg-violet-600"
          >
            + Alarm Kur
          </button>
        </div>
      </form>

      {feedback && (
        <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900">
          {feedback}
        </p>
      )}

      {alerts.length > 0 && (
        <div className="mt-4 space-y-2">
          {alerts.map((alert) => {
            const match = getMatchInfo(alert);
            return (
              <div
                key={alert.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-black text-slate-900">
                      {alert.brand} {alert.model}
                    </span>
                    <span className="rounded-md bg-violet-100 px-2 py-0.5 font-extrabold text-violet-900">
                      Max {formatTRY(alert.targetPrice)}
                    </span>
                    <span className="text-slate-600">Min. {alert.minQty} adet</span>
                    {match.underTargetCount > 0 && (
                      <Link
                        href={`/?q=${encodeURIComponent(alert.model)}`}
                        className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-extrabold text-white"
                      >
                        {match.underTargetCount} Uygun İlan Var
                      </Link>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Kanal: {alert.channel.toUpperCase()} • Vitrinde toplam {match.totalMatches} kayıt
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleAlert(alert.id)}
                    className={
                      alert.active
                        ? "rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 font-bold text-emerald-800"
                        : "rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-bold text-slate-600"
                    }
                  >
                    {alert.active ? "Aktif" : "Pasif"}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeAlert(alert.id)}
                    className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 font-bold text-rose-700 hover:bg-rose-100"
                  >
                    Sil
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}