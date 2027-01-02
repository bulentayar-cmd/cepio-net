"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

interface Props {
  open: boolean;
  userId: string;
  userEmail: string;
  onClose: () => void;
  onSaved: () => void;
}

const ALL_CATEGORIES = [
  { key: "lot", label: "Telefon Lot" },
  { key: "accessory", label: "Aksesuar Koli" },
  { key: "wearable", label: "Giyilebilir Teknoloji" },
  { key: "repair", label: "Servis Parça" },
];

const COMMON_BRANDS = ["Apple", "Samsung", "Xiaomi", "Oppo", "Huawei", "Realme"];

export default function SupplierPrefsModal({
  open,
  userId,
  userEmail,
  onClose,
  onSaved,
}: Props) {
  const [companyName, setCompanyName] = useState("");
  const [city, setCity] = useState("İstanbul");
  const [categories, setCategories] = useState<string[]>(["lot"]);
  const [brands, setBrands] = useState<string[]>(["Apple", "Samsung"]);
  const [customBrand, setCustomBrand] = useState("");
  const [notifyUrgent, setNotifyUrgent] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    (async () => {
      const { data } = await supabase
        .from("supplier_preferences")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle();
      if (!active || !data) return;
      setCompanyName(data.company_name || userEmail.split("@")[0]);
      setCity(data.city || "İstanbul");
      setCategories(Array.isArray(data.categories) ? data.categories : ["lot"]);
      setBrands(Array.isArray(data.brands) ? data.brands : []);
      setNotifyUrgent(Boolean(data.notify_urgent));
    })();
    return () => {
      active = false;
    };
  }, [open, userId, userEmail]);

  if (!open) return null;

  const toggleArr = (val: string, list: string[], setter: (v: string[]) => void) => {
    setter(list.includes(val) ? list.filter((x) => x !== val) : [...list, val]);
  };

  const addCustomBrand = () => {
    const b = customBrand.trim();
    if (!b) return;
    if (!brands.some((x) => x.toLowerCase() === b.toLowerCase())) {
      setBrands((prev) => [...prev, b]);
    }
    setCustomBrand("");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const { error: err } = await supabase.from("supplier_preferences").upsert({
        user_id: userId,
        company_name: companyName.trim() || userEmail.split("@")[0],
        city: city.trim() || "İstanbul",
        categories,
        brands,
        notify_urgent: notifyUrgent,
        updated_at: new Date().toISOString(),
      });
      if (err) {
        setError(err.message || "Tercihler kaydedilemedi.");
        return;
      }
      onSaved();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <form
        onSubmit={handleSave}
        className="w-full max-w-lg rounded-2xl border border-violet-500/40 bg-[#130d29] p-6 text-white shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-amber-300">
              Acil Talep Eşleşme Tercihleri
            </h2>
            <p className="text-xs text-slate-400">
              Yalnızca işaretlediğin ürün ve markalar için acil talep düşer.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/20 px-2.5 py-1 text-xs"
          >
            Kapat
          </button>
        </div>

        {error && (
          <div className="mb-3 rounded-lg border border-rose-500/40 bg-rose-950/60 px-3 py-2 text-xs text-rose-200">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input
            type="text"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder="Mağaza / Toptancı Adı"
            className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Şehir"
            className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
          />
        </div>

        <div className="mt-4">
          <p className="mb-2 text-xs font-semibold text-violet-200">
            Sattığınız / Sağlayabildiğiniz Kategoriler
          </p>
          <div className="flex flex-wrap gap-2">
            {ALL_CATEGORIES.map((c) => {
              const active = categories.includes(c.key);
              return (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => toggleArr(c.key, categories, setCategories)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    active
                      ? "bg-violet-600 text-white"
                      : "border border-white/15 bg-[#0b071c] text-slate-300"
                  }`}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4">
          <p className="mb-2 text-xs font-semibold text-violet-200">
            Marka Eşleşmesi
          </p>
          <div className="flex flex-wrap gap-2">
            {COMMON_BRANDS.map((b) => {
              const active = brands.includes(b);
              return (
                <button
                  key={b}
                  type="button"
                  onClick={() => toggleArr(b, brands, setBrands)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    active
                      ? "bg-amber-400 text-slate-950"
                      : "border border-white/15 bg-[#0b071c] text-slate-300"
                  }`}
                >
                  {b}
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex gap-2">
            <input
              type="text"
              value={customBrand}
              onChange={(e) => setCustomBrand(e.target.value)}
              placeholder="Ek marka (örn. Nothing, JBL)"
              className="flex-1 rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={addCustomBrand}
              className="rounded-lg border border-violet-400/50 px-3 py-1.5 text-xs font-semibold"
            >
              Ekle
            </button>
          </div>
        </div>

        <label className="mt-4 flex items-center gap-2 text-xs text-slate-200">
          <input
            type="checkbox"
            checked={notifyUrgent}
            onChange={(e) => setNotifyUrgent(e.target.checked)}
          />
          Eşleşen 2 saatlik acil taleplerde bana bildirim/kutu düşsün
        </label>
        <p className="mt-2 text-xs font-semibold text-slate-600">Bildirim Hedefi: Onaylı hesap e-postası ve uygulama içi Acil Havuz ekranı.</p>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-amber-400 px-5 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
          >
            {saving ? "Kaydediliyor..." : "Tercihleri Kaydet"}
          </button>
        </div>
      </form>
    </div>
  );
}