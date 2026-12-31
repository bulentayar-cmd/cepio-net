"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

type MarketMode = "all" | "retail" | "wholesale";
type Category = "plus" | "phone" | "tablet" | "accessory" | "repair" | "lot";
type SortKey = "newest" | "price_asc" | "price_desc";
type ModalMode = "create" | "detail" | "auth" | "wholesale_gate" | "inquiry" | null;

interface Listing {
  id: string;
  title: string;
  brand: string;
  model: string;
  category: string;
  price: number;
  city: string;
  district: string;
  battery_health?: number | null;
  storage?: string | null;
  condition?: string | null;
  warranty?: string | null;
  description: string;
  phone?: string | null;
  images?: string[] | null;
  swap_allowed?: boolean | null;
  is_featured?: boolean | null;
  is_wholesale?: boolean | null;
  min_order_qty?: number | null;
  stock_qty?: number | null;
  has_invoice?: boolean | null;
  status?: string | null;
  user_id?: string | null;
  created_at?: string;
}

const CATEGORY_LABELS: Record<string, string> = {
  plus: "Plus Öne Çıkanlar",
  phone: "Telefon",
  telefon: "Telefon",
  tablet: "Tablet",
  accessory: "Aksesuar",
  aksesuar: "Aksesuar",
  repair: "Teknik Servis",
  lot: "Telefon Lot",
};

const DRAFT_STORAGE_KEY = "cepio_listing_draft_v2";
const PASSCODE_STORAGE_KEY = "cepio_custom_wholesale_passcode_v1";
const UNLOCK_STORAGE_KEY = "cepio_wholesale_unlocked_v1";
const ENV_PASSCODE = process.env.NEXT_PUBLIC_WHOLESALE_PASSCODE || "CEPIO2026";

function normalizeCategory(raw?: string | null): Category {
  const v = (raw || "").toLowerCase().trim();
  if (v === "plus") return "plus";
  if (v === "tablet") return "tablet";
  if (v === "accessory" || v === "aksesuar") return "accessory";
  if (v === "repair") return "repair";
  if (v === "lot") return "lot";
  return "phone";
}

export default function HomePage() {
  const router = useRouter();

  // Oturum ve vitrin state'leri (otomatik giriş kapalı)
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [bannerOpen, setBannerOpen] = useState(true);

  // Toptan erişim / kullanıcı tanımlı şifre state'leri
  const [wholesaleUnlocked, setWholesaleUnlocked] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState("");
  const [customPasscode, setCustomPasscode] = useState(ENV_PASSCODE);
  const [newCustomPasscode, setNewCustomPasscode] = useState("");
  const [passcodeError, setPasscodeError] = useState<string | null>(null);
  const [passcodeSavedMsg, setPasscodeSavedMsg] = useState<string | null>(null);
  const [pendingWholesaleTarget, setPendingWholesaleTarget] = useState<string | null>(null);

  // Filtre ve sıralama state'leri
  const [marketMode, setMarketMode] = useState<MarketMode>("all");
  const [activeTab, setActiveTab] = useState<"all" | Category>("all");
  const [selectedBrandKey, setSelectedBrandKey] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [city, setCity] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState<SortKey>("newest");
  const [onlyZeroCondition, setOnlyZeroCondition] = useState(false);

  // Modal ve form state'leri
  const [modal, setModal] = useState<ModalMode>(null);
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);

  // Talep formu
  const [inquiryQty, setInquiryQty] = useState("1");
  const [inquiryNote, setInquiryNote] = useState("");
  const [inquirySent, setInquirySent] = useState(false);

  // İlan formu
  const [fCat, setFCat] = useState<Category>("phone");
  const [fWholesale, setFWholesale] = useState(false);
  const [fMinOrderQty, setFMinOrderQty] = useState("5");
  const [fStockQty, setFStockQty] = useState("20");
  const [fHasInvoice, setFHasInvoice] = useState(true);
  const [fBrand, setFBrand] = useState("");
  const [fModel, setFModel] = useState("");
  const [fPrice, setFPrice] = useState("");
  const [fBattery, setFBattery] = useState("");
  const [fCity, setFCity] = useState("İstanbul");
  const [fDistrict, setFDistrict] = useState("Kadıköy");
  const [fPhone, setFPhone] = useState("");
  const [fDesc, setFDesc] = useState("");
  const [fImages, setFImages] = useState<string[]>([]);
  const [fSwap, setFSwap] = useState(false);
  const [fFeatured, setFFeatured] = useState(false);
  const [kvkkAccepted, setKvkkAccepted] = useState(false);

  // Giriş formu
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");

  const fetchListings = useCallback(async () => {
    setLoading(true);
    setPageError(null);
    try {
      const { data, error } = await supabase
        .from("listings")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) {
        setPageError(error.message || "İlanlar yüklenemedi.");
        setListings([]);
        return;
      }
      setListings((data as Listing[]) ?? []);
    } catch {
      setPageError("İlan verisine bağlanırken beklenmeyen bir hata oluştu.");
      setListings([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    try {
      const savedPass = window.localStorage.getItem(PASSCODE_STORAGE_KEY);
      if (savedPass && savedPass.trim()) {
        setCustomPasscode(savedPass.trim());
      }
      const unlocked = window.sessionStorage.getItem(UNLOCK_STORAGE_KEY);
      if (unlocked === "1") {
        setWholesaleUnlocked(true);
      }
    } catch {
      // Depolama erişimi kısıtlıysa varsayılan değerler kalır
    }

    void fetchListings();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!active) return;
        setCurrentUser(session?.user ?? null);
      }
    );

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, [fetchListings]);

  const requestWholesaleNavigation = (targetPath: string, listing?: Listing) => {
    if (listing) {
      setSelectedListing(listing);
    }
    if (wholesaleUnlocked) {
      router.push(targetPath);
      return;
    }
    setPasscodeError(null);
    setPasscodeSavedMsg(null);
    setPasscodeInput("");
    setPendingWholesaleTarget(targetPath);
    setModal("wholesale_gate");
  };

  const handleVerifyPasscode = (e: React.FormEvent) => {
    e.preventDefault();
    const candidate = passcodeInput.trim();
    if (!candidate) {
      setPasscodeError("Lütfen toptan erişim şifresini girin.");
      return;
    }
    if (candidate !== customPasscode && candidate !== ENV_PASSCODE) {
      setPasscodeError("Toptan erişim şifresi hatalı.");
      return;
    }
    setWholesaleUnlocked(true);
    setPasscodeError(null);
    try {
      window.sessionStorage.setItem(UNLOCK_STORAGE_KEY, "1");
    } catch {
      // ignore
    }
    const target = pendingWholesaleTarget;
    setPendingWholesaleTarget(null);
    setModal(null);
    if (target) {
      router.push(target);
    }
  };

  const handleSaveCustomPasscode = () => {
    const trimmed = newCustomPasscode.trim();
    if (trimmed.length < 4) {
      setPasscodeError("Yeni şifre en az 4 karakter olmalıdır.");
      return;
    }
    setCustomPasscode(trimmed);
    setNewCustomPasscode("");
    setPasscodeError(null);
    setPasscodeSavedMsg("Kullanıcı tanımlı toptan şifresi güncellendi.");
    try {
      window.localStorage.setItem(PASSCODE_STORAGE_KEY, trimmed);
    } catch {
      // ignore
    }
  };

  const clearDraftStorage = () => {
    try {
      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // ignore
    }
    setDraftSavedAt(null);
  };

  const resetForm = useCallback(() => {
    setFCat("phone");
    setFWholesale(marketMode === "wholesale");
    setFMinOrderQty("5");
    setFStockQty("20");
    setFHasInvoice(true);
    setFBrand("");
    setFModel("");
    setFPrice("");
    setFBattery("");
    setFCity("İstanbul");
    setFDistrict("Kadıköy");
    setFPhone("");
    setFDesc("");
    setFImages([]);
    setFSwap(false);
    setFFeatured(false);
    setKvkkAccepted(false);
    setFormError(null);
    setDraftSavedAt(null);
  }, [marketMode]);

  const openCreateModal = useCallback(() => {
    setFormError(null);
    resetForm();
    try {
      const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
      if (raw) {
        const d = JSON.parse(raw) as Partial<{
          fCat: Category;
          fWholesale: boolean;
          fMinOrderQty: string;
          fStockQty: string;
          fHasInvoice: boolean;
          fBrand: string;
          fModel: string;
          fPrice: string;
          fBattery: string;
          fCity: string;
          fDistrict: string;
          fPhone: string;
          fDesc: string;
          fSwap: boolean;
          fFeatured: boolean;
        }>;
        if (d.fCat) setFCat(d.fCat);
        if (typeof d.fWholesale === "boolean") setFWholesale(d.fWholesale);
        if (d.fMinOrderQty) setFMinOrderQty(d.fMinOrderQty);
        if (d.fStockQty) setFStockQty(d.fStockQty);
        if (typeof d.fHasInvoice === "boolean") setFHasInvoice(d.fHasInvoice);
        if (d.fBrand) setFBrand(d.fBrand);
        if (d.fModel) setFModel(d.fModel);
        if (d.fPrice) setFPrice(d.fPrice);
        if (d.fBattery) setFBattery(d.fBattery);
        if (d.fCity) setFCity(d.fCity);
        if (d.fDistrict) setFDistrict(d.fDistrict);
        if (d.fPhone) setFPhone(d.fPhone);
        if (d.fDesc) setFDesc(d.fDesc);
        if (typeof d.fSwap === "boolean") setFSwap(d.fSwap);
        if (typeof d.fFeatured === "boolean") setFFeatured(d.fFeatured);
      }
    } catch {
      // ignore
    }
    setModal("create");
  }, [resetForm]);

  const saveDraft = () => {
    try {
      window.localStorage.setItem(
        DRAFT_STORAGE_KEY,
        JSON.stringify({
          fCat,
          fWholesale,
          fMinOrderQty,
          fStockQty,
          fHasInvoice,
          fBrand,
          fModel,
          fPrice,
          fBattery,
          fCity,
          fDistrict,
          fPhone,
          fDesc,
          fSwap,
          fFeatured,
        })
      );
      setDraftSavedAt(new Date().toLocaleTimeString("tr-TR"));
    } catch {
      setFormError("Taslak kaydedilemedi.");
    }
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
        const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
        const { error: upErr } = await supabase.storage
          .from("listings")
          .upload(safeName, file, { upsert: false });
        if (upErr) {
          setFormError(upErr.message || "Fotoğraf yüklenemedi.");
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

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!currentUser) {
      setFormError("İlan yayınlamak için önce Giriş yapmalısınız.");
      return;
    }
    if (!kvkkAccepted) {
      setFormError("İlan yayınlamak için KVKK onay kutusunu işaretleyin.");
      return;
    }
    if (!fBrand.trim() || !fModel.trim()) {
      setFormError("Marka ve model alanları zorunludur.");
      return;
    }
    const numericPrice = Number(fPrice);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setFormError("Geçerli bir fiyat girin.");
      return;
    }
    if (fDesc.trim().length < 10) {
      setFormError("Açıklama en az 10 karakter olmalıdır.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: `${fBrand.trim()} ${fModel.trim()}`,
        brand: fBrand.trim(),
        model: fModel.trim(),
        category: fCat,
        price: numericPrice,
        battery_health: fBattery ? Number(fBattery) : null,
        city: fCity.trim() || "İstanbul",
        district: fDistrict.trim() || "Kadıköy",
        phone: fPhone.trim() || null,
        description: fDesc.trim(),
        images: fImages,
        swap_allowed: fSwap,
        is_featured: fFeatured,
        is_wholesale: fWholesale,
        min_order_qty: fWholesale ? Math.max(1, Number(fMinOrderQty) || 1) : 1,
        stock_qty: fWholesale ? Math.max(1, Number(fStockQty) || 1) : 1,
        has_invoice: fHasInvoice,
        status: "pending",
        user_id: currentUser.id,
      };

      const { data, error } = await supabase
        .from("listings")
        .insert(payload)
        .select("*")
        .single();

      if (error) {
        setFormError(error.message || "İlan kaydedilemedi.");
        return;
      }

      if (data) {
        setListings((prev) => [data as Listing, ...prev]);
      }
      clearDraftStorage();
      resetForm();
      setModal(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: authEmail.trim(),
        password: authPassword,
      });
      if (error) {
        setFormError(error.message || "Giriş başarısız.");
        return;
      }
      setAuthPassword("");
      setModal(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setCurrentUser(null);
  };

  const clearFilters = () => {
    setMarketMode("all");
    setActiveTab("all");
    setSelectedBrandKey("all");
    setSearch("");
    setCity("");
    setMinPrice("");
    setMaxPrice("");
    setSort("newest");
    setOnlyZeroCondition(false);
  };

  const brandOptions = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of listings) {
      const key = (item.brand || "Diğer").trim();
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return Array.from(map.entries()).map(([key, count]) => ({ key, label: key, count }));
  }, [listings]);

  const filteredListings = useMemo(() => {
    const q = search.trim().toLowerCase();
    const minP = minPrice ? Number(minPrice) : null;
    const maxP = maxPrice ? Number(maxPrice) : null;

    const list = listings.filter((item) => {
      const cat = normalizeCategory(item.category);
      const isWholesaleItem = Boolean(item.is_wholesale || cat === "lot");

      if (marketMode === "wholesale" && !isWholesaleItem) return false;
      if (marketMode === "retail" && isWholesaleItem) return false;

      if (activeTab === "plus" && !item.is_featured) return false;
      if (activeTab === "lot" && !isWholesaleItem) return false;
      if (activeTab !== "all" && activeTab !== "plus" && activeTab !== "lot" && cat !== activeTab) {
        return false;
      }

      if (onlyZeroCondition && item.condition !== "Sıfır / Kapalı Kutu") return false;
      if (selectedBrandKey !== "all" && (item.brand || "").toLowerCase() !== selectedBrandKey.toLowerCase()) {
        return false;
      }
      if (city && !(item.city || "").toLowerCase().includes(city.toLowerCase())) return false;
      if (minP !== null && Number.isFinite(minP) && item.price < minP) return false;
      if (maxP !== null && Number.isFinite(maxP) && item.price > maxP) return false;

      if (q) {
        const hay = `${item.title} ${item.brand} ${item.model} ${item.city} ${item.district} ${item.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list].sort((a, b) => {
      if (sort === "price_asc") return a.price - b.price;
      if (sort === "price_desc") return b.price - a.price;
      const featDiff = Number(Boolean(b.is_featured)) - Number(Boolean(a.is_featured));
      if (featDiff !== 0) return featDiff;
      return 0;
    });

    return sorted;
  }, [listings, marketMode, activeTab, onlyZeroCondition, selectedBrandKey, city, minPrice, maxPrice, search, sort]);

  return (
    <div className="min-h-screen flex flex-col bg-[#070514] text-slate-100">
      {/* Üst Bar */}
      <header className="sticky top-0 z-30 border-b border-violet-500/20 bg-[#0b071d]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={clearFilters}
              className="rounded-lg bg-violet-600 px-3 py-1.5 text-sm font-extrabold tracking-wide text-white shadow-sm hover:bg-violet-500"
            >
              CEPIO
            </button>
            <div className="hidden sm:flex items-center rounded-lg border border-violet-500/30 bg-[#130e2a] p-0.5 text-xs">
              {(
                [
                  ["all", "Karma Vitrin"],
                  ["retail", "Perakende"],
                  ["wholesale", "Toptan (B2B)"],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setMarketMode(mode)}
                  className={`rounded-md px-2.5 py-1 font-medium transition ${
                    marketMode === mode
                      ? "bg-violet-600 text-white"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-1 items-center max-w-md">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Marka, model, lot veya il ara..."
              className="w-full rounded-lg border border-violet-500/30 bg-[#130e2a] px-3 py-2 text-sm text-white placeholder:text-slate-400 outline-none focus:border-violet-400"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openCreateModal}
              className="rounded-lg bg-violet-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-violet-500"
            >
              + İlan Ver
            </button>

            <button
              type="button"
              onClick={() => requestWholesaleNavigation("/toptan")}
              className="rounded-lg border border-amber-400/50 bg-amber-500/15 px-3 py-2 text-sm font-semibold text-amber-200 hover:bg-amber-500/25"
            >
              {wholesaleUnlocked ? "Toptan Sayfası" : "Toptan Şifre"}
            </button>

            {currentUser ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-sm text-rose-200 hover:bg-rose-500/20"
              >
                Çıkış ({currentUser.email?.split("@")[0]})
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setFormError(null);
                  setModal("auth");
                }}
                className="rounded-lg border border-violet-500/40 bg-[#130e2a] px-3 py-2 text-sm font-medium text-slate-200 hover:bg-violet-950"
              >
                Giriş
              </button>
            )}
          </div>
        </div>

        {/* Kategori Sekmeleri */}
        <nav className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-4 pb-3">
          {(
            [
              ["all", "Tümü"],
              ["plus", "Plus Öne Çıkanlar"],
              ["lot", "Telefon Lot (Toptan)"],
              ["phone", "Telefon"],
              ["tablet", "Tablet"],
              ["accessory", "Aksesuar"],
              ["repair", "Teknik Servis"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                activeTab === key
                  ? "bg-violet-600 text-white"
                  : "border border-violet-500/25 bg-[#130e2a] text-slate-300 hover:border-violet-400/50 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5">
        {/* Sponsorlu / B2B Bant */}
        {bannerOpen && (
          <section className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-400/35 bg-gradient-to-r from-[#1c103b] via-[#27134e] to-[#170d2e] px-5 py-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                CEPIO B2B &amp; Perakende Vitrin
              </p>
              <h1 className="mt-0.5 text-base font-bold text-white">
                Toptan lotlar ana vitrinde görünür; Toptan Sayfası kullanıcı tanımlı şifre ile korunur.
              </h1>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => requestWholesaleNavigation("/toptan")}
                className="rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
              >
                Toptan Giriş
              </button>
              <button
                type="button"
                onClick={() => setBannerOpen(false)}
                className="rounded-lg border border-white/20 px-2.5 py-2 text-xs text-slate-200 hover:bg-white/10"
              >
                Kapat
              </button>
            </div>
          </section>
        )}

        {/* Filtreler */}
        <section className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <select
            value={selectedBrandKey}
            onChange={(e) => setSelectedBrandKey(e.target.value)}
            className="rounded-xl border border-violet-500/30 bg-[#130e2a] px-3 py-2 text-sm text-white"
          >
            <option value="all">Tüm Markalar</option>
            {brandOptions.map((b) => (
              <option key={b.key} value={b.key}>
                {b.label} ({b.count})
              </option>
            ))}
          </select>

          <input
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Şehir (örn. İstanbul)"
            className="rounded-xl border border-violet-500/30 bg-[#130e2a] px-3 py-2 text-sm text-white placeholder:text-slate-400"
          />

          <input
            type="number"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            placeholder="Min TL"
            className="rounded-xl border border-violet-500/30 bg-[#130e2a] px-3 py-2 text-sm text-white placeholder:text-slate-400"
          />

          <input
            type="number"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            placeholder="Max TL"
            className="rounded-xl border border-violet-500/30 bg-[#130e2a] px-3 py-2 text-sm text-white placeholder:text-slate-400"
          />

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            className="rounded-xl border border-violet-500/30 bg-[#130e2a] px-3 py-2 text-sm text-white"
          >
            <option value="newest">Öne Çıkan / Yeni</option>
            <option value="price_asc">Fiyat: Düşükten Yükseğe</option>
            <option value="price_desc">Fiyat: Yüksekten Düşüğe</option>
          </select>
        </section>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={onlyZeroCondition}
              onChange={(e) => setOnlyZeroCondition(e.target.checked)}
              className="accent-violet-500"
            />
            Sadece sıfır / kapalı kutu
          </label>
          <span>{filteredListings.length} ilan listeleniyor</span>
        </div>

        {pageError && (
          <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm text-rose-200">
            {pageError}
          </div>
        )}

        {/* Vitrin Kartları */}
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
          <div className="rounded-2xl border border-violet-500/25 bg-[#130e2a] p-10 text-center">
            <p className="text-slate-300">Seçili filtrelere uygun ilan bulunamadı.</p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-4 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500"
            >
              Filtreleri Sıfırla
            </button>
          </div>
        ) : (
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredListings.map((item) => {
              const cat = normalizeCategory(item.category);
              const isWholesaleItem = Boolean(item.is_wholesale || cat === "lot");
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
                        Görsel yok
                      </div>
                    )}
                    <div className="absolute left-3 top-3 flex gap-1.5">
                      {isWholesaleItem && (
                        <span className="rounded-md bg-amber-400 px-2 py-0.5 text-[11px] font-extrabold text-slate-950">
                          Toptan B2B
                        </span>
                      )}
                      {item.is_featured && (
                        <span className="rounded-md bg-violet-600 px-2 py-0.5 text-[11px] font-bold text-white">
                          Plus
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-4">
                    <div className="mb-1 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-violet-300">
                      <span>{CATEGORY_LABELS[cat] ?? item.category}</span>
                      <span>{item.has_invoice ? "Faturalı" : "Vitrin"}</span>
                    </div>

                    <h2 className="line-clamp-1 text-base font-bold text-white">
                      {item.title}
                    </h2>
                    <p className="mt-1 line-clamp-1 text-xs text-slate-400">
                      {item.description || "Onaylı CEPIO ilanı"}
                    </p>

                    <div className="mt-4 flex items-end justify-between gap-2 border-t border-violet-500/15 pt-3">
                      <div>
                        <p className="text-lg font-extrabold text-white">
                          {Number(item.price).toLocaleString("tr-TR")} TL
                          {isWholesaleItem && (
                            <span className="ml-1 text-xs font-normal text-slate-400">/ adet</span>
                          )}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {isWholesaleItem
                            ? `Min ${item.min_order_qty ?? 5} adet • Stok ${item.stock_qty ?? 20} • `
                            : ""}
                          {item.city}/{item.district}
                        </p>
                      </div>

                      {isWholesaleItem ? (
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
                      ) : (
                        <span className="rounded-lg border border-violet-500/35 px-2.5 py-1.5 text-xs font-medium text-violet-200">
                          İncele
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </main>

      {/* Toptan Şifre Kapısı Modalı */}
      {modal === "wholesale_gate" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-violet-500/40 bg-[#130d29] p-6 text-white shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold">Toptan Sayfası Şifre Girişi</h2>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-lg border border-white/20 px-2.5 py-1 text-xs"
              >
                Kapat
              </button>
            </div>
            <p className="mb-4 text-xs text-slate-300">
              Kullanıcı tanımlı toptan şifreniz ile /toptan ekranına geçebilirsiniz.
            </p>

            {passcodeError && (
              <div className="mb-3 rounded-lg border border-rose-500/40 bg-rose-950/60 px-3 py-2 text-xs text-rose-200">
                {passcodeError}
              </div>
            )}
            {passcodeSavedMsg && (
              <div className="mb-3 rounded-lg border border-emerald-500/40 bg-emerald-950/60 px-3 py-2 text-xs text-emerald-200">
                {passcodeSavedMsg}
              </div>
            )}

            <form onSubmit={handleVerifyPasscode} className="space-y-3">
              <input
                type="password"
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder="Toptan erişim şifresi"
                className="w-full rounded-xl border border-violet-500/40 bg-[#0b071c] px-3 py-2.5 text-sm text-white outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-amber-400 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-amber-300"
              >
                Toptan Sayfasını Aç
              </button>
            </form>

            <div className="mt-5 border-t border-white/10 pt-4">
              <p className="mb-2 text-xs font-semibold text-violet-200">
                Kullanıcı Tanımlı Yeni Şifre Belirle
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newCustomPasscode}
                  onChange={(e) => setNewCustomPasscode(e.target.value)}
                  placeholder="Yeni şifre (min 4 karakter)"
                  className="flex-1 rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={handleSaveCustomPasscode}
                  className="rounded-xl bg-violet-600 px-3 py-2 text-xs font-bold text-white hover:bg-violet-500"
                >
                  Kaydet
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* İlan Detay Modalı */}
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
              {Number(selectedListing.price).toLocaleString("tr-TR")} TL
            </p>
            <p className="mt-3 whitespace-pre-line text-sm text-slate-200">
              {selectedListing.description}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              {selectedListing.is_wholesale && (
                <button
                  type="button"
                  onClick={() => requestWholesaleNavigation("/toptan", selectedListing)}
                  className="rounded-lg bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950"
                >
                  Toptan Sayfasında Aç
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* B2B Talep Modalı */}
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
                Talebiniz alındı. Toptan ekibi dönüş yapacaktır.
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
                  placeholder="Adet"
                  className="w-full rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm text-white"
                />
                <textarea
                  rows={3}
                  value={inquiryNote}
                  onChange={(e) => setInquiryNote(e.target.value)}
                  placeholder="Fatura, teslimat veya lot notu..."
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

      {/* İlan Verme Modalı (KVKK + Plus + Taslak) */}
      {modal === "create" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={handleCreateSubmit}
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-violet-500/40 bg-[#130d29] p-6 text-white shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">Yeni İlan</h2>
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
                onChange={(e) => setFCat(e.target.value as Category)}
                className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
              >
                <option value="phone">Telefon</option>
                <option value="lot">Telefon Lot (Toptan)</option>
                <option value="tablet">Tablet</option>
                <option value="accessory">Aksesuar</option>
                <option value="repair">Teknik Servis</option>
              </select>

              <input
                type="number"
                value={fPrice}
                onChange={(e) => setFPrice(e.target.value)}
                placeholder="Fiyat (TL)"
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
                type="text"
                value={fCity}
                onChange={(e) => setFCity(e.target.value)}
                placeholder="Şehir"
                className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
              />

              <input
                type="text"
                value={fDistrict}
                onChange={(e) => setFDistrict(e.target.value)}
                placeholder="İlçe"
                className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
              />

              <input
                type="number"
                value={fBattery}
                onChange={(e) => setFBattery(e.target.value)}
                placeholder="Pil Sağlığı (%)"
                className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
              />

              <input
                type="text"
                value={fPhone}
                onChange={(e) => setFPhone(e.target.value)}
                placeholder="Telefon"
                className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
              />
            </div>

            {fWholesale && (
              <div className="mt-3 grid grid-cols-2 gap-3">
                <input
                  type="number"
                  value={fMinOrderQty}
                  onChange={(e) => setFMinOrderQty(e.target.value)}
                  placeholder="Min Sipariş Adedi"
                  className="rounded-xl border border-amber-400/40 bg-[#0b071c] px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  value={fStockQty}
                  onChange={(e) => setFStockQty(e.target.value)}
                  placeholder="Stok Adedi"
                  className="rounded-xl border border-amber-400/40 bg-[#0b071c] px-3 py-2 text-sm"
                />
              </div>
            )}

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

            <textarea
              value={fDesc}
              onChange={(e) => setFDesc(e.target.value)}
              placeholder="Cihaz durumu, kutu/fatura veya lot detayı..."
              rows={4}
              className="mt-3 w-full rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
            />

            <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-200">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={fWholesale}
                  onChange={(e) => setFWholesale(e.target.checked)}
                />
                Toptan (B2B) ilan
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={fHasInvoice}
                  onChange={(e) => setFHasInvoice(e.target.checked)}
                />
                Faturalı
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={fSwap}
                  onChange={(e) => setFSwap(e.target.checked)}
                />
                Takas
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={fFeatured}
                  onChange={(e) => setFFeatured(e.target.checked)}
                />
                Plus öncelik
              </label>
              <label className="flex items-center gap-2 font-semibold text-amber-200">
                <input
                  type="checkbox"
                  checked={kvkkAccepted}
                  onChange={(e) => setKvkkAccepted(e.target.checked)}
                />
                KVKK onaylıyorum
              </label>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={saveDraft}
                  className="rounded-xl border border-violet-500/40 px-3 py-2 text-xs"
                >
                  {draftSavedAt ? `Taslak: ${draftSavedAt}` : "Taslak Kaydet"}
                </button>
                <button
                  type="button"
                  onClick={clearDraftStorage}
                  className="rounded-xl border border-white/15 px-3 py-2 text-xs text-slate-300"
                >
                  Taslağı Temizle
                </button>
              </div>
              <button
                type="submit"
                disabled={submitting || photoBusy}
                className="rounded-xl bg-violet-600 px-5 py-2 text-sm font-bold text-white hover:bg-violet-500 disabled:opacity-50"
              >
                {submitting ? "Kaydediliyor..." : "Yayınla"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Giriş Modalı */}
      {modal === "auth" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={handleAuthSubmit}
            className="w-full max-w-sm rounded-2xl border border-violet-500/40 bg-[#130d29] p-6 text-white shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">Giriş Yap</h2>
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
            <input
              type="email"
              required
              value={authEmail}
              onChange={(e) => setAuthEmail(e.target.value)}
              placeholder="E-posta"
              className="mb-3 w-full rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm text-white"
            />
            <input
              type="password"
              required
              value={authPassword}
              onChange={(e) => setAuthPassword(e.target.value)}
              placeholder="Şifre"
              className="mb-4 w-full rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm text-white"
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-violet-600 py-2.5 text-sm font-bold text-white hover:bg-violet-500 disabled:opacity-50"
            >
              {submitting ? "Giriş yapılıyor..." : "Giriş"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}