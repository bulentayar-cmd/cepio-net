"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import AuthScreen from "@/components/AuthModalOrPage";
import { PHONE_BRANDS, PHONE_BRAND_MODELS } from "@/data/phoneCatalog";
import { supabase } from "@/lib/supabase";
import { CITIES, LOCATIONS } from "@/lib/locations";

type WholesaleCategory = "telefon" | "aksesuar" | "giyilebilir" | "tamir";
type AccountType = "bireysel" | "magaza" | "servis" | "toptanci";

interface ProfileGate {
  fullName: string;
  accountType: AccountType;
  isWholesaleApproved: boolean;
  isAdmin: boolean;
  companyTitle: string;
}

interface WholesaleListing {
  id: number;
  owner_id: string;
  category: WholesaleCategory;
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
}

const DEMO_WHOLESALE_LISTINGS: WholesaleListing[] = [
  {
    id: 5001,
    owner_id: "demo",
    category: "telefon",
    brand: "Apple",
    model: "iPhone 14 128GB (A Kalite Lot)",
    lot_price: 29800,
    min_qty: 5,
    stock_qty: 24,
    invoice_type: "Faturalı",
    city: "İstanbul",
    district: "Şişli",
    description: "Kutulu/kontrol edilmiş kurumsal stok, 5 adet ve üzeri koli çıkışı.",
    status: "approved",
  },
  {
    id: 5002,
    owner_id: "demo",
    category: "aksesuar",
    brand: "Spigen",
    model: "Darbe Emici Kılıf (50'li Koli)",
    lot_price: 240,
    min_qty: 50,
    stock_qty: 600,
    invoice_type: "e-Fatura",
    city: "İstanbul",
    district: "Kadıköy",
    description: "Mağaza rafına hazır karışık model koli.",
    status: "approved",
  },
  {
    id: 5003,
    owner_id: "demo",
    category: "giyilebilir",
    brand: "Samsung",
    model: "Galaxy Watch 6 44mm (Bayi Paketi)",
    lot_price: 6850,
    min_qty: 3,
    stock_qty: 18,
    invoice_type: "Faturalı",
    city: "Ankara",
    district: "Çankaya",
    description: "Servis ve bayilere özel kapalı kutu lot.",
    status: "approved",
  },
];

export default function ToptanPage() {
  const defaultBrand = PHONE_BRANDS[0] ?? "Apple";
  const defaultModel = PHONE_BRAND_MODELS[defaultBrand]?.[0] ?? "";

  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string>("");
  const [profile, setProfile] = useState<ProfileGate | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [showAd, setShowAd] = useState(true);
  const [adModalOpen, setAdModalOpen] = useState(false);

  const [listings, setListings] = useState<WholesaleListing[]>(DEMO_WHOLESALE_LISTINGS);
  const [categoryFilter, setCategoryFilter] = useState<"all" | WholesaleCategory>("all");
  const [search, setSearch] = useState("");
  const [banner, setBanner] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [wCat, setWCat] = useState<WholesaleCategory>("telefon");
  const [wBrand, setWBrand] = useState(defaultBrand);
  const [wModel, setWModel] = useState(defaultModel);
  const [wPrice, setWPrice] = useState("");
  const [wMinQty, setWMinQty] = useState("5");
  const [wStockQty, setWStockQty] = useState("20");
  const [wInvoice, setWInvoice] = useState("Faturalı");
  const [wCity, setWCity] = useState("İstanbul");
  const [wDistrict, setWDistrict] = useState("Kadıköy");
  const [wDesc, setWDesc] = useState("");
  const [creating, setCreating] = useState(false);

  const [inquiryTarget, setInquiryTarget] = useState<WholesaleListing | null>(null);
  const [inquiryQty, setInquiryQty] = useState("5");
  const [inquiryNote, setInquiryNote] = useState("");
  const [sendingInquiry, setSendingInquiry] = useState(false);

  const availablePhoneModels = useMemo(
    () => PHONE_BRAND_MODELS[wBrand] ?? ["Diğer"],
    [wBrand]
  );

  function handleCategoryChange(nextCat: WholesaleCategory) {
    setWCat(nextCat);
    if (nextCat === "telefon") {
      const b = PHONE_BRANDS[0] ?? "Apple";
      const models = PHONE_BRAND_MODELS[b] ?? ["Diğer"];
      setWBrand(b);
      setWModel(models[0] ?? "");
    } else {
      setWBrand("");
      setWModel("");
    }
  }

  function handleBrandChange(nextBrand: string) {
    setWBrand(nextBrand);
    const models = PHONE_BRAND_MODELS[nextBrand] ?? ["Diğer"];
    setWModel(models[0] ?? "");
  }

  const isAuthorized = Boolean(
    userId &&
      profile &&
      (profile.isAdmin ||
        (profile.isWholesaleApproved &&
          ["magaza", "servis", "toptanci"].includes(profile.accountType)))
  );

  const loadWholesaleListings = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("wholesale_listings")
        .select("*")
        .eq("status", "approved")
        .order("id", { ascending: false });

      if (!error && Array.isArray(data) && data.length > 0) {
        const mapped: WholesaleListing[] = data.map((row: Record<string, unknown>) => ({
          id: Number(row.id ?? Date.now()),
          owner_id: String(row.owner_id ?? ""),
          category: (row.category as WholesaleCategory) || "telefon",
          brand: String(row.brand ?? ""),
          model: String(row.model ?? ""),
          lot_price: Number(row.lot_price ?? 0),
          min_qty: Number(row.min_qty ?? 1),
          stock_qty: Number(row.stock_qty ?? 0),
          invoice_type: String(row.invoice_type ?? "Faturalı"),
          city: String(row.city ?? "İstanbul"),
          district: String(row.district ?? "Merkez"),
          description: String(row.description ?? ""),
          status: (row.status as "pending" | "approved" | "rejected") || "approved",
        }));
        setListings(mapped);
      }
    } catch {}
  }, []);

  const loadSessionAndProfile = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const { data } = await supabase.auth.getSession();
      const sessionUser = data.session?.user ?? null;

      if (!sessionUser) {
        setUserId(null);
        setUserEmail("");
        setProfile(null);
        setLoading(false);
        return;
      }

      setUserId(sessionUser.id);
      setUserEmail(sessionUser.email ?? "");

      const { data: profData } = await supabase
        .from("profiles")
        .select("full_name, account_type, is_wholesale_approved, is_admin, company_title")
        .eq("id", sessionUser.id)
        .maybeSingle();

      if (profData) {
        const gate: ProfileGate = {
          fullName: String(profData.full_name ?? sessionUser.email?.split("@")[0] ?? "Kurumsal Üye"),
          accountType: (profData.account_type as AccountType) || "bireysel",
          isWholesaleApproved: Boolean(profData.is_wholesale_approved),
          isAdmin: Boolean(profData.is_admin),
          companyTitle: String(profData.company_title ?? ""),
        };
        setProfile(gate);
        if (
          gate.isAdmin ||
          (gate.isWholesaleApproved &&
            ["magaza", "servis", "toptanci"].includes(gate.accountType))
        ) {
          await loadWholesaleListings();
        }
      } else {
        setProfile({
          fullName: sessionUser.email?.split("@")[0] ?? "Üye",
          accountType: "bireysel",
          isWholesaleApproved: false,
          isAdmin: false,
          companyTitle: "",
        });
      }
    } catch {
      setErrorMsg("Oturum veya yetki bilgisi okunamadı.");
    } finally {
      setLoading(false);
    }
  }, [loadWholesaleListings]);

  useEffect(() => {
    loadSessionAndProfile();

    const { data: sub } = supabase.auth.onAuthStateChange(() => {
      loadSessionAndProfile();
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, [loadSessionAndProfile]);

  const filteredListings = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("tr-TR");
    return listings.filter((item) => {
      if (categoryFilter !== "all" && item.category !== categoryFilter) return false;
      if (
        q &&
        !`${item.brand} ${item.model} ${item.city} ${item.district}`
          .toLocaleLowerCase("tr-TR")
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [listings, categoryFilter, search]);

  async function handleCreateWholesaleListing(e: React.FormEvent) {
    e.preventDefault();
    if (!userId || !isAuthorized) return;
    setErrorMsg(null);
    setBanner(null);

    const lotPrice = Number(wPrice);
    const minQty = Math.max(1, Number(wMinQty) || 1);
    const stockQty = Math.max(minQty, Number(wStockQty) || minQty);

    if (wBrand.trim().length < 2 || wModel.trim().length < 2 || !Number.isFinite(lotPrice) || lotPrice < 50) {
      setErrorMsg("Marka, lot/model adı ve geçerli birim/lot fiyatı (en az 50 TL) zorunludur.");
      return;
    }

    setCreating(true);
    try {
      const { data, error } = await supabase
        .from("wholesale_listings")
        .insert({
          owner_id: userId,
          category: wCat,
          brand: wBrand.trim(),
          model: wModel.trim(),
          lot_price: Math.round(lotPrice),
          min_qty: minQty,
          stock_qty: stockQty,
          invoice_type: wInvoice,
          city: wCity,
          district: wDistrict,
          description: wDesc.trim() || "Kurumsal bayi/dükkan çıkışı.",
          status: "pending",
        })
        .select("*")
        .single();

      if (error) {
        setErrorMsg(`Toptan ilan kaydedilemedi: ${error.message}`);
        return;
      }

      // Yeni ilan yönetici onayına (pending) düştüğü için onaylanmadan vitrine eklenmez
      setWModel(wCat === "telefon" ? availablePhoneModels[0] ?? "" : "");
      setWPrice("");
      setWDesc("");
      setBanner("Toptan ilanınız yönetici onayına gönderildi. Yönetim panelinde onaylandığında vitrinde yayınlanacaktır.");
    } finally {
      setCreating(false);
    }
  }

  async function handleSendInquiry(e: React.FormEvent) {
    e.preventDefault();
    if (!userId || !inquiryTarget) return;
    setErrorMsg(null);
    setBanner(null);

    const qty = Math.max(inquiryTarget.min_qty, Number(inquiryQty) || inquiryTarget.min_qty);
    setSendingInquiry(true);
    try {
      const { error } = await supabase.from("wholesale_inquiries").insert({
        listing_id: inquiryTarget.id,
        buyer_id: userId,
        requested_qty: qty,
        note: inquiryNote.trim(),
        status: "new",
      });

      if (error) {
        setErrorMsg(`Talep gönderilemedi: ${error.message}`);
        return;
      }

      setBanner(`${inquiryTarget.brand} ${inquiryTarget.model} için ${qty} adetlik sipariş/teklif talebi iletildi.`);
      setInquiryTarget(null);
      setInquiryNote("");
    } finally {
      setSendingInquiry(false);
    }
  }

  const profileLabel = String(profile?.companyTitle || profile?.fullName || "").split("@")[0];
  const profileRole = String(profile?.accountType || "bireysel").toUpperCase();

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      <header className="border-b border-indigo-900/70 bg-slate-900/90 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <a
              href="/"
              className="rounded-full bg-gradient-to-br from-[#6366F1] to-[#7C3AED] text-white font-extrabold px-4 py-1 text-sm tracking-wide whitespace-nowrap"
            >
              CEPIO B2B
            </a>
            <div>
              <div className="text-sm font-extrabold text-white">Bayi & Dükkan Toptan Pazarı</div>
              <div className="text-[11px] text-indigo-300">Sadece onaylı mağaza, servis ve toptancı hesaplarına açık</div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs whitespace-nowrap">
            <a href="/" className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 font-semibold">
              Perakende Vitrin
            </a>
            {userId ? (
              <button
                type="button"
                onClick={async () => {
                  await supabase.auth.signOut();
                  setUserId(null);
                  setProfile(null);
                }}
                className="px-3 py-1.5 rounded-lg bg-rose-600/90 hover:bg-rose-600 font-bold text-white"
              >
                Çıkış ({userEmail.split("@")[0] || "Üye"})
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="px-3.5 py-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] font-bold text-white"
              >
                Kurumsal Giriş
              </button>
            )}
          </div>
        </div>
      </header>

      {showAd && (
        <div className="max-w-7xl w-full mx-auto px-4 pt-4">
          <div className="rounded-xl border border-dashed border-amber-400/50 bg-gradient-to-r from-[#1E1B4B] via-[#4C1D95] to-[#1E1B4B] text-white px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div>
              <div className="text-[10px] uppercase tracking-widest text-amber-300 font-bold mb-0.5">
                B2B Sponsorlu Reklam Alanı
              </div>
              <div className="text-base font-extrabold">
                Toptancınız, Distribütörünüz veya Kargo Çözümünüz Burada Yer Alsın
              </div>
              <div className="text-xs text-indigo-100/90">
                Doğrudan aktif bayi, mağaza ve teknik servis karar vericilerine ulaşın.
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setAdModalOpen(true)}
                className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold"
              >
                B2B Reklam Ver
              </button>
              <button
                type="button"
                onClick={() => setShowAd(false)}
                className="text-[11px] text-indigo-200 hover:text-white underline ml-1"
              >
                Kapat ▲
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="max-w-7xl w-full mx-auto px-4 py-6 flex-1 space-y-6">
        {loading ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-8 text-center text-sm text-slate-300">
            Kurumsal yetki doğrulanıyor...
          </div>
        ) : !isAuthorized ? (
          <div className="max-w-xl mx-auto rounded-2xl border border-indigo-500/40 bg-slate-900 p-6 space-y-4">
            <div className="text-xs font-extrabold uppercase tracking-wider text-indigo-300">
              Kısıtlı Kurumsal Alan
            </div>
            <h1 className="text-xl font-extrabold text-white">
              Toptan sayfası yalnızca bayii, mağaza ve servis hesaplarına açıktır.
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              {userId
                ? `Mevcut hesabınız (${profile?.accountType ?? "bireysel"}) henüz toptan onaylı görünmüyor. Vergi levhanız ve mağaza/servis kaydınız onaylandığında bu ekran aktif olur.`
                : "Toptancı lot fiyatlarını görmek, ürün sergilemek veya koli siparişi vermek için kurumsal hesabınızla giriş yapın."}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {!userId && (
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="px-4 py-2.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-sm font-bold text-white"
                >
                  Giriş Yap / Kurumsal Hesap Aç
                </button>
              )}
              <a
                href="/"
                className="px-4 py-2.5 rounded-xl border border-slate-700 bg-slate-800 text-sm font-semibold text-slate-200"
              >
                Ana Vitrinde Devam Et
              </a>
            </div>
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

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
              <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4">
                <div>
                  <h2 className="text-base font-extrabold text-white">Toptan Lot / Koli Ekle</h2>
                  <p className="text-xs text-slate-400">
                    {profileLabel} • {profileRole}
                  </p>
                </div>

                <form onSubmit={handleCreateWholesaleListing} className="space-y-3 text-sm">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">Kategori</label>
                      <select
                        value={wCat}
                        onChange={(e) => handleCategoryChange(e.target.value as WholesaleCategory)}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                      >
                        <option value="telefon">Telefon Lot</option>
                        <option value="aksesuar">Aksesuar Koli</option>
                        <option value="giyilebilir">Giyilebilir Lot</option>
                        <option value="tamir">Servis Parça</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">Marka</label>
                      {wCat === "telefon" ? (
                        <select
                          required
                          value={wBrand || PHONE_BRANDS[0]}
                          onChange={(e) => handleBrandChange(e.target.value)}
                          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                        >
                          {PHONE_BRANDS.map((brandName) => (
                            <option key={brandName} value={brandName}>
                              {brandName}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          required
                          value={wBrand}
                          onChange={(e) => setWBrand(e.target.value)}
                          placeholder="Marka (ör: Spigen)"
                          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                        />
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                      {wCat === "telefon" ? "Model" : "Model / Koli İçeriği"}
                    </label>
                    {wCat === "telefon" ? (
                      <select
                        required
                        value={wModel || availablePhoneModels[0]}
                        onChange={(e) => setWModel(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                      >
                        {availablePhoneModels.map((modelName) => (
                          <option key={modelName} value={modelName}>
                            {modelName}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        required
                        value={wModel}
                        onChange={(e) => setWModel(e.target.value)}
                        placeholder="Model / Koli İçeriği"
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                      />
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">Birim Fiyat (TL)</label>
                      <input
                        required
                        type="number"
                        min={50}
                        value={wPrice}
                        onChange={(e) => setWPrice(e.target.value)}
                        placeholder="Örn: 48500"
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">Min. Adet</label>
                      <input
                        required
                        type="number"
                        min={1}
                        value={wMinQty}
                        onChange={(e) => setWMinQty(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">Stok Adedi</label>
                      <input
                        required
                        type="number"
                        min={1}
                        value={wStockQty}
                        onChange={(e) => setWStockQty(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">Fatura Tipi</label>
                      <select
                        value={wInvoice}
                        onChange={(e) => setWInvoice(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
                      >
                        <option value="Faturalı">Faturalı</option>
                        <option value="e-Fatura">e-Fatura</option>
                        <option value="e-Arşiv">e-Arşiv</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">İl</label>
                      <select
                        value={wCity}
                        onChange={(e) => {
                          const c = e.target.value;
                          setWCity(c);
                          setWDistrict((LOCATIONS[c] || ["Merkez"])[0]);
                        }}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
                      >
                        {CITIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">İlçe</label>
                      <select
                        value={wDistrict}
                        onChange={(e) => setWDistrict(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
                      >
                        {(LOCATIONS[wCity] || ["Merkez"]).map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">Açıklama / Kondisyon</label>
                    <textarea
                      rows={3}
                      value={wDesc}
                      onChange={(e) => setWDesc(e.target.value)}
                      placeholder="Kondisyon, vade/teslim notu, garanti detayı..."
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={creating}
                    className="w-full py-2.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-60 font-bold text-white"
                  >
                    {creating ? "Kaydediliyor..." : "Toptan İlanı Yayınla"}
                  </button>
                </form>
              </section>

              <section className="lg:col-span-2 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
                    {(["all", "telefon", "aksesuar", "giyilebilir", "tamir"] as const).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategoryFilter(cat)}
                        className={`px-3 py-1.5 rounded-lg ${
                          categoryFilter === cat
                            ? "bg-[#6366F1] text-white"
                            : "bg-slate-900 border border-slate-800 text-slate-300"
                        }`}
                      >
                        {cat === "all"
                          ? "Tümü"
                          : cat === "telefon"
                          ? "Telefon Lot"
                          : cat === "aksesuar"
                          ? "Aksesuar Koli"
                          : cat === "giyilebilir"
                          ? "Giyilebilir"
                          : "Servis Parça"}
                      </button>
                    ))}
                  </div>
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Marka, model veya il ara..."
                    className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-white w-56"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredListings.map((item) => (
                    <article
                      key={item.id}
                      className="rounded-2xl border border-slate-800 bg-slate-900 p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] text-indigo-300 font-bold">
                          <span>{item.category.toUpperCase()}</span>
                          <span>{item.invoice_type}</span>
                        </div>
                        <h3 className="text-base font-extrabold text-white">
                          {item.brand} {item.model}
                        </h3>
                        <p className="text-xs text-slate-400">{item.description}</p>
                      </div>

                      <div className="flex items-end justify-between border-t border-slate-800 pt-3">
                        <div>
                          <div className="text-lg font-extrabold text-violet-400">
                            {item.lot_price.toLocaleString("tr-TR")} TL{" "}
                            <span className="text-xs font-normal text-slate-400">/ adet</span>
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Min: {item.min_qty} adet • Stok: {item.stock_qty} • {item.city}/{item.district}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setInquiryTarget(item);
                            setInquiryQty(String(item.min_qty));
                          }}
                          className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white"
                        >
                          Talep Oluştur
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            </div>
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

      {adModalOpen && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-amber-400/40 text-slate-100 rounded-2xl max-w-sm w-full p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <h3 className="font-extrabold text-base text-amber-300">B2B Reklam & Sponsorluk</h3>
              <button
                type="button"
                onClick={() => setAdModalOpen(false)}
                className="text-slate-400 font-bold"
              >
                ✕
              </button>
            </div>
            <ul className="text-sm space-y-2 text-slate-200">
              <li>• <strong>Üst Banner (30 Gün):</strong> Tüm bayi/toptancılara ilk ekranda görünürlük</li>
              <li>• <strong>Öne Çıkan Lot:</strong> Katalog başında sabitlenir + rozet</li>
              <li>• <strong>Distribütör Özel:</strong> Kategori içi sponsorlu kart alanı</li>
            </ul>
            <div className="text-xs text-slate-400 pt-1">
              İletişim ve fiyat teklifi için yönetici onayından sonra paket tanımlanır.
            </div>
          </div>
        </div>
      )}

      {inquiryTarget && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 text-slate-100 rounded-2xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <h3 className="font-extrabold text-base">
                Sipariş / Teklif Talebi — {inquiryTarget.brand}
              </h3>
              <button
                type="button"
                onClick={() => setInquiryTarget(null)}
                className="text-slate-400 font-bold"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSendInquiry} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Talep Adedi (Min. {inquiryTarget.min_qty})
                </label>
                <input
                  type="number"
                  min={inquiryTarget.min_qty}
                  max={Math.max(inquiryTarget.min_qty, inquiryTarget.stock_qty)}
                  value={inquiryQty}
                  onChange={(e) => setInquiryQty(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Not / Teslim Tercihi</label>
                <textarea
                  rows={3}
                  value={inquiryNote}
                  onChange={(e) => setInquiryNote(e.target.value)}
                  placeholder="Vade, fatura veya kargo notu..."
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                />
              </div>
              <button
                type="submit"
                disabled={sendingInquiry}
                className="w-full py-2.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] font-bold text-white"
              >
                {sendingInquiry ? "Gönderiliyor..." : "Talebi İlet"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
