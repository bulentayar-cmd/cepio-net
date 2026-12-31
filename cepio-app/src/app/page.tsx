"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

type Category = "plus" | "phone" | "tablet" | "accessory" | "repair";
type SortKey = "newest" | "price_asc" | "price_desc";
type ModalMode = "create" | "detail" | "auth" | "wholesale_login" | null;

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
  has_invoice?: boolean | null;
  status?: string | null;
  user_id?: string | null;
  created_at?: string;
}

interface DetailMessage {
  id: string;
  sender: string;
  body: string;
  created_at: string;
}

const CATEGORY_LABELS: Record<string, string> = {
  plus: "Plus Öne Çıkanlar",
  phone: "Telefon",
  telefon: "Telefon",
  tablet: "Tablet",
  accessory: "Aksesuar",
  aksesuar: "Aksesuar",
  repair: "Teknik Servis",
};

const DRAFT_STORAGE_KEY = "cepio_retail_draft_v3";

function normalizeCategory(raw?: string | null): Category | "lot" {
  const v = (raw || "").toLowerCase().trim();
  if (v === "lot" || v === "toptan") return "lot";
  if (v === "plus") return "plus";
  if (v === "tablet") return "tablet";
  if (v === "accessory" || v === "aksesuar") return "accessory";
  if (v === "repair") return "repair";
  return "phone";
}

export default function HomePage() {
  const router = useRouter();

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);

  // Sol panel perakende filtreleri
  const [activeTab, setActiveTab] = useState<"all" | Category>("all");
  const [selectedBrandKey, setSelectedBrandKey] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState<SortKey>("newest");
  const [onlyZeroCondition, setOnlyZeroCondition] = useState(false);

  // Modal ve form state'leri
  const [modal, setModal] = useState<ModalMode>(null);
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [detailImageIdx, setDetailImageIdx] = useState(0);
  const [messages, setMessages] = useState<DetailMessage[]>([]);
  const [msgInput, setMsgInput] = useState("");
  const [msgSending, setMsgSending] = useState(false);
  const [msgFeedback, setMsgFeedback] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);

  // Perakende ilan formu
  const [fCat, setFCat] = useState<Category>("phone");
  const [fBrand, setFBrand] = useState("");
  const [fModel, setFModel] = useState("");
  const [fPrice, setFPrice] = useState("");
  const [fBattery, setFBattery] = useState("");
  const [fStorage, setFStorage] = useState("");
  const [fCondition, setFCondition] = useState("İkinci El - Temiz");
  const [fWarranty, setFWarranty] = useState("Yok");
  const [fCity, setFCity] = useState("İstanbul");
  const [fDistrict, setFDistrict] = useState("Kadıköy");
  const [fPhone, setFPhone] = useState("");
  const [fDesc, setFDesc] = useState("");
  const [fImages, setFImages] = useState<string[]>([]);
  const [fSwap, setFSwap] = useState(false);
  const [fFeatured, setFFeatured] = useState(false);
  const [kvkkAccepted, setKvkkAccepted] = useState(false);

  // Perakende giriş formu
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");

  // Toptan (B2B) ayrı giriş ekranı
  const [b2bEmail, setB2bEmail] = useState("");
  const [b2bPassword, setB2bPassword] = useState("");
  const [b2bError, setB2bError] = useState<string | null>(null);
  const [b2bLoading, setB2bLoading] = useState(false);

  const fetchRetailListings = useCallback(async () => {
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

      const retailOnly = ((data as Listing[]) ?? []).filter((item) => {
        const cat = normalizeCategory(item.category);
        return !item.is_wholesale && cat !== "lot";
      });
      setListings(retailOnly);
    } catch {
      setPageError("İlan verisine bağlanırken beklenmeyen bir hata oluştu.");
      setListings([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetchRetailListings();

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
  }, [fetchRetailListings]);

  const openDetailModal = async (item: Listing) => {
    setSelectedListing(item);
    setDetailImageIdx(0);
    setMsgFeedback(null);
    setMsgInput("");
    setModal("detail");

    const { data, error } = await supabase
      .from("listing_messages")
      .select("id, sender_email, message, created_at")
      .eq("listing_id", item.id)
      .order("created_at", { ascending: true });

    if (!error && data) {
      setMessages(
        data.map((m) => ({
          id: String(m.id),
          sender: m.sender_email || "Kullanıcı",
          body: m.message,
          created_at: m.created_at,
        }))
      );
    } else {
      setMessages([]);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedListing) return;
    const text = msgInput.trim();
    if (!text) return;

    setMsgSending(true);
    setMsgFeedback(null);
    try {
      const senderLabel = currentUser?.email || "Misafir Alıcı";
      const { data, error } = await supabase
        .from("listing_messages")
        .insert({
          listing_id: selectedListing.id,
          sender_id: currentUser?.id ?? null,
          sender_email: senderLabel,
          message: text,
        })
        .select("id, sender_email, message, created_at")
        .single();

      if (error) {
        setMessages((prev) => [
          ...prev,
          {
            id: `local-${Date.now()}`,
            sender: senderLabel,
            body: text,
            created_at: new Date().toISOString(),
          },
        ]);
        setMsgFeedback(
          "Mesaj ekrana eklendi (listing_messages tablosu henüz aktif değil)."
        );
      } else if (data) {
        setMessages((prev) => [
          ...prev,
          {
            id: String(data.id),
            sender: data.sender_email || senderLabel,
            body: data.message,
            created_at: data.created_at,
          },
        ]);
        setMsgFeedback("Mesaj satıcıya iletildi.");
      }
      setMsgInput("");
    } finally {
      setMsgSending(false);
    }
  };

  const handleWholesaleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setB2bError(null);
    setB2bLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: b2bEmail.trim(),
        password: b2bPassword,
      });
      if (error || !data.user) {
        setB2bError(error?.message || "Kullanıcı adı veya şifre hatalı.");
        return;
      }
      setB2bPassword("");
      setModal(null);
      router.push("/toptan");
    } finally {
      setB2bLoading(false);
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
    setFBrand("");
    setFModel("");
    setFPrice("");
    setFBattery("");
    setFStorage("");
    setFCondition("İkinci El - Temiz");
    setFWarranty("Yok");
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
  }, []);

  const openCreateModal = useCallback(() => {
    setFormError(null);
    resetForm();
    try {
      const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
      if (raw) {
        const d = JSON.parse(raw) as Partial<{
          fCat: Category;
          fBrand: string;
          fModel: string;
          fPrice: string;
          fBattery: string;
          fStorage: string;
          fCondition: string;
          fWarranty: string;
          fCity: string;
          fDistrict: string;
          fPhone: string;
          fDesc: string;
          fSwap: boolean;
          fFeatured: boolean;
        }>;
        if (d.fCat) setFCat(d.fCat);
        if (d.fBrand) setFBrand(d.fBrand);
        if (d.fModel) setFModel(d.fModel);
        if (d.fPrice) setFPrice(d.fPrice);
        if (d.fBattery) setFBattery(d.fBattery);
        if (d.fStorage) setFStorage(d.fStorage);
        if (d.fCondition) setFCondition(d.fCondition);
        if (d.fWarranty) setFWarranty(d.fWarranty);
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
          fBrand,
          fModel,
          fPrice,
          fBattery,
          fStorage,
          fCondition,
          fWarranty,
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
        const { data: pub } = supabase.storage
          .from("listings")
          .getPublicUrl(safeName);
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
        storage: fStorage.trim() || null,
        condition: fCondition,
        warranty: fWarranty,
        city: fCity.trim() || "İstanbul",
        district: fDistrict.trim() || "Kadıköy",
        phone: fPhone.trim() || null,
        description: fDesc.trim(),
        images: fImages,
        swap_allowed: fSwap,
        is_featured: fFeatured,
        is_wholesale: false,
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
      const cat = normalizeCategory(item.category);
      if (cat === "lot" || item.is_wholesale) return false;

      if (activeTab === "plus" && !item.is_featured) return false;
      if (activeTab !== "all" && activeTab !== "plus" && cat !== activeTab)
        return false;
      if (onlyZeroCondition && item.condition !== "Sıfır / Kapalı Kutu")
        return false;
      if (
        selectedBrandKey !== "all" &&
        (item.brand || "").toLowerCase() !== selectedBrandKey.toLowerCase()
      ) {
        return false;
      }
      if (city && !(item.city || "").toLowerCase().includes(city.toLowerCase()))
        return false;
      if (
        district &&
        !(item.district || "").toLowerCase().includes(district.toLowerCase())
      )
        return false;
      if (minP !== null && Number.isFinite(minP) && item.price < minP)
        return false;
      if (maxP !== null && Number.isFinite(maxP) && item.price > maxP)
        return false;

      if (q) {
        const hay = `${item.title} ${item.brand} ${item.model} ${item.city} ${item.district} ${item.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sort === "price_asc") return a.price - b.price;
      if (sort === "price_desc") return b.price - a.price;
      return Number(Boolean(b.is_featured)) - Number(Boolean(a.is_featured));
    });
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
    <div className="min-h-screen flex flex-col bg-[#070514] text-slate-100">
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
            <span className="hidden sm:inline text-xs font-medium text-slate-400">
              Onaylı Perakende Vitrin
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setB2bError(null);
                setB2bEmail("");
                setB2bPassword("");
                setModal("wholesale_login");
              }}
              className="rounded-lg border border-amber-400/60 bg-amber-500/15 px-3.5 py-2 text-sm font-bold text-amber-200 hover:bg-amber-500/25"
            >
              Toptan Ürün
            </button>

            <button
              type="button"
              onClick={openCreateModal}
              className="rounded-lg bg-violet-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-violet-500"
            >
              + İlan Ver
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
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5">
        <section className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-400/35 bg-gradient-to-r from-[#1c103b] via-[#27134e] to-[#170d2e] px-5 py-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
              SPONSORLU REKLAM ALANI
            </p>
            <h1 className="mt-0.5 text-base font-bold text-white">
              Markanız, Teknik Servisiniz veya Kargo Çözümünüz Burada Yer Alsın
            </h1>
            <p className="text-xs text-slate-300">
              Doğrudan aktif perakende ve ikinci el cihaz alıcılarına ulaşın.
            </p>
          </div>
          <a
            href="mailto:reklam@cepio.net"
            className="rounded-lg bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
          >
            Reklam Ver
          </a>
        </section>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[280px_1fr]">
          <aside className="h-fit rounded-2xl border border-violet-500/25 bg-[#120c26] p-4 lg:sticky lg:top-20">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">Filtreler</h2>
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs font-medium text-violet-300 hover:text-violet-200"
              >
                Temizle
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-xs text-slate-300">Arama</label>
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Marka veya model..."
                  className="w-full rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none focus:border-violet-400"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-slate-300">Kategori</label>
                <div className="flex flex-col gap-1.5">
                  {(
                    [
                      ["all", "Tümü"],
                      ["plus", "Plus Öne Çıkanlar"],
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
                      className={`rounded-lg px-3 py-1.5 text-left text-xs font-semibold transition ${
                        activeTab === key
                          ? "bg-violet-600 text-white"
                          : "bg-[#0b071c] text-slate-300 hover:bg-violet-950/60"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs text-slate-300">Marka</label>
                <select
                  value={selectedBrandKey}
                  onChange={(e) => setSelectedBrandKey(e.target.value)}
                  className="w-full rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm text-white"
                >
                  <option value="all">Tüm Markalar</option>
                  {brandOptions.map((b) => (
                    <option key={b.key} value={b.key}>
                      {b.label} ({b.count})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="block text-xs text-slate-300">Konum</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="İl (örn. İstanbul)"
                  className="w-full rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm text-white placeholder:text-slate-500"
                />
                <input
                  type="text"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder="İlçe (örn. Kadıköy)"
                  className="w-full rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm text-white placeholder:text-slate-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-slate-300">
                  Fiyat Aralığı (TL)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    value={minPrice}
                    onChange={(e) => setMinPrice(e.target.value)}
                    placeholder="Min"
                    className="w-full rounded-xl border border-violet-500/30 bg-[#0b071c] px-2.5 py-2 text-sm text-white placeholder:text-slate-500"
                  />
                  <input
                    type="number"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(e.target.value)}
                    placeholder="Max"
                    className="w-full rounded-xl border border-violet-500/30 bg-[#0b071c] px-2.5 py-2 text-sm text-white placeholder:text-slate-500"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs text-slate-300">Sıralama</label>
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as SortKey)}
                  className="w-full rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm text-white"
                >
                  <option value="newest">Öne Çıkan / Yeni</option>
                  <option value="price_asc">Fiyat: Düşükten Yükseğe</option>
                  <option value="price_desc">Fiyat: Yüksekten Düşüğe</option>
                </select>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={onlyZeroCondition}
                  onChange={(e) => setOnlyZeroCondition(e.target.checked)}
                  className="accent-violet-500"
                />
                Sadece sıfır / kapalı kutu
              </label>
            </div>
          </aside>

          <div>
            <div className="mb-3 flex items-center justify-between text-xs text-slate-400">
              <span>Perakende Satış İlanları</span>
              <span>{filteredListings.length} ilan listeleniyor</span>
            </div>

            {pageError && (
              <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm text-rose-200">
                {pageError}
              </div>
            )}

            {loading ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-72 animate-pulse rounded-2xl border border-violet-500/20 bg-[#130e2a]"
                  />
                ))}
              </div>
            ) : filteredListings.length === 0 ? (
              <div className="rounded-2xl border border-violet-500/25 bg-[#130e2a] p-10 text-center">
                <p className="text-slate-300">
                  Seçili filtrelere uygun perakende ilan bulunamadı.
                </p>
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-4 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500"
                >
                  Filtreleri Sıfırla
                </button>
              </div>
            ) : (
              <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {filteredListings.map((item) => {
                  const cat = normalizeCategory(item.category);
                  const cover = item.images?.[0];

                  return (
                    <article
                      key={item.id}
                      onClick={() => void openDetailModal(item)}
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
                        {item.is_featured && (
                          <span className="absolute left-3 top-3 rounded-md bg-violet-600 px-2 py-0.5 text-[11px] font-bold text-white">
                            Plus
                          </span>
                        )}
                      </div>

                      <div className="p-4">
                        <div className="mb-1 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-violet-300">
                          <span>{CATEGORY_LABELS[cat] ?? item.category}</span>
                          <span>{item.condition || "İkinci El"}</span>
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
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {item.city} / {item.district}
                            </p>
                          </div>
                          <span className="rounded-lg border border-violet-500/35 px-2.5 py-1.5 text-xs font-medium text-violet-200">
                            İncele
                          </span>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </section>
            )}
          </div>
        </div>
      </main>

      {/* İncele Detay Modalı (Galeri + Özellikler + Satıcı + Mesaj Kutusu) */}
      {modal === "detail" && selectedListing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-violet-500/40 bg-[#130d29] p-6 text-white shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-violet-300">
                  <span>
                    {CATEGORY_LABELS[selectedListing.category] ??
                      selectedListing.category}
                  </span>
                  <span>•</span>
                  <span>
                    {selectedListing.city} / {selectedListing.district}
                  </span>
                  {selectedListing.is_featured && (
                    <span className="rounded bg-violet-600 px-2 py-0.5 text-[11px] font-bold text-white">
                      Plus
                    </span>
                  )}
                </div>
                <h2 className="mt-1 text-xl font-bold text-white">
                  {selectedListing.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-lg border border-white/20 px-3 py-1.5 text-xs hover:bg-white/10"
              >
                Kapat
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <div className="aspect-[4/3] w-full overflow-hidden rounded-xl border border-violet-500/25 bg-[#090517]">
                  {selectedListing.images?.[detailImageIdx] ? (
                    <img
                      src={selectedListing.images[detailImageIdx]}
                      alt={selectedListing.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-slate-400">
                      Görsel yok
                    </div>
                  )}
                </div>
                {selectedListing.images && selectedListing.images.length > 1 && (
                  <div className="mt-2 flex gap-2 overflow-x-auto">
                    {selectedListing.images.map((img, idx) => (
                      <button
                        key={`${img}-${idx}`}
                        type="button"
                        onClick={() => setDetailImageIdx(idx)}
                        className={`h-14 w-20 shrink-0 overflow-hidden rounded-lg border ${
                          detailImageIdx === idx
                            ? "border-amber-400"
                            : "border-white/15 opacity-70"
                        }`}
                      >
                        <img
                          src={img}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-4">
                <div className="rounded-xl border border-violet-500/25 bg-[#0b071c] p-4">
                  <p className="text-2xl font-extrabold text-amber-300">
                    {Number(selectedListing.price).toLocaleString("tr-TR")} TL
                  </p>
                  <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <dt className="text-slate-400">Marka / Model</dt>
                      <dd className="font-semibold text-white">
                        {selectedListing.brand} {selectedListing.model}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Durum</dt>
                      <dd className="font-semibold text-white">
                        {selectedListing.condition || "Belirtilmemiş"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Pil Sağlığı</dt>
                      <dd className="font-semibold text-white">
                        {selectedListing.battery_health
                          ? `%${selectedListing.battery_health}`
                          : "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Hafıza / Takas</dt>
                      <dd className="font-semibold text-white">
                        {selectedListing.storage || "—"} •{" "}
                        {selectedListing.swap_allowed ? "Takas Var" : "Takas Yok"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Garanti</dt>
                      <dd className="font-semibold text-white">
                        {selectedListing.warranty || "Belirtilmemiş"}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="rounded-xl border border-violet-500/25 bg-[#0b071c] p-4 text-xs">
                  <p className="font-bold text-violet-200">Satıcı Bilgisi</p>
                  <p className="mt-1 text-slate-300">
                    Konum: {selectedListing.city} / {selectedListing.district}
                  </p>
                  <p className="mt-1 text-slate-300">
                    İlan Sahibi:{" "}
                    {selectedListing.user_id
                      ? `Onaylı Üye (${selectedListing.user_id.slice(0, 8)})`
                      : "CEPIO Satıcı"}
                  </p>
                  {selectedListing.phone && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <a
                        href={`tel:${selectedListing.phone}`}
                        className="rounded-lg bg-violet-600 px-3 py-1.5 font-semibold text-white hover:bg-violet-500"
                      >
                        Ara: {selectedListing.phone}
                      </a>
                      <a
                        href={`https://wa.me/${selectedListing.phone.replace(/\D/g, "")}`}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg border border-emerald-400/50 bg-emerald-500/15 px-3 py-1.5 font-semibold text-emerald-200"
                      >
                        WhatsApp
                      </a>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-5 rounded-xl border border-white/10 bg-[#0b071c] p-4">
              <p className="text-xs font-bold text-violet-200">İlan Açıklaması</p>
              <p className="mt-1.5 whitespace-pre-line text-sm text-slate-200">
                {selectedListing.description || "Açıklama girilmemiş."}
              </p>
            </div>

            <div className="mt-5 rounded-xl border border-violet-500/30 bg-[#0b071c] p-4">
              <p className="text-xs font-bold text-amber-300">
                Satıcıya Mesaj Gönder
              </p>
              {msgFeedback && (
                <p className="mt-2 text-xs text-emerald-300">{msgFeedback}</p>
              )}
              <div className="mt-3 max-h-40 space-y-2 overflow-y-auto">
                {messages.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Henüz mesaj yok. Fiyat, takas veya teslimat için ilk mesajı
                    yazabilirsin.
                  </p>
                ) : (
                  messages.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-lg border border-white/10 bg-[#130d29] p-2.5 text-xs"
                    >
                      <div className="flex justify-between text-slate-400">
                        <span className="font-semibold text-violet-200">
                          {m.sender}
                        </span>
                        <span>
                          {new Date(m.created_at).toLocaleTimeString("tr-TR")}
                        </span>
                      </div>
                      <p className="mt-1 text-slate-100">{m.body}</p>
                    </div>
                  ))
                )}
              </div>
              <form onSubmit={handleSendMessage} className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={msgInput}
                  onChange={(e) => setMsgInput(e.target.value)}
                  placeholder="Satıcıya mesaj yazın..."
                  className="flex-1 rounded-xl border border-violet-500/35 bg-[#130d29] px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  disabled={msgSending}
                  className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
                >
                  {msgSending ? "Gönderiliyor..." : "Gönder"}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Toptan (B2B) Giriş Modalı */}
      {modal === "wholesale_login" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-amber-400/40 bg-[#130d29] p-6 text-white shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold text-amber-300">
                Toptan (B2B) Giriş Ekranı
              </h2>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-lg border border-white/20 px-2.5 py-1 text-xs"
              >
                Kapat
              </button>
            </div>
            <p className="mb-4 text-xs text-slate-300">
              Sadece onaylı bayi, mağaza ve toptancı hesapları giriş yaparak
              toptan sayfasına geçebilir.
            </p>

            {b2bError && (
              <div className="mb-3 rounded-lg border border-rose-500/40 bg-rose-950/60 px-3 py-2 text-xs text-rose-200">
                {b2bError}
              </div>
            )}

            <form onSubmit={handleWholesaleLogin} className="space-y-3">
              <input
                type="email"
                required
                value={b2bEmail}
                onChange={(e) => setB2bEmail(e.target.value)}
                placeholder="Onaylı Kullanıcı E-posta"
                className="w-full rounded-xl border border-violet-500/40 bg-[#0b071c] px-3 py-2.5 text-sm text-white outline-none focus:border-amber-400"
              />
              <input
                type="password"
                required
                value={b2bPassword}
                onChange={(e) => setB2bPassword(e.target.value)}
                placeholder="Şifre"
                className="w-full rounded-xl border border-violet-500/40 bg-[#0b071c] px-3 py-2.5 text-sm text-white outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                disabled={b2bLoading}
                className="w-full rounded-xl bg-amber-400 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
              >
                {b2bLoading ? "Giriş yapılıyor..." : "Toptan Sayfasına Git"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Yeni Perakende İlan Modalı */}
      {modal === "create" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={handleCreateSubmit}
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-violet-500/40 bg-[#130d29] p-6 text-white shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">Yeni Perakende İlan</h2>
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

              <input
                type="number"
                value={fBattery}
                onChange={(e) => setFBattery(e.target.value)}
                placeholder="Pil Sağlığı (%)"
                className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
              />

              <input
                type="text"
                value={fStorage}
                onChange={(e) => setFStorage(e.target.value)}
                placeholder="Hafıza (örn. 256 GB)"
                className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
              />

              <select
                value={fCondition}
                onChange={(e) => setFCondition(e.target.value)}
                className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
              >
                <option value="İkinci El - Temiz">İkinci El - Temiz</option>
                <option value="Sıfır / Kapalı Kutu">Sıfır / Kapalı Kutu</option>
                <option value="İkinci El - Kozmetik">İkinci El - Kozmetik</option>
              </select>

              <input
                type="text"
                value={fWarranty}
                onChange={(e) => setFWarranty(e.target.value)}
                placeholder="Garanti (örn. 12 Ay)"
                className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
              />

              <input
                type="text"
                value={fPhone}
                onChange={(e) => setFPhone(e.target.value)}
                placeholder="İletişim Telefon"
                className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm sm:col-span-2"
              />
            </div>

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
              placeholder="Cihaz durumu, kutu/fatura bilgisi..."
              rows={4}
              className="mt-3 w-full rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
            />

            <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-200">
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

      {/* Perakende Giriş Modalı */}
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