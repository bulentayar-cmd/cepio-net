"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

interface PendingListing {
  id: number;
  category: string;
  brand: string;
  model: string;
  price: number;
  city: string;
  district: string;
  status: "approved" | "pending" | "rejected";
  images?: string[] | null;
}

export default function AdminPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [listings, setListings] = useState<PendingListing[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadQueue() {
    const { data, error: qErr } = await supabase
      .from("listings")
      .select("id, category, brand, model, price, city, district, status, images")
      .eq("status", "pending")
      .order("created_at", { ascending: false });
    if (qErr) {
      setError(qErr.message);
      return;
    }
    setListings((data || []) as PendingListing[]);
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        setUserEmail(data.session.user.email || "Yönetici");
        loadQueue();
      }
    });
  }, []);

  async function handleAdminLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { data, error: lErr } = await supabase.auth.signInWithPassword({ email, password });
      if (lErr) throw new Error(lErr.message);
      setUserEmail(data.user?.email || "Yönetici");
      await loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Giriş başarısız.");
    } finally {
      setLoading(false);
    }
  }

  async function review(id: number, status: "approved" | "rejected") {
    const { error: uErr } = await supabase.from("listings").update({ status }).eq("id", id);
    if (uErr) {
      setError(uErr.message);
      return;
    }
    setListings((prev) => prev.filter((item) => item.id !== id));
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div>
            <h1 className="text-xl font-extrabold">CEPIO Yönetici Paneli</h1>
            <p className="text-xs text-slate-400">Onay kuyruğundaki ilanları yönetin</p>
          </div>
          <a href="/" className="text-xs text-indigo-300 underline">Vitrine Dön</a>
        </div>

        {error && (
          <div className="rounded-lg bg-rose-950 border border-rose-700 px-4 py-2.5 text-xs text-rose-200">
            {error}
          </div>
        )}

        {!userEmail ? (
          <form onSubmit={handleAdminLogin} className="max-w-sm bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-bold">Yönetici Girişi</h2>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Yönetici e-posta"
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
            />
            <input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Şifre"
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
            />
            <button disabled={loading} className="w-full py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 font-bold text-sm">
              {loading ? "Giriş yapılıyor..." : "Panele Gir"}
            </button>
          </form>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>Oturum: <strong>{userEmail}</strong></span>
              <button
                onClick={async () => {
                  await supabase.auth.signOut();
                  setUserEmail(null);
                }}
                className="text-rose-300 underline"
              >
                Çıkış Yap
              </button>
            </div>

            {listings.length === 0 ? (
              <div className="rounded-xl bg-slate-900 border border-slate-800 p-6 text-sm text-slate-400">
                Onay bekleyen ilan yok.
              </div>
            ) : (
              listings.map((item) => (
                <div key={item.id} className="rounded-xl bg-slate-900 border border-slate-800 p-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    {Array.isArray(item.images) && item.images[0] ? (
                      <img
                        src={item.images[0]}
                        alt={`${item.brand} ${item.model}`}
                        className="w-16 h-16 rounded-lg object-cover border border-slate-700 shrink-0"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center text-[10px] text-slate-400 shrink-0">
                        Görsel yok
                      </div>
                    )}
                    <div className="text-sm min-w-0">
                      <div className="font-bold truncate">
                        {item.brand} {item.model} <span className="text-xs text-indigo-300">({item.category})</span>
                      </div>
                      <div className="text-xs text-slate-400">
                        {item.city} / {item.district} • {item.price.toLocaleString("tr-TR")} TL
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <button onClick={() => review(item.id, "approved")} className="px-3 py-1.5 rounded-lg bg-emerald-400 text-slate-950 text-xs font-extrabold">
                      Onayla
                    </button>
                    <button onClick={() => review(item.id, "rejected")} className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-extrabold">
                      Reddet
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
