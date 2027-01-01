"use client";

import React, { useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { isAdminUser } from "@/lib/adminGuard";

interface Props {
  open: boolean;
  onClose: () => void;
  onImported: (count: number, errors: string[]) => void;
}

interface ParsedRow {
  lineNo: number;
  brand: string;
  model: string;
  unitLabel: string;
  unitsPerPack: number;
  price: number;
  stock: number;
  isWholesale: boolean;
  error: string | null;
}

const SAMPLE_LINES = [
  "Apple | iPhone 15/16 Karma Silikon Kılıf | Koli | 100 | 4500 | 12 | 1",
  "Samsung | 25W Hızlı Şarj Adaptör Kutu | Koli | 50 | 8250 | 8 | 1",
  "Apple | iPhone 15 Pro 256GB | Adet | 1 | 54000 | 3 | 0",
];

function parseLines(raw: string, storeType: string): ParsedRow[] {
  return raw
    .split("\n")
    .map((l, idx) => ({ text: l.trim(), lineNo: idx + 1 }))
    .filter((item) => item.text.length > 0)
    .map(({ text, lineNo }) => {
      const parts = text.split(/[|\t;]/).map((p) => p.trim());
      const brand = parts[0] || "";
      const model = parts[1] || "";
      const unitLabel = parts[2] || "Koli";
      const unitsPerPack = Number(parts[3] ?? 1);
      const price = Number(parts[4]);
      const stock = Number(parts[5] ?? 1);
      const isWholesale =
        parts[6] === "1" ||
        storeType === "wholesale" ||
        unitLabel.toLowerCase().includes("koli");

      let error: string | null = null;
      if (!brand || !model) error = "Marka veya model eksik.";
      else if (!Number.isFinite(price) || price <= 0) error = "Geçersiz fiyat.";
      else if (!Number.isFinite(unitsPerPack) || unitsPerPack < 1) error = "Geçersiz paket içi adet.";
      else if (!Number.isFinite(stock) || stock < 0) error = "Geçersiz stok.";

      return {
        lineNo,
        brand,
        model,
        unitLabel,
        unitsPerPack: Number.isFinite(unitsPerPack) && unitsPerPack >= 1 ? Math.floor(unitsPerPack) : 1,
        price: Number.isFinite(price) ? price : 0,
        stock: Number.isFinite(stock) ? Math.floor(stock) : 0,
        isWholesale,
        error,
      };
    });
}

export default function MasterBulkImportModal({ open, onClose, onImported }: Props) {
  const [storeName, setStoreName] = useState("");
  const [storeType, setStoreType] = useState<"hybrid" | "accessory" | "wholesale" | "retail">("hybrid");
  const [city, setCity] = useState("İstanbul");
  const [district, setDistrict] = useState("Kadıköy");
  const [phone, setPhone] = useState("");
  const [rawLines, setRawLines] = useState(SAMPLE_LINES.join("\n"));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsedRows = useMemo(() => parseLines(rawLines, storeType), [rawLines, storeType]);
  const validRows = useMemo(() => parsedRows.filter((r) => !r.error), [parsedRows]);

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

    if (validRows.length === 0) {
      setError("Aktarılabilir geçerli satır bulunamadı. Satır hatalarını düzeltin.");
      return;
    }

    setBusy(true);
    const rowErrors: string[] = [];
    let insertedCount = 0;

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

      for (const r of parsedRows) {
        if (r.error) {
          rowErrors.push(`Satır ${r.lineNo}: ${r.error}`);
          continue;
        }

        const { data: masterItem, error: cErr } = await supabase
          .from("master_catalog_items")
          .insert({
            merchant_id: merchant.id,
            kind: r.unitLabel.toLowerCase().includes("koli") ? "accessory_box" : "device",
            brand: r.brand,
            model_or_spec: r.model,
            unit_label: r.unitLabel,
            units_per_pack: r.unitsPerPack,
            default_price: r.price,
            stock_packs: r.stock,
            is_active: true,
          })
          .select("id")
          .single();

        if (cErr) {
          rowErrors.push(`Satır ${r.lineNo} (katalog): ${cErr.message}`);
          continue;
        }

        const { error: lErr } = await supabase.from("listings").insert({
          title: `${r.brand} ${r.model}`,
          brand: r.brand,
          model: r.model,
          category: r.isWholesale ? "lot" : "accessory",
          price: r.price,
          city: city.trim() || "İstanbul",
          district: district.trim() || "Kadıköy",
          phone: phone.trim() || null,
          description: `${storeName.trim()} Master Kayıt • ${r.unitLabel} (${r.unitsPerPack} adet/paket)`,
          is_wholesale: r.isWholesale,
          min_order_qty: 1,
          stock_qty: Math.max(1, r.stock),
          pack_unit: r.unitLabel,
          units_per_pack: r.unitsPerPack,
          merchant_id: merchant.id,
          master_item_id: masterItem?.id ?? null,
          status: "approved",
          user_id: uid,
        });

        if (lErr) {
          rowErrors.push(`Satır ${r.lineNo} (ilan): ${lErr.message}`);
        } else {
          insertedCount += 1;
        }
      }

      onImported(insertedCount, rowErrors);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4">
      <form
        onSubmit={handleImport}
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto space-y-3 rounded-2xl border border-slate-300 bg-white p-6 text-slate-900 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-amber-800">
            Yönetici Master Kayıt &amp; Toplu İlan Aktarımı
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-slate-400 px-2.5 py-1 text-xs font-bold text-slate-900"
          >
            Kapat
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800">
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
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900"
          />
          <select
            value={storeType}
            onChange={(e) =>
              setStoreType(e.target.value as "hybrid" | "accessory" | "wholesale" | "retail")
            }
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900"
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
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900"
          />
          <input
            type="text"
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            placeholder="İlçe"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900"
          />
          <input
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Telefon / WhatsApp"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 sm:col-span-2"
          />
        </div>

        <p className="text-[11px] font-semibold text-slate-600">
          Her satır:{" "}
          <code className="text-violet-800">
            Marka | Model/Koli | Birim | Paketİçi | Fiyat | Stok | Toptan(1/0)
          </code>
        </p>
        <textarea
          rows={7}
          value={rawLines}
          onChange={(e) => setRawLines(e.target.value)}
          className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 font-mono text-xs text-slate-900"
        />

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
          <p className="font-bold text-slate-900">
            Önizleme: {validRows.length} geçerli / {parsedRows.length} toplam satır
          </p>
          {parsedRows.some((r) => r.error) && (
            <ul className="mt-1.5 list-disc pl-4 text-rose-700">
              {parsedRows
                .filter((r) => r.error)
                .map((r) => (
                  <li key={r.lineNo}>
                    Satır {r.lineNo}: {r.error}
                  </li>
                ))}
            </ul>
          )}
        </div>

        <button
          type="submit"
          disabled={busy || validRows.length === 0}
          className="w-full rounded-xl bg-amber-400 py-2.5 text-sm font-extrabold text-slate-950 disabled:opacity-50"
        >
          {busy ? "Aktarılıyor..." : `Master Kart Aç ve ${validRows.length} İlanı Bas`}
        </button>
      </form>
    </div>
  );
}