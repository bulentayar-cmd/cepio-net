"use client";

import React, { useCallback, useEffect, useState } from "react";
import AuthScreen from "@/components/AuthModalOrPage";
import { supabase } from "@/lib/supabase";

interface WholesaleListing {
  id: number;
  owner_id: string;
  category: string;
  brand: string;
  model: string;
  lot_price: number;
  min_qty: number;
  stock_qty: number;
  invoice_type: string;
  city: string;
  district: string;
  description: string;
  status: "pending" | "approved" | "rejected";
  image_urls?: string[];
  created_at?: string;
}

export default function AdminPage() {
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [listings, setListings] = useState<WholesaleListing[]>([]);
  const [statusFilter, setStatusFilter] = useState<"pending" | "approved" | "rejected" | "all">("pending");
  const [banner, setBanner] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadListings = useCallback(async () => {
    setErrorMsg(null);
    const { data, error } = await supabase
      .from("wholesale_listings")
      .select("*")
      .order("id", { ascending: false });

    if (error) {
      setErrorMsg(`İlanlar okunamadı: ${error.message}`);
      return;
    }
    setListings((data as WholesaleListing[]) ?? []);
  }, []);

  const loadSession = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user ?? null;

      if (!user) {
        setUserId(null);
        setUserEmail("");
        setIsAdmin(false);
        setLoading(false);
        return;
      }

      setUserId(user.id);
      setUserEmail(user.email ?? "");

      const { data: prof } = await supabase
        .from("profiles")
        .select("is_admin")
        .eq("id", user.id)
        .maybeSingle();

      const adminOk = Boolean(prof?.is_admin);
      setIsAdmin(adminOk);

      if (adminOk) {
        await loadListings();
      }
    } catch {
      setErrorMsg("Yönetici yetkisi doğrulanamadı.");
    } finally {
      setLoading(false);
    }
  }, [loadListings]);

  useEffect(() => {
    loadSession();
    const { data: sub } = supabase.auth.onAuthStateChange(() => {
      loadSession();
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, [loadSession]);

  async function updateListingStatus(id: number, nextStatus: "approved" | "rejected") {
    setBusyId(id);
    setBanner(null);
    setErrorMsg(null);
    try {
      const { error } = await supabase
        .from("wholesale_listings")
        .update({ status: nextStatus })
        .eq("id", id);

      if (error) {
        setErrorMsg(`Durum güncellenemedi: ${error.message}`);
        return;
      }

      setListings((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status: nextStatus } : item))
      );
      setBanner(
        nextStatus === "approved"
          ? `#${id} numaralı ilan onaylandı ve /toptan vitrininde yayına alındı.`
          : `#${id} numaralı ilan reddedildi.`
      );
    } finally {
      setBusyId(null);
    }
  }

  const filtered = listings.filter((item) =>
    statusFilter === "all" ? true : item.status === statusFilter
  );

  const pendingCount = listings.filter((i) => i.status === "pending").length;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-indigo-900/70 bg-slate-900 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <a
              href="/"
              className="rounded-full bg-gradient-to-br from-[#6366F1] to-[#7C3AED] text-white font-extrabold px-4 py-1 text-sm"
            >
              CEPIO ADMIN
            </a>
            <div>
              <div className="text-sm font-extrabold text-white">Yönetim & İlan Onay Paneli</div>
              <div className="text-[11px] text-indigo-300">
                Onay bekleyen toptan ilan: {pendingCount}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <a href="/toptan" className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 font-semibold">
              Toptan B2B
            </a>
            <a href="/" className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 font-semibold">
              Ana Vitrin
            </a>
            {userId ? (
              <button
                type="button"
                onClick={async () => {
                  await supabase.auth.signOut();
                  setUserId(null);
                  setIsAdmin(false);
                }}
                className="px-3 py-1.5 rounded-lg bg-rose-600/90 hover:bg-rose-600 font-bold text-white"
              >
                Çıkış ({userEmail.split("@")[0]})
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="px-3.5 py-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] font-bold text-white"
              >
                Giriş Yap
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 space-y-5">
        {loading ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-8 text-center text-sm text-slate-300">
            Yetki kontrol ediliyor...
          </div>
        ) : !userId || !isAdmin ? (
          <div className="max-w-lg mx-auto rounded-2xl border border-rose-500/40 bg-slate-900 p-6 space-y-3">
            <div className="text-xs font-extrabold uppercase tracking-wider text-rose-300">
              Yetkisiz Erişim
            </div>
            <h1 className="text-lg font-extrabold text-white">
              Bu sayfa yalnızca yönetici (admin) hesabına açıktır.
            </h1>
            {!userId && (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="px-4 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-sm font-bold text-white"
              >
                Yönetici Girişi Yap
              </button>
            )}
          </div>
        ) : (
          <>
            {banner && (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/60 px-4 py-3 text-sm text-emerald-200 font-semibold">
                {banner}
              </div>
            )}
            {errorMsg && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/60 px-4 py-3 text-sm text-rose-200 font-semibold">
                {errorMsg}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2 text-xs font-semibold">
                {(["pending", "approved", "rejected", "all"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-3.5 py-2 rounded-lg ${
                      statusFilter === st
                        ? "bg-[#6366F1] text-white"
                        : "bg-slate-900 border border-slate-800 text-slate-300"
                    }`}
                  >
                    {st === "pending"
                      ? `Onay Bekleyen (${pendingCount})`
                      : st === "approved"
                      ? "Onaylananlar"
                      : st === "rejected"
                      ? "Reddedilenler"
                      : "Tümü"}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={loadListings}
                className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-semibold"
              >
                Yenile
              </button>
            </div>

            {filtered.length === 0 ? (
              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center text-sm text-slate-400">
                Bu sekmede listelenecek ilan yok.
              </div>
            ) : (
              <div className="space-y-3">
                {filtered.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-slate-800 bg-slate-900 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                        <span className="text-indigo-300">#{item.id} • {item.category.toUpperCase()}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full ${
                            item.status === "approved"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : item.status === "rejected"
                              ? "bg-rose-500/20 text-rose-300"
                              : "bg-amber-500/20 text-amber-300"
                          }`}
                        >
                          {item.status === "approved"
                            ? "ONAYLANDI"
                            : item.status === "rejected"
                            ? "REDDEDİLDİ"
                            : "ONAY BEKLİYOR"}
                        </span>
                      </div>
                      <h2 className="text-base font-extrabold text-white">
                        {item.brand} {item.model}
                      </h2>
                      <p className="text-xs text-slate-400">{item.description}</p>
                      <div className="text-xs text-slate-300 font-semibold pt-1">
                        {item.lot_price.toLocaleString("tr-TR")} TL / adet • Min: {item.min_qty} • Stok: {item.stock_qty} • {item.invoice_type} • {item.city}/{item.district}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      
                {Array.isArray(item.image_urls) && item.image_urls.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {item.image_urls.map((url, idx) => (
                      <a
                        key={`${item.id}-img-${idx}`}
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="group relative block h-20 w-28 overflow-hidden rounded-lg border border-slate-700 bg-slate-950"
                      >
                        <img
                          src={url}
                          alt={`${item.brand} ${item.model} ${idx + 1}`}
                          className="h-full w-full object-cover transition group-hover:scale-105"
                          loading="lazy"
                        />
                        {idx === 0 && (
                          <span className="absolute left-1 top-1 rounded bg-slate-950/80 px-1.5 py-0.5 text-[10px] text-slate-200">
                            Kapak
                          </span>
                        )}
                      </a>
                    ))}
                  </div>
                )}
              {item.status !== "approved" && (
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => updateListingStatus(item.id, "approved")}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-xs font-extrabold text-white"
                        >
                          Onayla ve Yayınla
                        </button>
                      )}
                      {item.status !== "rejected" && (
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => updateListingStatus(item.id, "rejected")}
                          className="px-4 py-2 rounded-xl bg-rose-600/90 hover:bg-rose-500 disabled:opacity-60 text-xs font-extrabold text-white"
                        >
                          Reddet
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </main>

      {authModalOpen && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <div className="bg-white text-slate-900 rounded-xl max-w-lg w-full p-5 space-y-3 max-h-[92vh] overflow-y-auto relative">
            <button
              type="button"
              onClick={() => setAuthModalOpen(false)}
              className="absolute top-3 right-3 text-slate-500 font-bold"
            >
              ✕
            </button>
            <AuthScreen />
          </div>
        </div>
      )}
    </div>
  );
}
