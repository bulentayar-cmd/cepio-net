"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

type WholesaleCategory = "all" | "lot" | "accessory" | "wearable" | "repair";
type SortKey = "newest" | "price_asc" | "price_desc";
type ModalMode = "create_lot" | "create_buy_request" | "inquiry" | "detail" | null;

interface WholesaleListing {
  id: string;
  title: string;
  brand: string;
  model: string;
  category: string;
  price: number;
  city: string;
  district: string;
  description: string;
  phone?: string | null;
  images?: string[] | null;
  is_wholesale?: boolean | null;
  is_featured?: boolean | null;
  min_order_qty?: number | null;
  stock_qty?: number | null;
  has_invoice?: boolean | null;
  trade_type?: "sell" | "buy" | null;
  status?: string | null;
  user_id?: string | null;
  created_at?: string;
}

const CATEGORY_LABELS: Record<string, string> = {
  all: "Tümü",
  lot: "Telefon Lot",
  phone: "Telefon Lot",
  telefon: "Telefon Lot",
  accessory: "Aksesuar Koli",
  aksesuar: "Aksesuar Koli",
  wearable: "Giyilebilir",
  repair: "Servis Parça",
};

function normalizeWholesaleCategory(raw?: string | null): WholesaleCategory {
  const v = (raw || "").toLowerCase().trim();
  if (v === "accessory" || v === "aksesuar") return "accessory";
  if (v === "wearable" || v === "giyilebilir") return "wearable";
  if (v === "repair" || v === "servis") return "repair";
  return "lot";
}

export default function ToptanPage() {
  const router = useRouter();

  const [authChecked, setAuthChecked] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [listings, setListings] = useState<WholesaleListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);

  // Giriş formu (oturum yoksa gösterilir)
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginBusy, setLoginBusy] = useState(false);

  // Filtreler
  const [activeTab, setActiveTab] = useState<WholesaleCategory>("all");
  const [tradeFilter, setTradeFilter] = useState<"all" | "sell" | "buy">("all");
  const [search, setSearch] = useState("");
  const [city, setCity] = useState("");
  const [sort, setSort] = useState<SortKey>("newest");

  // Modal ve form state'leri
  const [modal, setModal] = useState<ModalMode>(null);
  const [selectedListing, setSelectedListing] = useState<WholesaleListing | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Satış / Alış ilanı ortak formu
  const [fCat, setFCat] = useState<Exclude<WholesaleCategory, "all">>("lot");
  const [fBrand, setFBrand] = useState("");
  const [fModel, setFModel] = useState("");
  const [fPrice, setFPrice] = useState("");
  const [fMinOrderQty, setFMinOrderQty] = useState("5");
  const [fStockQty, setFStockQty] = useState("20");
  const [fHasInvoice, setFHasInvoice] = useState(true);
  const [fCity, setFCity] = useState("İstanbul");
  const [fDistrict, setFDistrict] = useState("Kadıköy");
  const [fPhone, setFPhone] = useState("");
  const [fDesc, setFDesc] = useState("");
  const [fImages, setFImages] = useState<string[]>([]);

  // Kart üzerinden hızlı talep formu
  const [inquiryQty, setInquiryQty] = useState("5");
  const [inquiryNote, setInquiryNote] = useState("");
  const [inquirySent, setInquirySent] = useState(false);

  const fetchWholesaleListings = useCallback(async () => {
    setLoading(true);
    setPageError(null);
    try {
      const { data, error } = await supabase
        .from("listings")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) {
        setPageError(error.message || "Toptan ilanlar yüklenemedi.");
        setListings([]);
        return;
      }

      const wholesaleOnly = ((data as WholesaleListing[]) ?? []).filter(
        (item) => Boolean(item.is_wholesale) || item.category === "lot"
      );
      setListings(wholesaleOnly);
    } catch {
      setPageError("Sunucuya bağlanırken beklenmeyen bir hata oluştu.");
      setListings([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    const init = async () => {
      const { data } = await supabase.auth.getSession();
      if (!active) return;
      const user = data.session?.user ?? null;
      setCurrentUser(user);
      setAuthChecked(true);
      if (user) {
        void fetchWholesaleListings();
      } else {
        setLoading(false);
      }
    };
    void init();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!active) return;
        const user = session?.user ?? null;
        setCurrentUser(user);
        setAuthChecked(true);
        if (user) {
          void fetchWholesaleListings();
        } else {
          setListings([]);
        }
      }
    );

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, [fetchWholesaleListings]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginBusy(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: loginEmail.trim(),
        password: loginPassword,
      });
      if (error) {
        setLoginError(error.message || "E-posta veya şifre hatalı.");
        return;
      }
      setLoginPassword("");
    } finally {
      setLoginBusy(false);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push("/");
  };

  const resetLotForm = () => {
    setFCat("lot");
    setFBrand("");
    setFModel("");
    setFPrice("");
    setFMinOrderQty("5");
    setFStockQty("20");
    setFHasInvoice(true);
    setFCity("İstanbul");
    setFDistrict("Kadıköy");
    setFPhone("");
    setFDesc("");
    setFImages([]);
    setFormError(null);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setFormError(null);
    setPhotoBusy(true);
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(files)) {
        if (!file.type.startsWith("image/")) {
          setFormError("Lütfen yalnızca görsel dosyası seçin.");
          continue;
        }
        const safeName = `b2b-${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
        const { error: upErr } = await supabase.storage
          .from("listings")
          .upload(safeName, file, { upsert: false });
        if (upErr) {
          setFormError(upErr.message || "Görsel yüklenemedi.");
          continue;
        }
        const { data: pub } = supabase.storage.from("listings").getPublicUrl(safeName);
        if (pub?.publicUrl) uploaded.push(pub.publicUrl);
      }
      if (uploaded.length > 0) {
        setFImages((prev) => [...prev, ...uploaded].slice(0, 6));
      }
    } finally {
      setPhotoBusy(false);
      e.target.value = "";
    }
  };

  const handlePublish = async (e: React.FormEvent, mode: "sell" | "buy") => {
    e.preventDefault();
    setFormError(null);
    if (!currentUser) {
      setFormError("İşlem için giriş yapmanız gerekir.");
      return;
    }
    if (!fBrand.trim() || !fModel.trim()) {
      setFormError("Marka ve model alanları zorunludur.");
      return;
    }
    const numericPrice = Number(fPrice);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setFormError(mode === "sell" ? "Geçerli bir birim fiyat girin." : "Geçerli bir hedef fiyat girin.");
      return;
    }
    if (fDesc.trim().length < 5) {
      setFormError("Lütfen kısa bir açıklama girin.");
      return;
    }

    setSubmitting(true);
    try {
      const prefix = mode === "buy" ? "[ALIŞ TALEBİ] " : "";
      const payload = {
        title: `${prefix}${fBrand.trim()} ${fModel.trim()}`,
        brand: fBrand.trim(),
        model: fModel.trim(),
        category: fCat,
        price: numericPrice,
        city: fCity.trim() || "İstanbul",
        district: fDistrict.trim() || "Kadıköy",
        phone: fPhone.trim() || null,
        description: fDesc.trim(),
        images: fImages,
        is_wholesale: true,
        min_order_qty: Math.max(1, Number(fMinOrderQty) || 1),
        stock_qty: Math.max(1, Number(fStockQty) || 1),
        has_invoice: fHasInvoice,
        status: "approved",
        user_id: currentUser.id,
      };

      const { data, error } = await supabase
        .from("listings")
        .insert(payload)
        .select("*")
        .single();

      if (error) {
        setFormError(error.message || "Kayıt oluşturulamadı.");
        return;
      }

      if (data) {
        setListings((prev) => [data as WholesaleListing, ...prev]);
      }
      resetLotForm();
      setModal(null);
      setToastMsg(
        mode === "buy"
          ? "Toptan alış talebiniz yayınlandı."
          : "Toptan satış ilanınız yayınlandı."
      );
      window.setTimeout(() => setToastMsg(null), 3500);
    } finally {
      setSubmitting(false);
    }
  };

  const filteredListings = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = listings.filter((item) => {
      const cat = normalizeWholesaleCategory(item.category);
      const isBuyRequest =
        item.trade_type === "buy" || (item.title || "").startsWith("[ALIŞ TALEBİ]");

      if (activeTab !== "all" && cat !== activeTab) return false;
      if (tradeFilter === "buy" && !isBuyRequest) return false;
      if (tradeFilter === "sell" && isBuyRequest) return false;
      if (city && !(item.city || "").toLowerCase().includes(city.toLowerCase())) return false;
      if (q) {
        const hay = `${item.title} ${item.brand} ${item.model} ${item.city} ${item.district} ${item.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sort === "price_asc") return a.price - b.price;
      if (sort === "price_desc") return b.price - a.price;
      return 0;
    });
  }, [listings, activeTab, tradeFilter, search, city, sort]);

  // Oturum kontrolü tamamlanmadan kısa bekleme
  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#070514] text-slate-300 text-sm">
        Yükleniyor...
      </div>
    );
  }

  // Oturum yoksa sadece Toptan B2B giriş ekranı gösterilir
  if (!currentUser) {
    return (
      <div className="min-h-screen flex flex-col bg-[#070514] text-slate-100 px-4 py-8">
        <div className="mx-auto w-full max-w-5xl">
          {/* Sabit Reklam Bannerı */}
          <section className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-400/35 bg-gradient-to-r from-[#1c103b] via-[#27134e] to-[#170d2e] px-5 py-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                B2B SPONSORLU REKLAM ALANI
              </p>
              <h1 className="mt-0.5 text-base font-bold text-white">
                Toptancınız, Distribütörünüz veya Kargo Çözümünüz Burada Yer Alsın
              </h1>
            </div>
            <a
              href="mailto:reklam@cepio.net"
              className="rounded-lg bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
            >
              B2B Reklam Ver
            </a>
          </section>

          <div className="mx-auto w-full max-w-md rounded-2xl border border-amber-400/35 bg-[#120c26] p-6 shadow-2xl">
            <h2 className="text-lg font-bold text-amber-300">
              Bayi &amp; Dükkan Toptan Girişi
            </h2>
            <p className="mt-1 mb-5 text-xs text-slate-300">
              Bu alan sadece onaylı mağaza, servis ve toptancı hesaplarına açıktır.
            </p>
            {loginError && (
              <div className="mb-3 rounded-lg border border-rose-500/40 bg-rose-950/60 px-3 py-2 text-xs text-rose-200">
                {loginError}
              </div>
            )}
            <form onSubmit={handleLoginSubmit} className="space-y-3">
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="Onaylı Kullanıcı E-posta"
                className="w-full rounded-xl border border-violet-500/35 bg-[#0b071c] px-3 py-2.5 text-sm text-white outline-none focus:border-amber-400"
              />
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Şifre"
                className="w-full rounded-xl border border-violet-500/35 bg-[#0b071c] px-3 py-2.5 text-sm text-white outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                disabled={loginBusy}
                className="w-full rounded-xl bg-amber-400 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
              >
                {loginBusy ? "Giriş yapılıyor..." : "Toptan Pazarına Gir"}
              </button>
            </form>
            <button
              type="button"
              onClick={() => router.push("/")}
              className="mt-4 w-full rounded-xl border border-white/15 py-2 text-xs text-slate-300 hover:bg-white/5"
            >
              Perakende Vitrine Dön
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#070514] text-slate-100">
      {/* Üst Bar */}
      <header className="sticky top-0 z-30 border-b border-violet-500/20 bg-[#0b071d]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="rounded-lg bg-violet-600 px-3 py-1.5 text-sm font-extrabold tracking-wide text-white">
              CEPIO B2B
            </span>
            <div className="hidden sm:block">
              <p className="text-sm font-bold text-white leading-tight">
                Bayi &amp; Dükkan Toptan Pazarı
              </p>
              <p className="text-[11px] text-slate-400">
                Sadece onaylı mağaza, servis ve toptancı hesaplarına açık
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                resetLotForm();
                setModal("create_lot");
              }}
              className="rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-violet-500"
            >
              + Toptan İlan Ver
            </button>

            <button
              type="button"
              onClick={() => {
                resetLotForm();
                setModal("create_buy_request");
              }}
              className="rounded-lg border border-amber-400/50 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
            >
              + Alış Talebi Aç
            </button>

            <button
              type="button"
              onClick={() => router.push("/")}
              className="rounded-lg border border-violet-500/35 bg-[#130e2a] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-violet-950"
            >
              Perakende Vitrin
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
            >
              Çıkış ({currentUser.email?.split("@")[0]})
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5">
        {/* Sabit B2B Reklam Bannerı */}
        <section className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-400/35 bg-gradient-to-r from-[#1c103b] via-[#27134e] to-[#170d2e] px-5 py-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
              B2B SPONSORLU REKLAM ALANI
            </p>
            <h1 className="mt-0.5 text-base font-bold text-white">
              Toptancınız, Distribütörünüz veya Kargo Çözümünüz Burada Yer Alsın
            </h1>
            <p className="text-xs text-slate-300">
              Doğrudan aktif bayi, mağaza ve teknik servis karar vericilerine ulaşın.
            </p>
          </div>
          <a
            href="mailto:reklam@cepio.net"
            className="rounded-lg bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
          >
            B2B Reklam Ver
          </a>
        </section>

        {toastMsg && (
          <div className="mb-4 rounded-xl border border-emerald-500/40 bg-emerald-950/50 px-4 py-3 text-sm text-emerald-200">
            {toastMsg}
          </div>
        )}

        {/* Kategori & Talep Tipi Çubuğu */}
        <section className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ["all", "Tümü"],
                ["lot", "Telefon Lot"],
                ["accessory", "Aksesuar Koli"],
                ["wearable", "Giyilebilir"],
                ["repair", "Servis Parça"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  activeTab === key
                    ? "bg-violet-600 text-white"
                    : "border border-violet-500/25 bg-[#130e2a] text-slate-300 hover:border-violet-400/50"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={tradeFilter}
              onChange={(e) => setTradeFilter(e.target.value as "all" | "sell" | "buy")}
              className="rounded-xl border border-violet-500/30 bg-[#130e2a] px-3 py-2 text-xs text-white"
            >
              <option value="all">Satış + Alış Talepleri</option>
              <option value="sell">Sadece Satış Lotları</option>
              <option value="buy">Sadece Alış Talepleri</option>
            </select>

            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="İl..."
              className="w-28 rounded-xl border border-violet-500/30 bg-[#130e2a] px-3 py-2 text-xs text-white placeholder:text-slate-400"
            />

            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Marka, model veya il ara..."
              className="w-48 rounded-xl border border-violet-500/30 bg-[#130e2a] px-3 py-2 text-xs text-white placeholder:text-slate-400"
            />

            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              className="rounded-xl border border-violet-500/30 bg-[#130e2a] px-3 py-2 text-xs text-white"
            >
              <option value="newest">En Yeni</option>
              <option value="price_asc">Fiyat: Artan</option>
              <option value="price_desc">Fiyat: Azalan</option>
            </select>
          </div>
        </section>

        {pageError && (
          <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm text-rose-200">
            {pageError}
          </div>
        )}

        {/* Toptan İlan ve Alış Talebi Kartları */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-72 animate-pulse rounded-2xl border border-violet-500/20 bg-[#130e2a]"
              />
            ))}
          </div>
        ) : filteredListings.length === 0 ? (
          <div className="rounded-2xl border border-violet-500/25 bg-[#130e2a] p-10 text-center text-sm text-slate-300">
            Henüz bu filtreye uygun toptan ilan veya alış talebi yok.
          </div>
        ) : (
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredListings.map((item) => {
              const cat = normalizeWholesaleCategory(item.category);
              const isBuyRequest =
                item.trade_type === "buy" || (item.title || "").startsWith("[ALIŞ TALEBİ]");
              const cover = item.images?.[0];

              return (
                <article
                  key={item.id}
                  onClick={() => {
                    setSelectedListing(item);
                    setModal("detail");
                  }}
                  className="group cursor-pointer overflow-hidden rounded-2xl border border-violet-500/25 bg-[#120c26] transition hover:border-violet-400/70"
                >
                  <div className="relative aspect-[16/10] w-full bg-[#090517]">
                    {cover ? (
                      <img
                        src={cover}
                        alt={item.title}
                        className="h-full w-full object-cover transition group-hover:scale-[1.02]"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-slate-400">
                        {isBuyRequest ? "Alış Talebi" : "Görsel yok"}
                      </div>
                    )}
                    <span
                      className={`absolute left-3 top-3 rounded-md px-2 py-0.5 text-[11px] font-extrabold ${
                        isBuyRequest
                          ? "bg-emerald-400 text-slate-950"
                          : "bg-amber-400 text-slate-950"
                      }`}
                    >
                      {isBuyRequest ? "ALIŞ TALEBİ" : "SATIŞ LOTU"}
                    </span>
                  </div>

                  <div className="p-4">
                    <div className="mb-1 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-violet-300">
                      <span>{CATEGORY_LABELS[cat] ?? item.category}</span>
                      <span>{item.has_invoice ? "Faturalı" : "Belgesiz"}</span>
                    </div>

                    <h2 className="line-clamp-1 text-base font-bold text-white">
                      {item.title}
                    </h2>
                    <p className="mt-1 line-clamp-1 text-xs text-slate-400">
                      {item.description || "Kurumsal bayi/dükkan çıkışı"}
                    </p>

                    <div className="mt-4 flex items-end justify-between gap-2 border-t border-violet-500/15 pt-3">
                      <div>
                        <p className="text-lg font-extrabold text-white">
                          {Number(item.price).toLocaleString("tr-TR")} TL
                          <span className="ml-1 text-xs font-normal text-slate-400">
                            / adet
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-400">
                          Min: {item.min_order_qty ?? 5} adet • Stok: {item.stock_qty ?? 20} •{" "}
                          {item.city}/{item.district}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedListing(item);
                          setInquiryQty(String(item.min_order_qty ?? 5));
                          setInquiryNote("");
                          setInquirySent(false);
                          setModal("inquiry");
                        }}
                        className="rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-violet-500"
                      >
                        Talep Oluştur
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </main>

      {/* Satış İlanı veya Alış Talebi Oluşturma Modalı */}
      {(modal === "create_lot" || modal === "create_buy_request") && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={(e) =>
              handlePublish(e, modal === "create_buy_request" ? "buy" : "sell")
            }
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-violet-500/40 bg-[#130d29] p-6 text-white shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">
                {modal === "create_buy_request"
                  ? "Yeni Toptan Alış Talebi"
                  : "Yeni Toptan Satış İlanı"}
              </h2>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-lg border border-white/20 px-2.5 py-1 text-xs"
              >
                Kapat
              </button>
            </div>

            {formError && (
              <div className="mb-3 rounded-xl border border-rose-500/40 bg-rose-950/60 px-3 py-2 text-xs text-rose-200">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <select
                value={fCat}
                onChange={(e) =>
                  setFCat(e.target.value as Exclude<WholesaleCategory, "all">)
                }
                className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
              >
                <option value="lot">Telefon Lot</option>
                <option value="accessory">Aksesuar Koli</option>
                <option value="wearable">Giyilebilir</option>
                <option value="repair">Servis Parça</option>
              </select>

              <input
                type="number"
                value={fPrice}
                onChange={(e) => setFPrice(e.target.value)}
                placeholder={
                  modal === "create_buy_request"
                    ? "Hedef Birim Fiyat (TL)"
                    : "Birim Fiyat (TL)"
                }
                className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
              />

              <input
                type="text"
                value={fBrand}
                onChange={(e) => setFBrand(e.target.value)}
                placeholder="Marka"
                className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
              />

              <input
                type="text"
                value={fModel}
                onChange={(e) => setFModel(e.target.value)}
                placeholder="Model"
                className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
              />

              <input
                type="number"
                value={fMinOrderQty}
                onChange={(e) => setFMinOrderQty(e.target.value)}
                placeholder="Min Adet"
                className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
              />

              <input
                type="number"
                value={fStockQty}
                onChange={(e) => setFStockQty(e.target.value)}
                placeholder={modal === "create_buy_request" ? "Aranan Toplam Adet" : "Stok Adedi"}
                className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
              />

              <input
                type="text"
                value={fCity}
                onChange={(e) => setFCity(e.target.value)}
                placeholder="İl"
                className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
              />

              <input
                type="text"
                value={fDistrict}
                onChange={(e) => setFDistrict(e.target.value)}
                placeholder="İlçe"
                className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
              />
            </div>

            <div className="mt-3">
              <input
                type="text"
                value={fPhone}
                onChange={(e) => setFPhone(e.target.value)}
                placeholder="İletişim Telefonu (opsiyonel)"
                className="w-full rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
              />
            </div>

            {modal === "create_lot" && (
              <div className="mt-3">
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={photoBusy}
                  onChange={handlePhotoUpload}
                  className="text-xs text-slate-300"
                />
              </div>
            )}

            <textarea
              rows={3}
              value={fDesc}
              onChange={(e) => setFDesc(e.target.value)}
              placeholder="Fatura, teslimat, garanti veya lot detayı..."
              className="mt-3 w-full rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
            />

            <label className="mt-3 flex items-center gap-2 text-xs text-slate-200">
              <input
                type="checkbox"
                checked={fHasInvoice}
                onChange={(e) => setFHasInvoice(e.target.checked)}
              />
              Faturalı
            </label>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="submit"
                disabled={submitting || photoBusy}
                className={`rounded-xl px-5 py-2.5 text-sm font-bold disabled:opacity-50 ${
                  modal === "create_buy_request"
                    ? "bg-amber-400 text-slate-950 hover:bg-amber-300"
                    : "bg-violet-600 text-white hover:bg-violet-500"
                }`}
              >
                {submitting
                  ? "Kaydediliyor..."
                  : modal === "create_buy_request"
                  ? "Alış Talebini Yayınla"
                  : "Satış İlanını Yayınla"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Karttan Hızlı Talep Modalı */}
      {modal === "inquiry" && selectedListing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-violet-500/40 bg-[#130d29] p-6 text-white shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold">Talep Oluştur</h2>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-lg border border-white/20 px-2.5 py-1 text-xs"
              >
                Kapat
              </button>
            </div>
            <p className="mb-3 text-xs text-slate-300">{selectedListing.title}</p>
            {inquirySent ? (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/50 p-4 text-sm text-emerald-200">
                Talebiniz alındı. İlan sahibi en kısa sürede dönüş yapacaktır.
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setInquirySent(true);
                }}
                className="space-y-3"
              >
                <input
                  type="number"
                  min={1}
                  value={inquiryQty}
                  onChange={(e) => setInquiryQty(e.target.value)}
                  placeholder="Talep Edilen Adet"
                  className="w-full rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm text-white"
                />
                <textarea
                  rows={3}
                  value={inquiryNote}
                  onChange={(e) => setInquiryNote(e.target.value)}
                  placeholder="Teslimat, fatura veya teklif notunuz..."
                  className="w-full rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm text-white"
                />
                <button
                  type="submit"
                  className="w-full rounded-xl bg-violet-600 py-2.5 text-sm font-bold text-white hover:bg-violet-500"
                >
                  Talebi Gönder
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Detay Modalı */}
      {modal === "detail" && selectedListing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-violet-500/40 bg-[#130d29] p-6 text-white shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold">{selectedListing.title}</h2>
                <p className="text-xs text-slate-400">
                  {selectedListing.city} / {selectedListing.district}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-lg border border-white/20 px-2.5 py-1 text-xs"
              >
                Kapat
              </button>
            </div>
            <p className="mt-4 text-2xl font-extrabold text-amber-300">
              {Number(selectedListing.price).toLocaleString("tr-TR")} TL / adet
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Min: {selectedListing.min_order_qty ?? 5} adet • Stok:{" "}
              {selectedListing.stock_qty ?? 20}
            </p>
            <p className="mt-3 whitespace-pre-line text-sm text-slate-200">
              {selectedListing.description}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}