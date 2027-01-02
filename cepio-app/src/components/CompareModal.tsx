"use client";

import React from "react";

export interface CompareDeviceItem {
  id: string;
  brand?: string;
  model?: string;
  storage?: string | null;
  color?: string | null;
  price?: number | null;
  condition?: string | null;
  battery_health?: number | string | null;
}

interface CompareModalProps {
  open: boolean;
  items: CompareDeviceItem[];
  onClose: () => void;
  onRemove: (id: string) => void;
  onClear: () => void;
}

export default function CompareModal({
  open,
  items,
  onClose,
  onRemove,
  onClear,
}: CompareModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="max-h-[85vh] w-full max-w-4xl overflow-auto rounded-2xl bg-white p-6 text-slate-900 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b pb-3">
          <div>
            <h2 className="text-lg font-bold">Ürün Karşılaştırma</h2>
            <p className="text-xs text-slate-500">
              En fazla 3 cihazı yan yana inceleyebilirsiniz.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {items.length > 0 && (
              <button
                type="button"
                onClick={onClear}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Listeyi Temizle
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Kapat
            </button>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-600">
            Karşılaştırmak için henüz ürün seçilmedi. Vitrin kartlarından en fazla 3 ilan ekleyebilirsin.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b bg-slate-50">
                  <th className="p-3 font-semibold text-slate-600">Özellik</th>
                  {items.map((item) => (
                    <th key={item.id} className="p-3 font-bold text-slate-900">
                      <div className="flex items-center justify-between gap-2">
                        <span>{[item.brand, item.model].filter(Boolean).join(" ") || item.id}</span>
                        <button
                          type="button"
                          onClick={() => onRemove(item.id)}
                          className="text-xs font-medium text-rose-600 hover:underline"
                        >
                          Kaldır
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                <tr>
                  <td className="p-3 font-medium text-slate-500">Fiyat</td>
                  {items.map((item) => (
                    <td key={item.id} className="p-3 font-semibold">
                      {item.price != null ? `₺${Number(item.price).toLocaleString("tr-TR")}` : "-"}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3 font-medium text-slate-500">Hafıza</td>
                  {items.map((item) => (
                    <td key={item.id} className="p-3">{item.storage || "-"}</td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3 font-medium text-slate-500">Renk</td>
                  {items.map((item) => (
                    <td key={item.id} className="p-3">{item.color || "-"}</td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3 font-medium text-slate-500">Durum</td>
                  {items.map((item) => (
                    <td key={item.id} className="p-3">{item.condition || "-"}</td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3 font-medium text-slate-500">Pil Sağlığı</td>
                  {items.map((item) => (
                    <td key={item.id} className="p-3">
                      {item.battery_health ? `%${item.battery_health}` : "-"}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}