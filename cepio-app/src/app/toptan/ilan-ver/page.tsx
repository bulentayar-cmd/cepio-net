"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import AuthScreen from "@/components/AuthModalOrPage";
import { PHONE_BRANDS, PHONE_BRAND_MODELS } from "@/data/phoneCatalog";
import { supabase } from "@/lib/supabase";
import { TR_CITIES as CITIES, TR_LOCATIONS as LOCATIONS } from "@/lib/locations";

type WholesaleCategory = "telefon" | "aksesuar" | "giyilebilir" | "tamir";
type AccountType = "bireysel" | "magaza" | "servis" | "toptanci";

interface ProfileGate {
  fullName: string;
  accountType: AccountType;
  isWholesaleApproved: boolean;
  isAdmin: boolean;
  companyTitle: string;
}

export default function ToptanIlanVerPage() {
  const defaultBrand = PHONE_BRANDS[0] ?? "Apple";
  const defaultModel = PHONE_BRAND_MODELS[defaultBrand]?.[0] ?? "";

  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState("");
  const [profile, setProfile] = useState<ProfileGate | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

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
  const [wGrade, setWGrade] = useState("A Kalite");
  const [wBattery, setWBattery] = useState("%88+");
  const [wPartStatus, setWPartStatus] = useState("Değişensiz / Orijinal");
  const [wBoxStatus, setWBoxStatus] = useState("Kutulu");
  const [creating, setCreating] = useState(false);
  const [wFiles, setWFiles] = useState<File[]>([]);

  const [banner, setBanner] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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
        setProfile({
          fullName: String(profData.full_name ?? sessionUser.email?.split("@")[0] ?? "Kurumsal Üye"),
          accountType: (profData.account_type as AccountType) || "bireysel",
          isWholesaleApproved: Boolean(profData.is_wholesale_approved),
          isAdmin: Boolean(profData.is_admin),
          companyTitle: String(profData.company_title ?? ""),
        });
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
  }, []);

  useEffect(() => {
    loadSessionAndProfile();
    const { data: sub } = supabase.auth.onAuthStateChange(() => {
      loadSessionAndProfile();
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, [loadSessionAndProfile]);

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
      const uploadedUrls: string[] = [];
      for (const file of wFiles.slice(0, 5)) {
        const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
        const filePath = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext || "jpg"}`;
        const { error: upErr } = await supabase.storage
          .from("wholesale-images")
          .upload(filePath, file, { upsert: false });
        if (upErr) {
          setErrorMsg(`Görsel yüklenemedi: ${upErr.message}`);
          return;
        }
        const { data: pub } = supabase.storage.from("wholesale-images").getPublicUrl(filePath);
        if (pub?.publicUrl) uploadedUrls.push(pub.publicUrl);
      }

      const { error } = await supabase.from("wholesale_listings").insert({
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
        specs: {
          grade: wGrade,
          battery: wCat === "telefon" ? wBattery : undefined,
          parts: wPartStatus,
          box: wBoxStatus,
        },
        image_urls: uploadedUrls,
        status: "pending",
      });

      if (error) {
        setErrorMsg(`Toptan ilan kaydedilemedi: ${error.message}`);
        return;
      }

      setWPrice("");
      setWDesc("");
      setWFiles([]);
      setBanner("Toptan ilanınız yönetici onayına gönderildi. Yönetim panelinde onaylandığında B2B vitrininde yayınlanacaktır.");
    } finally {
      setCreating(false);
    }
  }

  const profileLabel = String(profile?.companyTitle || profile?.fullName || "").split("@")[0];
  const profileRole = String(profile?.accountType || "bireysel").toUpperCase();

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      <header className="border-b border-indigo-900/70 bg-slate-900/90 sticky top-0 z-30">
        <div className="max-w-4xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <a
              href="/toptan"
              className="rounded-full bg-gradient-to-br from-[#6366F1] to-[#7C3AED] text-white font-extrabold px-4 py-1 text-sm whitespace-nowrap"
            >
              CEPIO B2B
            </a>
            <div>
              <div className="text-sm font-extrabold text-white">Toptan Lot / Koli İlanı Ver</div>
              <div className="text-[11px] text-indigo-300">Girilen ilanlar yönetici onayından sonra vitrine düşer</div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs whitespace-nowrap">
            <a href="/toptan" className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 font-semibold">
              ← Toptan Vitrine Dön
            </a>
            {userId && (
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
            )}
          </div>
        </div>
      </header>

      <main className="max-w-2xl w-full mx-auto px-4 py-8 flex-1 space-y-5">
        {loading ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-8 text-center text-sm text-slate-300">
            Kurumsal yetki doğrulanıyor...
          </div>
        ) : !isAuthorized ? (
          <div className="rounded-2xl border border-indigo-500/40 bg-slate-900 p-6 space-y-4">
            <div className="text-xs font-extrabold uppercase tracking-wider text-indigo-300">
              Kısıtlı Kurumsal Alan
            </div>
            <h1 className="text-xl font-extrabold text-white">
              Toptan ilan eklemek için onaylı kurumsal hesabınızla giriş yapın.
            </h1>
            <div className="flex flex-wrap gap-2">
              {!userId && (
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="px-4 py-2.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-sm font-bold text-white"
                >
                  Kurumsal Giriş
                </button>
              )}
              <a
                href="/toptan"
                className="px-4 py-2.5 rounded-xl border border-slate-700 bg-slate-800 text-sm font-semibold text-slate-200"
              >
                Toptan Vitrine Dön
              </a>
            </div>
          </div>
        ) : (
          <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-4">
            <div>
              <h1 className="text-lg font-extrabold text-white">Yeni Toptan İlan Formu</h1>
              <p className="text-xs text-slate-400">
                {profileLabel} • {profileRole}
              </p>
            </div>

            {banner && (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/60 px-4 py-3 text-sm text-emerald-200 font-semibold flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span>{banner}</span>
                <a
                  href="/toptan"
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white whitespace-nowrap text-center"
                >
                  Vitrine Dön
                </a>
              </div>
            )}

            {errorMsg && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/60 px-4 py-3 text-sm text-rose-200 font-semibold">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleCreateWholesaleListing} className="space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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

              <div className="grid grid-cols-3 gap-3">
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

              <div className="grid grid-cols-3 gap-3">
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
                  rows={4}
                  value={wDesc}
                  onChange={(e) => setWDesc(e.target.value)}
                  placeholder="Kondisyon, vade/teslim notu, garanti detayı..."
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                />
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-3">
                <div className="text-xs font-bold text-indigo-300">Cihaz / Lot Özellik Detayları</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">Kondisyon Sınıfı</label>
                    <select
                      value={wGrade}
                      onChange={(e) => setWGrade(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
                    >
                      <option value="A+ Sıfır Ayarı">A+ Sıfır Ayarı</option>
                      <option value="A Kalite">A Kalite</option>
                      <option value="B Kalite">B Kalite</option>
                      <option value="Outlet / Kozmetik Kusurlu">Outlet / Kozmetik Kusurlu</option>
                    </select>
                  </div>
                  {wCat === "telefon" && (
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">Pil Sağlığı</label>
                      <select
                        value={wBattery}
                        onChange={(e) => setWBattery(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
                      >
                        <option value="%95-100">%95-100</option>
                        <option value="%88+">%88+</option>
                        <option value="%80-87">%80-87</option>
                        <option value="Karışık Lot">Karışık Lot</option>
                      </select>
                    </div>
                  )}
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">Parça / Değişen Durumu</label>
                    <select
                      value={wPartStatus}
                      onChange={(e) => setWPartStatus(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
                    >
                      <option value="Değişensiz / Orijinal">Değişensiz / Orijinal</option>
                      <option value="Pil Değişmiş">Pil Değişmiş</option>
                      <option value="Ekran Değişmiş">Ekran Değişmiş</option>
                      <option value="Servis Raporlu">Servis Raporlu</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">Kutu / Paket</label>
                    <select
                      value={wBoxStatus}
                      onChange={(e) => setWBoxStatus(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
                    >
                      <option value="Kutulu">Kutulu</option>
                      <option value="Kutusuz / Koli">Kutusuz / Koli</option>
                      <option value="Karışık">Karışık</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-2">
                <label className="block text-[11px] font-semibold text-slate-300">
                  Lot / Koli Fotoğrafları (En fazla 5 adet)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => setWFiles(Array.from(e.target.files ?? []).slice(0, 5))}
                  className="block w-full text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-600 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white hover:file:bg-indigo-500"
                />
                {wFiles.length > 0 && (
                  <div className="text-[11px] text-indigo-300">
                    Seçili görseller: {wFiles.map((f) => f.name).join(", ")}
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={creating}
                className="w-full py-3 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-60 font-bold text-white"
              >
                {creating ? "Gönderiliyor..." : "İlanı Onaya Gönder"}
              </button>
            </form>
          </section>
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
