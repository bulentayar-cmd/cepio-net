"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

type Category = "plus" | "phone" | "tablet" | "accessory" | "repair";
type SortKey = "newest" | "price_asc" | "price_desc";
type ModalMode = "create" | "detail" | "auth" | "wholesale_login" | null;

interface Listing {
  id: number | string;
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
  cosmetic_grade?: string | null;
  replaced_parts?: string | null;
  imei_checked?: boolean | null;
  warranty?: string | null;
  description: string;
  phone?: string | null;
  images?: string[] | null;
  swap_allowed?: boolean | null;
  is_featured?: boolean | null;
  is_wholesale?: boolean | null;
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

const BRAND_CATALOG = [
  "Apple",
  "Samsung",
  "Xiaomi",
  "Redmi",
  "POCO",
  "Huawei",
  "Honor",
  "Oppo",
  "Realme",
  "Nothing",
  "Diğer (Elle Yaz)",
];

const CITY_CATALOG = [
  "İstanbul",
  "Ankara",
  "İzmir",
  "Bursa",
  "Antalya",
  "Adana",
  "Konya",
  "Gaziantep",
  "Kocaeli",
  "Diğer (Elle Yaz)",
];

const CATEGORY_LABELS: Record<string, string> = {
  plus: "Plus Öne Çıkanlar",
  phone: "Telefon",
  telefon: "Telefon",
  tablet: "Tablet",
  accessory: "Aksesuar",
  aksesuar: "Aksesuar",
  repair: "Teknik Servis",
};

const DRAFT_STORAGE_KEY = "cepio_retail_draft_v4";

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

  const [activeTab, setActiveTab] = useState<"all" | Category>("all");
  const [selectedBrandKey, setSelectedBrandKey] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState<SortKey>("newest");
  const [onlyZeroCondition, setOnlyZeroCondition] = useState(false);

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

  // Standartlaştırılmış form alanları
  const [fCat, setFCat] = useState<Category>("phone");
  const [fBrandSel, setFBrandSel] = useState("Apple");
  const [fBrandCustom, setFBrandCustom] = useState("");
  const [fModel, setFModel] = useState("");
  const [fPrice, setFPrice] = useState("");
  const [fBattery, setFBattery] = useState("");
  const [fStorage, setFStorage] = useState("128 GB");
  const [fCondition, setFCondition] = useState("İkinci El - Temiz");
  const [fCosmetic, setFCosmetic] = useState("A (Çok Temiz)");
  const [fReplacedParts, setFReplacedParts] = useState("Değişensiz / Orijinal");
  const [fImeiChecked, setFImeiChecked] = useState(true);
  const [fWarranty, setFWarranty] = useState("Yok");
  const [fCitySel, setFCitySel] = useState("İstanbul");
  const [fCityCustom, setFCityCustom] = useState("");
  const [fDistrict, setFDistrict] = useState("Kadıköy");
  const [fPhone, setFPhone] = useState("");
  const [fDesc, setFDesc] = useState("");
  const [fImages, setFImages] = useState<string[]>([]);
  const [fSwap, setFSwap] = useState(false);
  const [fFeatured, setFFeatured] = useState(false);
  const [kvkkAccepted, setKvkkAccepted] = useState(false);

  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");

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
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setCurrentUser(session?.user ?? null);
    });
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
          { id: `local-${Date.now()}`, sender: senderLabel, body: text, created_at: new Date().toISOString() },
        ]);
        setMsgFeedback("Mesaj ekrana eklendi (veritabanı yazma izni bekleniyor).");
      } else if (data) {
        setMessages((prev) => [
          ...prev,
          { id: String(data.id), sender: data.sender_email || senderLabel, body: data.message, created_at: data.created_at },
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

  const resetForm = useCallback(() => {
    setFCat("phone");
    setFBrandSel("Apple");
    setFBrandCustom("");
    setFModel("");
    setFPrice("");
    setFBattery("");
    setFStorage("128 GB");
    setFCondition("İkinci El - Temiz");
    setFCosmetic("A (Çok Temiz)");
    setFReplacedParts("Değişensiz / Orijinal");
    setFImeiChecked(true);
    setFWarranty("Yok");
    setFCitySel("İstanbul");
    setFCityCustom("");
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

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setFormError(null);
    setPhotoBusy(true);
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(files)) {
        if (!file.type.startsWith("image/")) continue;
        const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
        const { error: upErr } = await supabase.storage.from("listings").upload(safeName, file, { upsert: false });
        if (upErr) {
          setFormError(upErr.message || "Fotoğraf yüklenemedi.");
          continue;
        }
        const { data: pub } = supabase.storage.from("listings").getPublicUrl(safeName);
        if (pub?.publicUrl) uploaded.push(pub.publicUrl);
      }
      if (uploaded.length > 0) setFImages((prev) => [...prev, ...uploaded].slice(0, 6));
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
      setFormError("KVKK onay kutusunu işaretleyin.");
      return;
    }
    const finalBrand = fBrandSel === "Diğer (Elle Yaz)" ? fBrandCustom.trim() : fBrandSel;
    const finalCity = fCitySel === "Diğer (Elle Yaz)" ? fCityCustom.trim() : fCitySel;
    if (!finalBrand || !fModel.trim()) {
      setFormError("Marka ve model alanları zorunludur.");
      return;
    }
    const numericPrice = Number(fPrice);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setFormError("Geçerli bir fiyat girin.");
      return;
    }

    setSubmitting(true);
    try {
      const { data, error } = await supabase
        .from("listings")
        .insert({
          title: `${finalBrand} ${fModel.trim()}`,
          brand: finalBrand,
          model: fModel.trim(),
          category: fCat,
          price: numericPrice,
          battery_health: fBattery ? Number(fBattery) : null,
          storage: fStorage.trim() || null,
          condition: fCondition,
          cosmetic_grade: fCosmetic,
          replaced_parts: fReplacedParts,
          imei_checked: fImeiChecked,
          warranty: fWarranty,
          city: finalCity || "İstanbul",
          district: fDistrict.trim() || "Kadıköy",
          phone: fPhone.trim() || null,
          description: fDesc.trim(),
          images: fImages,
          swap_allowed: fSwap,
          is_featured: fFeatured,
          is_wholesale: false,
          status: "pending",
          user_id: currentUser.id,
        })
        .select("*")
        .single();

      if (error) {
        setFormError(error.message || "İlan kaydedilemedi.");
        return;
      }
      if (data) setListings((prev) => [data as Listing, ...prev]);
      try {
        window.localStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {}
      resetForm();
      setModal(null);
    } finally {
      setSubmitting(false);
    }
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
      if (cat === "lot" || item.is_wholesale) return false;
      if (activeTab === "plus" && !item.is_featured) return false;
      if (activeTab !== "all" && activeTab !== "plus" && cat !== activeTab) return false;
      if (onlyZeroCondition && item.condition !== "Sıfır / Kapalı Kutu") return false;
      if (selectedBrandKey !== "all" && (item.brand || "").toLowerCase() !== selectedBrandKey.toLowerCase()) return false;
      if (city && !(item.city || "").toLowerCase().includes(city.toLowerCase())) return false;
      if (district && !(item.district || "").toLowerCase().includes(district.toLowerCase())) return false;
      if (minP !== null && Number.isFinite(minP) && item.price < minP) return false;
      if (maxP !== null && Number.isFinite(maxP) && item.price > maxP) return false;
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
  }, [listings, activeTab, onlyZeroCondition, selectedBrandKey, city, district, minPrice, maxPrice, search, sort]);

  return (
    <div className="min-h-screen flex flex-col bg-[#070514] text-slate-100">
      <header className="sticky top-0 z-30 border-b border-violet-500/20 bg-[#0b071d]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setActiveTab("all");
                setSelectedBrandKey("all");
                setSearch("");
                setCity("");
                setDistrict("");
                setMinPrice("");
                setMaxPrice("");
              }}
              className="rounded-lg bg-violet-600 px-3 py-1.5 text-sm font-extrabold tracking-wide text-white hover:bg-violet-500"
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
                setModal("wholesale_login");
              }}
              className="rounded-lg border border-amber-400/60 bg-amber-500/15 px-3.5 py-2 text-sm font-bold text-amber-200 hover:bg-amber-500/25"
            >
              Toptan Ürün
            </button>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setModal("create");
              }}
              className="rounded-lg bg-violet-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-violet-500"
            >
              + İlan Ver
            </button>
            {currentUser ? (
              <button
                type="button"
                onClick={async () => {
                  await supabase.auth.signOut();
                  setCurrentUser(null);
                }}
                className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-sm text-rose-200"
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
                className="rounded-lg border border-violet-500/40 bg-[#130e2a] px-3 py-2 text-sm font-medium text-slate-200"
              >
                Giriş
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[280px_1fr]">
          <aside className="h-fit rounded-2xl border border-violet-500/25 bg-[#120c26] p-4 lg:sticky lg:top-20 space-y-4">
            <h2 className="text-sm font-bold text-white">Filtreler</h2>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Marka veya model..."
              className="w-full rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm text-white"
            />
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
                  className={`rounded-lg px-3 py-1.5 text-left text-xs font-semibold ${
                    activeTab === key ? "bg-violet-600 text-white" : "bg-[#0b071c] text-slate-300"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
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
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                placeholder="Min TL"
                className="w-full rounded-xl border border-violet-500/30 bg-[#0b071c] px-2.5 py-2 text-sm"
              />
              <input
                type="number"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="Max TL"
                className="w-full rounded-xl border border-violet-500/30 bg-[#0b071c] px-2.5 py-2 text-sm"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={onlyZeroCondition}
                onChange={(e) => setOnlyZeroCondition(e.target.checked)}
              />
              Sadece sıfır / kapalı kutu
            </label>
          </aside>

          <div>
            {pageError && (
              <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm text-rose-200">
                {pageError}
              </div>
            )}
            {loading ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-72 animate-pulse rounded-2xl border border-violet-500/20 bg-[#130e2a]" />
                ))}
              </div>
            ) : filteredListings.length === 0 ? (
              <div className="rounded-2xl border border-violet-500/25 bg-[#130e2a] p-10 text-center text-slate-300">
                Seçili filtrelere uygun perakende ilan bulunamadı.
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
                          <img src={cover} alt={item.title} className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full items-center justify-center text-xs text-slate-400">Görsel yok</div>
                        )}
                        {item.imei_checked && (
                          <span className="absolute right-3 top-3 rounded-md bg-emerald-600/90 px-2 py-0.5 text-[10px] font-bold text-white">
                            IMEI Beyanlı
                          </span>
                        )}
                      </div>
                      <div className="p-4">
                        <div className="mb-1 flex items-center justify-between text-[11px] font-semibold uppercase text-violet-300">
                          <span>{CATEGORY_LABELS[cat] ?? item.category}</span>
                          <span>{item.cosmetic_grade || item.condition || "İkinci El"}</span>
                        </div>
                        <h2 className="line-clamp-1 text-base font-bold text-white">{item.title}</h2>
                        <div className="mt-4 flex items-end justify-between border-t border-violet-500/15 pt-3">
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

      {/* İncele Detay Modalı */}
      {modal === "detail" && selectedListing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-violet-500/40 bg-[#130d29] p-6 text-white shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h2 className="text-xl font-bold">{selectedListing.title}</h2>
                <p className="text-xs text-violet-300">
                  {selectedListing.city} / {selectedListing.district}
                </p>
              </div>
              <button type="button" onClick={() => setModal(null)} className="rounded-lg border border-white/20 px-3 py-1.5 text-xs">
                Kapat
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <div className="aspect-[4/3] w-full overflow-hidden rounded-xl border border-violet-500/25 bg-[#090517]">
                  {selectedListing.images?.[detailImageIdx] ? (
                    <img src={selectedListing.images[detailImageIdx]} alt={selectedListing.title} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-slate-400">Görsel yok</div>
                  )}
                </div>
                {selectedListing.images && selectedListing.images.length > 1 && (
                  <div className="mt-2 flex gap-2 overflow-x-auto">
                    {selectedListing.images.map((img, idx) => (
                      <button key={`${img}-${idx}`} type="button" onClick={() => setDetailImageIdx(idx)} className={`h-14 w-20 shrink-0 overflow-hidden rounded-lg border ${detailImageIdx === idx ? "border-amber-400" : "border-white/15"}`}>
                        <img src={img} alt="" className="h-full w-full object-cover" />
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
                      <dt className="text-slate-400">Kozmetik Derece</dt>
                      <dd className="font-semibold">{selectedListing.cosmetic_grade || "Belirtilmedi"}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Değişen Parça</dt>
                      <dd className="font-semibold">{selectedListing.replaced_parts || "Belirtilmedi"}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Pil Sağlığı</dt>
                      <dd className="font-semibold">{selectedListing.battery_health ? `%${selectedListing.battery_health}` : "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">IMEI Kontrolü</dt>
                      <dd className="font-semibold">{selectedListing.imei_checked ? "Kontrol Edildi" : "Beyan Yok"}</dd>
                    </div>
                  </dl>
                </div>
                {selectedListing.phone && (
                  <div className="flex flex-wrap gap-2">
                    <a href={`tel:${selectedListing.phone}`} className="rounded-lg bg-violet-600 px-3 py-2 text-xs font-bold">
                      Ara: {selectedListing.phone}
                    </a>
                    <a href={`https://wa.me/${selectedListing.phone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer" className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold">
                      WhatsApp
                    </a>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-5 rounded-xl border border-violet-500/30 bg-[#0b071c] p-4">
              <p className="text-xs font-bold text-amber-300">Satıcıya Mesaj Gönder</p>
              {msgFeedback && <p className="mt-2 text-xs text-emerald-300">{msgFeedback}</p>}
              <div className="mt-3 max-h-40 space-y-2 overflow-y-auto">
                {messages.length === 0 ? (
                  <p className="text-xs text-slate-400">Henüz mesaj yok.</p>
                ) : (
                  messages.map((m) => (
                    <div key={m.id} className="rounded-lg border border-white/10 bg-[#130d29] p-2.5 text-xs">
                      <span className="font-semibold text-violet-200">{m.sender}: </span>
                      <span>{m.body}</span>
                    </div>
                  ))
                )}
              </div>
              <form onSubmit={handleSendMessage} className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={msgInput}
                  onChange={(e) => setMsgInput(e.target.value)}
                  placeholder="Mesaj yazın..."
                  className="flex-1 rounded-xl border border-violet-500/35 bg-[#130d29] px-3 py-2 text-sm text-white"
                />
                <button type="submit" disabled={msgSending} className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950">
                  {msgSending ? "..." : "Gönder"}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Yeni Perakende İlan Modalı (Katalog & Ekspertizli) */}
      {modal === "create" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form onSubmit={handleCreateSubmit} className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-violet-500/40 bg-[#130d29] p-6 text-white space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Yeni Perakende İlan</h2>
              <button type="button" onClick={() => setModal(null)} className="rounded border border-white/20 px-2.5 py-1 text-xs">
                Kapat
              </button>
            </div>
            {formError && <div className="rounded-lg bg-rose-950/60 px-3 py-2 text-xs text-rose-200">{formError}</div>}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <select value={fCat} onChange={(e) => setFCat(e.target.value as Category)} className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm">
                <option value="phone">Telefon</option>
                <option value="tablet">Tablet</option>
                <option value="accessory">Aksesuar</option>
                <option value="repair">Teknik Servis</option>
              </select>
              <input type="number" required value={fPrice} onChange={(e) => setFPrice(e.target.value)} placeholder="Fiyat (TL)" className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm" />

              <select value={fBrandSel} onChange={(e) => setFBrandSel(e.target.value)} className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm">
                {BRAND_CATALOG.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
              {fBrandSel === "Diğer (Elle Yaz)" && (
                <input type="text" value={fBrandCustom} onChange={(e) => setFBrandCustom(e.target.value)} placeholder="Marka yazın..." className="rounded-xl border border-amber-400/50 bg-[#0b071c] px-3 py-2 text-sm" />
              )}

              <input type="text" required value={fModel} onChange={(e) => setFModel(e.target.value)} placeholder="Model (örn. iPhone 15 Pro)" className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm" />
              <input type="text" value={fStorage} onChange={(e) => setFStorage(e.target.value)} placeholder="Hafıza" className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm" />

              <select value={fCosmetic} onChange={(e) => setFCosmetic(e.target.value)} className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm">
                <option value="A+ (Kutusundan Çıkmış Gibi)">A+ (Kutusundan Çıkmış Gibi)</option>
                <option value="A (Çok Temiz)">A (Çok Temiz)</option>
                <option value="B (Kılcal Çizikli)">B (Kılcal Çizikli)</option>
                <option value="C (Kozmetik Yıpranmalı)">C (Kozmetik Yıpranmalı)</option>
              </select>
              <select value={fReplacedParts} onChange={(e) => setFReplacedParts(e.target.value)} className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm">
                <option value="Değişensiz / Orijinal">Değişensiz / Orijinal</option>
                <option value="Pil Değişmiş">Pil Değişmiş</option>
                <option value="Ekran Değişmiş">Ekran Değişmiş</option>
                <option value="Birden Fazla Parça Değişmiş">Birden Fazla Parça Değişmiş</option>
              </select>

              <select value={fCitySel} onChange={(e) => setFCitySel(e.target.value)} className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm">
                {CITY_CATALOG.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              {fCitySel === "Diğer (Elle Yaz)" && (
                <input type="text" value={fCityCustom} onChange={(e) => setFCityCustom(e.target.value)} placeholder="İl yazın..." className="rounded-xl border border-amber-400/50 bg-[#0b071c] px-3 py-2 text-sm" />
              )}

              <input type="text" value={fDistrict} onChange={(e) => setFDistrict(e.target.value)} placeholder="İlçe" className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm" />
              <input type="number" value={fBattery} onChange={(e) => setFBattery(e.target.value)} placeholder="Pil Sağlığı (%)" className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm" />
              <input type="text" value={fPhone} onChange={(e) => setFPhone(e.target.value)} placeholder="Telefon" className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm sm:col-span-2" />
            </div>

            <input type="file" accept="image/*" multiple disabled={photoBusy} onChange={handlePhotoUpload} className="text-xs text-slate-300" />
            <textarea rows={3} value={fDesc} onChange={(e) => setFDesc(e.target.value)} placeholder="Açıklama..." className="w-full rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm" />

            <div className="flex flex-wrap gap-4 text-xs">
              <label className="flex items-center gap-2"><input type="checkbox" checked={fImeiChecked} onChange={(e) => setFImeiChecked(e.target.checked)} /> IMEI Kontrol Edildi</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={fSwap} onChange={(e) => setFSwap(e.target.checked)} /> Takas</label>
              <label className="flex items-center gap-2 font-semibold text-amber-200"><input type="checkbox" checked={kvkkAccepted} onChange={(e) => setKvkkAccepted(e.target.checked)} /> KVKK Onaylıyorum</label>
            </div>
            <button type="submit" disabled={submitting || photoBusy} className="w-full rounded-xl bg-violet-600 py-2.5 text-sm font-bold">
              {submitting ? "Kaydediliyor..." : "Yayınla"}
            </button>
          </form>
        </div>
      )}

      {/* Toptan Giriş Modalı */}
      {modal === "wholesale_login" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form onSubmit={handleWholesaleLogin} className="w-full max-w-md space-y-3 rounded-2xl border border-amber-400/40 bg-[#130d29] p-6">
            <div className="flex justify-between">
              <h2 className="text-lg font-bold text-amber-300">Toptan (B2B) Giriş</h2>
              <button type="button" onClick={() => setModal(null)} className="rounded border border-white/20 px-2 py-1 text-xs">Kapat</button>
            </div>
            {b2bError && <p className="text-xs text-rose-300">{b2bError}</p>}
            <input type="email" required value={b2bEmail} onChange={(e) => setB2bEmail(e.target.value)} placeholder="Onaylı E-posta" className="w-full rounded-xl border border-violet-500/40 bg-[#0b071c] px-3 py-2 text-sm" />
            <input type="password" required value={b2bPassword} onChange={(e) => setB2bPassword(e.target.value)} placeholder="Şifre" className="w-full rounded-xl border border-violet-500/40 bg-[#0b071c] px-3 py-2 text-sm" />
            <button type="submit" disabled={b2bLoading} className="w-full rounded-xl bg-amber-400 py-2.5 text-sm font-extrabold text-slate-950">
              {b2bLoading ? "Giriş yapılıyor..." : "Toptan Sayfasına Git"}
            </button>
          </form>
        </div>
      )}

      {/* Perakende Giriş Modalı */}
      {modal === "auth" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSubmitting(true);
              setFormError(null);
              const { error } = await supabase.auth.signInWithPassword({ email: authEmail.trim(), password: authPassword });
              setSubmitting(false);
              if (error) setFormError(error.message);
              else setModal(null);
            }}
            className="w-full max-w-sm space-y-3 rounded-2xl border border-violet-500/40 bg-[#130d29] p-6"
          >
            <div className="flex justify-between">
              <h2 className="text-lg font-bold">Giriş Yap</h2>
              <button type="button" onClick={() => setModal(null)} className="rounded border border-white/20 px-2 py-1 text-xs">Kapat</button>
            </div>
            {formError && <p className="text-xs text-rose-300">{formError}</p>}
            <input type="email" required value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} placeholder="E-posta" className="w-full rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm" />
            <input type="password" required value={authPassword} onChange={(e) => setAuthPassword(e.target.value)} placeholder="Şifre" className="w-full rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm" />
            <button type="submit" disabled={submitting} className="w-full rounded-xl bg-violet-600 py-2.5 text-sm font-bold">Giriş</button>
          </form>
        </div>
      )}
    </div>
  );
}