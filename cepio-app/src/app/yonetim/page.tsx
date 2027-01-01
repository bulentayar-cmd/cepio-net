"use client";


import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { isAdminUser } from "@/lib/adminGuard";
import MasterBulkImportModal from "@/components/MasterBulkImportModal";

interface MerchantRow {
  id: string;
  store_name: string;
  store_type: string;
  city: string;
  district: string;
  phone: string | null;
  created_at: string;
}

export default function YonetimPage() {
  const router = useRouter();
  const [checked, setChecked] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [merchants, setMerchants] = useState<MerchantRow[]>([]);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const fetchMerchants = useCallback(async () => {
    const { data, error } = await supabase
      .from("merchant_masters")
      .select("id, store_name, store_type, city, district, phone, created_at")
      .order("created_at", { ascending: false })
      .limit(50);
    if (!error && data) {
      setMerchants(data as MerchantRow[]);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (!active) return;
      const u = data.session?.user ?? null;
      setUser(u);
      setChecked(true);
      if (isAdminUser(u)) {
        void fetchMerchants();
      }
    })();

    const { data: listener } = supabase.auth.onAuthStateChange((_ev, session) => {
      if (!active) return;
      const u = session?.user ?? null;
      setUser(u);
      setChecked(true);
      if (isAdminUser(u)) {
        void fetchMerchants();
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [fetchMerchants]);

  if (!checked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F7FB] text-sm text-slate-300">
        Yetki kontrol ediliyor...
      </div>
    );
  }

  if (!isAdminUser(user)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F7FB] px-4 text-slate-100">
        <div className="w-full max-w-md rounded-2xl border border-rose-500/35 bg-white p-6 text-center space-y-4">
          <h1 className="text-lg font-bold text-rose-700">Yönetici Erişimi Gerekli</h1>
          <p className="text-xs text-slate-400">
            Master mağaza kaydı ve toplu ilan aktarımı yalnızca yönetici hesabına açıktır.
          </p>
          <button
            type="button"
            onClick={() => router.push("/")}
            className="w-full rounded-xl bg-violet-600 py-2.5 text-sm font-bold text-white"
          >
            Ana Vitrine Dön
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f6f7fb] text-slate-900 px-4 py-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-violet-200 pb-4">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">CEPIO Yönetim Paneli</h1>
            <p className="text-xs text-slate-400">
              İlk 50 mağaza, toptancı ve aksesuarcı için yönetici master kayıt alanı
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setBulkOpen(true)}
              className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950"
            >
              + Master Kayıt / Toplu İlan Bas
            </button>
            <button
              type="button"
              onClick={() => router.push("/toptan")}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold"
            >
              Toptan Pazar
            </button>
            <button
              type="button"
              onClick={() => router.push("/")}
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs text-slate-300"
            >
              Perakende
            </button>
          </div>
        </header>

        {toast && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {toast}
          </div>
        )}

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-amber-700">
              Kayıtlı Master Mağazalar ({merchants.length})
            </h2>
          </div>
          {merchants.length === 0 ? (
            <p className="text-xs text-slate-400">
              Henüz master mağaza kaydı yok. Sağ üstteki butonla ilk mağazayı ekleyebilirsin.
            </p>
          ) : (
            <div className="divide-y divide-white/10 text-xs">
              {merchants.map((m) => (
                <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <p className="font-bold text-slate-900">{m.store_name}</p>
                    <p className="text-slate-400">
                      {m.store_type} • {m.city} / {m.district}
                    </p>
                  </div>
                  <span className="text-violet-700">{m.phone || "Telefon yok"}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

     <MasterBulkImportModal
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        onImported={(count, errors) => {
          const errNote = errors.length > 0 ? ` (${errors.length} satır atlandı: ${errors[0]})` : "";
          setToast(`${count} ilan master kataloga işlendi ve yayına alındı.${errNote}`);
          void fetchMerchants();
        }}
      />
    </div>
  );
}