"use client";

import React, { useState } from "react";
import { supabase } from "@/lib/supabase";
import { isAdminUser } from "@/lib/adminGuard";

interface Props {
  open: boolean;
  onClose: () => void;
  onImported: (count: number) => void;
}

const SAMPLE_LINES = [
  "Apple | iPhone 15/16 Karma Silikon Kılıf | Koli | 100 | 4500 | 12 | 1",
  "Samsung | 25W Hızlı Şarj Adaptör Kutu | Koli | 50 | 8250 | 8 | 1",
  "Apple | iPhone 15 Pro 256GB | Adet | 1 | 54000 | 3 | 0",
];

export default function MasterBulkImportModal({ open, onClose, onImported }: Props) {
  const [storeName, setStoreName] = useState("");
  const [storeType, setStoreType] = useState<"hybrid" | "accessory" | "wholesale" | "retail">("hybrid");
  const [city, setCity] = useState("İstanbul");
  const [district, setDistrict] = useState("Kadıköy");
  const [phone, setPhone] = useState("");
  const [rawLines, setRawLines] = useState(SAMPLE_LINES.join("\n"));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const { data: authData } = await supabase.auth.getUser();
    const user = authData.user ?? null;
    if (!isAdminUser(user)) {
      setError("Bu işlem yalnızca yetkili yönetici hesabıyla yapılabilir.");
      return;
    }

    if (!storeName.trim()) {
      setError("Mağaza / toptancı adı zorunlu.");
      return;
    }

    const lines = rawLines
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      setError("En az bir satır girin.");
      return;
    }

    setBusy(true);
    try {
      const uid = user!.id;

      const { data: merchant, error: mErr } = await supabase
        .from("merchant_masters")
        .insert({
          owner_user_id: uid,
          store_name: storeName.trim(),
          store_type: storeType,
          city: city.trim() || "İstanbul",
          district: district.trim() || "Kadıköy",
          phone: phone.trim() || null,
          is_verified: true,
        })
        .select("id")
        .single();

      if (mErr || !merchant) {
        setError(mErr?.message || "Master mağaza kaydı açılamadı.");
        return;
      }

      let insertedCount = 0;

      for (const line of lines) {
        const parts = line.split(/[|\t;]/).map((p) => p.trim());
        const brand = parts[0] || "Genel";
        const model = parts[1] || "Karma Paket";
        const unitLabel = parts[2] || "Koli";
        const unitsPerPack = Math.max(1, Number(parts[3]) || 1);
        const price = Math.max(0, Number(parts[4]) || 0);
        const stock = Math.max(1, Number(parts[5]) || 1);
        const isWholesale =
          parts[6] === "1" ||
          storeType === "wholesale" ||
          unitLabel.toLowerCase().includes("koli");

        const { data: masterItem } = await supabase
          .from("master_catalog_items")
          .insert({
            merchant_id: merchant.id,
            kind: unitLabel.toLowerCase().includes("koli") ? "accessory_box" : "device",
            brand,
            model_or_spec: model,
            unit_label: unitLabel,
            units_per_pack: unitsPerPack,
            default_price: price,
            stock_packs: stock,
            is_active: true,
          })
          .select("id")
          .single();

        const { error: lErr } = await supabase.from("listings").insert({
          title: `${brand} ${model}`,
          brand,
          model,
          category: isWholesale ? "lot" : "accessory",
          price,
          city: city.trim() || "İstanbul",
          district: district.trim() || "Kadıköy",
          phone: phone.trim() || null,
          description: `${storeName.trim()} Master Kayıt • ${unitLabel} (${unitsPerPack} adet/paket)`,
          is_wholesale: isWholesale,
          min_order_qty: 1,
          stock_qty: stock,
          pack_unit: unitLabel,
          units_per_pack: unitsPerPack,
          merchant_id: merchant.id,
          master_item_id: masterItem?.id ?? null,
          user_id: uid,
        });

        if (!lErr) insertedCount += 1;
      }

      onImported(insertedCount);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <form
        onSubmit={handleImport}
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto space-y-3 rounded-2xl border border-amber-400/40 bg-[#130d29] p-6 text-white"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-amber-300">
            Yönetici Master Kayıt &amp; Toplu İlan Aktarımı
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-white/20 px-2.5 py-1 text-xs"
          >
            Kapat
          </button>
        </div>

        {error && (
          <div className="rounded-lg bg-rose-950/60 px-3 py-2 text-xs text-rose-200">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input
            type="text"
            required
            value={storeName}
            onChange={(e) => setStoreName(e.target.value)}
            placeholder="Mağaza / Toptancı Adı"
            className="rounded-xl border border-violet-500/35 bg-[#0b071c] px-3 py-2 text-sm"
          />
          <select
            value={storeType}
            onChange={(e) =>
              setStoreType(
                e.target.value as "hybrid" | "accessory" | "wholesale" | "retail"
              )
            }
            className="rounded-xl border border-violet-500/35 bg-[#0b071c] px-3 py-2 text-sm"
          >
            <option value="hybrid">Karma (Perakende + Toptan)</option>
            <option value="accessory">Aksesuar Koli / Toptan</option>
            <option value="wholesale">Cihaz Lot / Toptan</option>
            <option value="retail">Perakende Mağaza</option>
          </select>
          <input
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="İl"
            className="rounded-xl border border-violet-500/35 bg-[#0b071c] px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            placeholder="İlçe"
            className="rounded-xl border border-violet-500/35 bg-[#0b071c] px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Telefon / WhatsApp"
            className="rounded-xl border border-violet-500/35 bg-[#0b071c] px-3 py-2 text-sm sm:col-span-2"
          />
        </div>

        <p className="text-[11px] text-slate-400">
          Her satır:{" "}
          <code className="text-amber-200">
            Marka | Model/Koli | Birim | Paketİçi | Fiyat | Stok | Toptan(1/0)
          </code>
        </p>
        <textarea
          rows={8}
          value={rawLines}
          onChange={(e) => setRawLines(e.target.value)}
          className="w-full rounded-xl border border-violet-500/35 bg-[#0b071c] p-3 font-mono text-xs text-slate-100"
        />

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-xl bg-amber-400 py-2.5 text-sm font-extrabold text-slate-950"
        >
          {busy ? "Aktarılıyor..." : "Master Kart Aç ve İlanları Bas"}
        </button>
      </form>
    </div>
  );
}