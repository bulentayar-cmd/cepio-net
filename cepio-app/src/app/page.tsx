"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

type Category = "plus" | "phone" | "tablet" | "accessory" | "repair";
type SortKey = "newest" | "price_asc" | "price_desc";
type ModalMode = "create" | "detail" | "auth" | null;

interface Listing {
  id: string;
  title: string;
  brand: string;
  model: string;
  category: Category;
  price: number;
  city: string;
  district: string;
  battery_health?: number | null;
  storage?: string | null;
  condition?: string | null;
  warranty?: string | null;
  description: string;
  phone?: string | null;
  images: string[];
  swap_allowed?: boolean;
  is_featured?: boolean;
  status?: string;
  user_id?: string | null;
  created_at?: string;
}

const CATEGORY_LABELS: Record<Category, string> = {
  plus: "Plus Öne Çıkanlar",
  phone: "Telefon",
  tablet: "Tablet",
  accessory: "Aksesuar",
  repair: "Teknik Servis",
};

const DRAFT_STORAGE_KEY = "cepio_listing_draft_v1";

export default function HomePage() {
  // Oturum ve vitrin state'leri
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [canAccessWholesale, setCanAccessWholesale] = useState(false);
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);

  // Filtre ve sıralama state'leri
  const [activeTab, setActiveTab] = useState<"all" | Category>("all");
  const [selectedBrandKey, setSelectedBrandKey] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState<SortKey>("newest");
  const [onlyZeroCondition, setOnlyZeroCondition] = useState(false);

  // Modal ve admin state'leri
  const [modal, setModal] = useState<ModalMode>(null);
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [adminOpen, setAdminOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);

  // İlan formu state'leri
  const [fCat, setFCat] = useState<Category>("phone");
  const [fBrand, setFBrand] = useState("");
  const [fModel, setFModel] = useState("");
  const [fPrice, setFPrice] = useState("");
  const [fBattery, setFBattery] = useState("");
  const [fStorage, setFStorage] = useState("");
  const [fCondition, setFCondition] = useState("İkinci El - Temiz");
  const [fWarranty, setFWarranty] = useState("Yok");
  const [fTurnaround, setFTurnaround] = useState("");
  const [fPartQuality, setFPartQuality] = useState("");
  const [fCity, setFCity] = useState("İstanbul");
  const [fDistrict, setFDistrict] = useState("");
  const [fPhone, setFPhone] = useState("");
  const [fDesc, setFDesc] = useState("");
  const [fImages, setFImages] = useState<string[]>([]);
  const [fSwap, setFSwap] = useState(false);
  const [fFeatured, setFFeatured] = useState(false);
  const [kvkkAccepted, setKvkkAccepted] = useState(false);

  // Auth formu
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");

  const applySessionUser = useCallback(async (user: User | null) => {
    setCurrentUser(user);
    if (!user) {
      setCanAccessWholesale(false);
      return;
    }
    const role =
      (user.app_metadata?.role as string | undefined) ||
      (user.user_metadata?.role as string | undefined);
    setCanAccessWholesale(role === "admin" || role === "wholesale");
  }, []);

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
    void fetchListings();

    const syncSession = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (active) {
          await applySessionUser(data.session?.user ?? null);
        }
      } catch {
        // Oturum okunamazsa anonim vitrin açık kalır
      }
    };
    void syncSession();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!active) return;
        void applySessionUser(session?.user ?? null);
      }
    );

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, [applySessionUser, fetchListings]);

  const resetForm = useCallback((defaultBrand = "", defaultModel = "") => {
    setFCat("phone");
    setFBrand(defaultBrand);
    setFModel(defaultModel);
    setFPrice("");
    setFBattery("");
    setFStorage("");
    setFCondition("İkinci El - Temiz");
    setFWarranty("Yok");
    setFTurnaround("");
    setFPartQuality("");
    setFCity("İstanbul");
    setFDistrict("");
    setFPhone("");
    setFDesc("");
    setFImages([]);
    setFSwap(false);
    setFFeatured(false);
    setKvkkAccepted(false);
    setFormError(null);
    setDraftSavedAt(null);
  }, []);

  const openCreateModal = useCallback(() => {
    setFormError(null);
    try {
      const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
      if (raw) {
        const draft = JSON.parse(raw) as Partial<{
          fCat: Category;
          fBrand: string;
          fModel: string;
          fPrice: string;
          fCity: string;
          fDistrict: string;
          fPhone: string;
          fDesc: string;
        }>;
        if (draft.fCat) setFCat(draft.fCat);
        if (draft.fBrand) setFBrand(draft.fBrand);
        if (draft.fModel) setFModel(draft.fModel);
        if (draft.fPrice) setFPrice(draft.fPrice);
        if (draft.fCity) setFCity(draft.fCity);
        if (draft.fDistrict) setFDistrict(draft.fDistrict);
        if (draft.fPhone) setFPhone(draft.fPhone);
        if (draft.fDesc) setFDesc(draft.fDesc);
      }
    } catch {
      // Taslak okunamazsa boş form açılır
    }
    setModal("create");
  }, []);

  const saveDraft = () => {
    try {
      window.localStorage.setItem(
        DRAFT_STORAGE_KEY,
        JSON.stringify({
          fCat,
          fBrand,
          fModel,
          fPrice,
          fCity,
          fDistrict,
          fPhone,
          fDesc,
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
        const { data: pub } = supabase.storage
          .from("listings")
          .getPublicUrl(safeName);
        if (pub?.publicUrl) {
          uploaded.push(pub.publicUrl);
        }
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
      setFormError("İlan yayınlamak için giriş yapmalısınız.");
      return;
    }
    if (!kvkkAccepted) {
      setFormError("Devam etmek için KVKK aydınlatma metnini onaylayın.");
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
    if (!fDesc.trim() || fDesc.trim().length < 10) {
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
        storage: fStorage.trim() || null,
        condition: fCondition,
        warranty: fWarranty,
        city: fCity.trim() || "İstanbul",
        district: fDistrict.trim() || "Merkez",
        phone: fPhone.trim() || null,
        description: [
          fDesc.trim(),
          fTurnaround.trim() ? `Teslim Süresi: ${fTurnaround.trim()}` : "",
          fPartQuality.trim() ? `Parça Kalitesi: ${fPartQuality.trim()}` : "",
        ]
          .filter(Boolean)
          .join("\n"),
        images: fImages,
        swap_allowed: fSwap,
        is_featured: fFeatured,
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
      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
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
    setAdminOpen(false);
  };

  const clearFilters = () => {
    setActiveTab("all");
    setSelectedBrandKey("all");
    setSearch("");
    setCity("");
    setDistrict("");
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
    return Array.from(map.entries()).map(([key, count]) => ({
      key,
      label: key,
      count,
    }));
  }, [listings]);

  const filteredListings = useMemo(() => {
    const q = search.trim().toLowerCase();
    const minP = minPrice ? Number(minPrice) : null;
    const maxP = maxPrice ? Number(maxPrice) : null;

    const list = listings.filter((item) => {
      if (activeTab === "plus" && !item.is_featured) return false;
      if (
        activeTab !== "all" &&
        activeTab !== "plus" &&
        item.category !== activeTab
      ) {
        return false;
      }
      if (onlyZeroCondition && item.condition !== "Sıfır / Kapalı Kutu") {
        return false;
      }
      if (
        selectedBrandKey !== "all" &&
        item.brand.toLowerCase() !== selectedBrandKey.toLowerCase()
      ) {
        return false;
      }
      if (city && item.city.toLowerCase() !== city.toLowerCase()) return false;
      if (
        district &&
        !item.district.toLowerCase().includes(district.toLowerCase())
      ) {
        return false;
      }
      if (minP !== null && Number.isFinite(minP) && item.price < minP) {
        return false;
      }
      if (maxP !== null && Number.isFinite(maxP) && item.price > maxP) {
        return false;
      }
      if (q) {
        const hay =
          `${item.title} ${item.brand} ${item.model} ${item.city} ${item.district} ${item.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sort === "price_asc") {
      return [...list].sort((a, b) => a.price - b.price);
    }
    if (sort === "price_desc") {
      return [...list].sort((a, b) => b.price - a.price);
    }
    return list;
  }, [
    listings,
    activeTab,
    onlyZeroCondition,
    selectedBrandKey,
    city,
    district,
    minPrice,
    maxPrice,
    search,
    sort,
  ]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <button
            type="button"
            onClick={clearFilters}
            className="text-left text-xl font-bold tracking-tight text-slate-900"
          >
            CEPIO
          </button>

          <div className="flex flex-1 items-center gap-2 max-w-xl">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Model, marka veya ilçe ara..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openCreateModal}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              İlan Ver
            </button>

            {currentUser ? (
              <>
                {canAccessWholesale && (
                  <button
                    type="button"
                    onClick={() => setAdminOpen((v) => !v)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-100"
                  >
                    Panel
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 hover:bg-slate-100"
                >
                  Çıkış
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setFormError(null);
                  setModal("auth");
                }}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-100"
              >
                Giriş
              </button>
            )}
          </div>
        </div>

        <nav className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-4 pb-3">
          {(
            [
              ["all", "Tümü"],
              ["plus", CATEGORY_LABELS.plus],
              ["phone", CATEGORY_LABELS.phone],
              ["tablet", CATEGORY_LABELS.tablet],
              ["accessory", CATEGORY_LABELS.accessory],
              ["repair", CATEGORY_LABELS.repair],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium ${
                activeTab === key
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">
        <section className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <select
            value={selectedBrandKey}
            onChange={(e) => setSelectedBrandKey(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
            placeholder="Şehir"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />

          <input
            type="number"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            placeholder="Min TL"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />

          <input
            type="number"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            placeholder="Max TL"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="newest">En Yeni</option>
            <option value="price_asc">Fiyat: Düşükten Yükseğe</option>
            <option value="price_desc">Fiyat: Yüksekten Düşüğe</option>
          </select>
        </section>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={onlyZeroCondition}
              onChange={(e) => setOnlyZeroCondition(e.target.checked)}
            />
            Sadece sıfır / kapalı kutu
          </label>
          <span>{filteredListings.length} ilan bulundu</span>
        </div>

        {pageError && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {pageError}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white"
              />
            ))}
          </div>
        ) : filteredListings.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
            <p className="text-slate-600">Filtrelere uygun ilan bulunamadı.</p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-4 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50"
            >
              Filtreleri Temizle
            </button>
          </div>
        ) : (
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {filteredListings.map((item) => (
              <article
                key={item.id}
                onClick={() => {
                  setSelectedListing(item);
                  setModal("detail");
                }}
                className="cursor-pointer overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:border-slate-400"
              >
                <div className="aspect-[4/3] w-full bg-slate-100">
                  {item.images?.[0] ? (
                    <img
                      src={item.images[0]}
                      alt={item.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-slate-400">
                      Görsel yok
                    </div>
                  )}
                </div>
                <div className="p-4">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-500">
                      {CATEGORY_LABELS[item.category] ?? item.category}
                    </span>
                    {item.is_featured && (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-800">
                        Plus
                      </span>
                    )}
                  </div>
                  <h2 className="line-clamp-1 font-semibold text-slate-900">
                    {item.title}
                  </h2>
                  <p className="mt-1 text-base font-bold text-slate-900">
                    {Number(item.price).toLocaleString("tr-TR")} TL
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {item.city} / {item.district}
                  </p>
                </div>
              </article>
            ))}
          </section>
        )}

        {adminOpen && canAccessWholesale && (
          <section className="mt-8 rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-base font-semibold">Yönetim Özeti</h2>
            <p className="mt-1 text-sm text-slate-600">
              Toplam kayıtlı ilan: {listings.length}
            </p>
          </section>
        )}
      </main>

      {modal === "detail" && selectedListing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold">{selectedListing.title}</h2>
                <p className="text-sm text-slate-500">
                  {selectedListing.city} / {selectedListing.district}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-lg border px-2.5 py-1 text-sm"
              >
                Kapat
              </button>
            </div>
            <p className="mt-4 text-xl font-bold">
              {Number(selectedListing.price).toLocaleString("tr-TR")} TL
            </p>
            <p className="mt-3 whitespace-pre-line text-sm text-slate-700">
              {selectedListing.description}
            </p>
          </div>
        </div>
      )}

      {modal === "create" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleCreateSubmit}
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">Yeni İlan</h2>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-lg border px-2.5 py-1 text-sm"
              >
                Kapat
              </button>
            </div>

            {formError && (
              <div className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <select
                value={fCat}
                onChange={(e) => setFCat(e.target.value as Category)}
                className="rounded-lg border px-3 py-2 text-sm"
              >
                {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>

              <input
                type="number"
                value={fPrice}
                onChange={(e) => setFPrice(e.target.value)}
                placeholder="Fiyat (TL)"
                className="rounded-lg border px-3 py-2 text-sm"
              />

              <input
                type="text"
                value={fBrand}
                onChange={(e) => setFBrand(e.target.value)}
                placeholder="Marka"
                className="rounded-lg border px-3 py-2 text-sm"
              />

              <input
                type="text"
                value={fModel}
                onChange={(e) => setFModel(e.target.value)}
                placeholder="Model"
                className="rounded-lg border px-3 py-2 text-sm"
              />

              <input
                type="text"
                value={fCity}
                onChange={(e) => setFCity(e.target.value)}
                placeholder="Şehir"
                className="rounded-lg border px-3 py-2 text-sm"
              />

              <input
                type="text"
                value={fDistrict}
                onChange={(e) => setFDistrict(e.target.value)}
                placeholder="İlçe"
                className="rounded-lg border px-3 py-2 text-sm"
              />

              <input
                type="number"
                value={fBattery}
                onChange={(e) => setFBattery(e.target.value)}
                placeholder="Pil Sağlığı (%)"
                className="rounded-lg border px-3 py-2 text-sm"
              />

              <input
                type="text"
                value={fPhone}
                onChange={(e) => setFPhone(e.target.value)}
                placeholder="Telefon"
                className="rounded-lg border px-3 py-2 text-sm"
              />
            </div>

            <div className="mt-3">
              <input
                type="file"
                accept="image/*"
                multiple
                disabled={photoBusy}
                onChange={handlePhotoUpload}
                className="text-sm"
              />
            </div>

            <textarea
              value={fDesc}
              onChange={(e) => setFDesc(e.target.value)}
              placeholder="Cihaz durumu, kutu/fatura bilgisi..."
              rows={4}
              className="mt-3 w-full rounded-lg border px-3 py-2 text-sm"
            />

            <div className="mt-3 flex flex-wrap gap-4 text-sm">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={fSwap}
                  onChange={(e) => setFSwap(e.target.checked)}
                />
                Takas var
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={fFeatured}
                  onChange={(e) => setFFeatured(e.target.checked)}
                />
                Plus vitrin
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={kvkkAccepted}
                  onChange={(e) => setKvkkAccepted(e.target.checked)}
                />
                KVKK onaylıyorum
              </label>
            </div>

            <div className="mt-5 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={saveDraft}
                className="rounded-lg border px-3 py-2 text-sm"
              >
                {draftSavedAt ? `Taslak: ${draftSavedAt}` : "Taslak Kaydet"}
              </button>
              <button
                type="submit"
                disabled={submitting || photoBusy}
                className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                {submitting ? "Kaydediliyor..." : "Yayınla"}
              </button>
            </div>
          </form>
        </div>
      )}

      {modal === "auth" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleAuthSubmit}
            className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">Giriş Yap</h2>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-lg border px-2.5 py-1 text-sm"
              >
                Kapat
              </button>
            </div>
            {formError && (
              <div className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                {formError}
              </div>
            )}
            <input
              type="email"
              required
              value={authEmail}
              onChange={(e) => setAuthEmail(e.target.value)}
              placeholder="E-posta"
              className="mb-3 w-full rounded-lg border px-3 py-2 text-sm"
            />
            <input
              type="password"
              required
              value={authPassword}
              onChange={(e) => setAuthPassword(e.target.value)}
              placeholder="Şifre"
              className="mb-4 w-full rounded-lg border px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-slate-900 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {submitting ? "Giriş yapılıyor..." : "Giriş"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}