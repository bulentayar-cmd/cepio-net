"use client";

import CompareModal from "@/components/CompareModal";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import {
  BRAND_CATALOG,
  CATEGORY_OPTIONS,
  CITY_OPTIONS,
  CONDITION_OPTIONS,
  DISTRICT_CATALOG,
  MODEL_CATALOG,
  normalizeCategory,
  validateImageFile,
} from "@/lib/catalog";
import { buildAuthCallbackUrl, getPostAuthRedirect } from "@/lib/authRedirect";
import SupplierPrefsModal from "@/components/SupplierPrefsModal";
import TrustBadgesCard, {
  TRUST_BADGE_OPTIONS,
  type TrustBadgeKey,
  encodeDescriptionWithBadges,
  decodeDescriptionWithBadges,
} from "@/components/TrustBadgesCard";
import CompareTray from "@/components/CompareTray";
import { getDeviceSpec, type DeviceSpec } from "@/data/deviceSpecs";

type ListingStatus = "pending" | "approved" | "rejected" | "sold";
type MainTab = "all" | "phone" | "tablet" | "wearable" | "accessory";
type ModalMode = null | "auth" | "create" | "detail" | "b2b" | "prefs";
type AuthTab = "login" | "register" | "reset";

interface ListingItem {
  id: string;
  user_id?: string | null;
  title?: string | null;
  category?: string | null;
  brand?: string | null;
  model?: string | null;
  storage?: string | null;
  color?: string | null;
  condition?: string | null;
  battery_health?: number | null;
  price?: number | null;
  city?: string | null;
  district?: string | null;
  description?: string | null;
  seller_name?: string | null;
  seller_phone?: string | null;
  images?: string[] | null;
  status?: ListingStatus | string | null;
  created_at?: string | null;
}
  // is_urgent Supabase tarafinda opsiyonel kolon

interface ListingFormState {
  title: string;
  category: string;
  brand: string;
  model: string;
  storage: string;
  color: string;
  condition: string;
  batteryHealth: string;
  price: string;
  city: string;
  district: string;
  description: string;
  sellerName: string;
  sellerPhone: string;
}

const FALLBACK_BUCKETS = ["listings", "listing-images", "public"];

const INITIAL_FORM: ListingFormState = {
  title: "",
  category: "Telefon",
  brand: "Apple",
  model: "iPhone 15 Pro",
  storage: "256 GB",
  color: "",
  condition: "İkinci El - Çok İyi",
  batteryHealth: "92",
  price: "",
  city: "İstanbul",
  district: "Kadıköy",
  description: "",
  sellerName: "",
  sellerPhone: "",
};

const TAB_ITEMS: Array<{ key: MainTab; label: string }> = [
  { key: "all", label: "Tüm İlanlar" },
  { key: "phone", label: "Telefon" },
  { key: "tablet", label: "Tablet" },
  { key: "wearable", label: "Giyilebilir Teknoloji" },
  { key: "accessory", label: "Aksesuar" },
];

const LABEL_CLASS = "mb-1 block text-xs font-bold text-slate-800";
const INPUT_CLASS =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-violet-600";

function formatPriceTRY(value?: number | null): string {
  if (typeof value !== "number" || Number.isNaN(value) || value <= 0) {
    return "Fiyat Sorunuz";
  }
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
    maximumFractionDigits: 0,
  }).format(value);
}

function getCategoryBucket(category?: string | null): MainTab {
  const norm = normalizeCategory(category || "").toLowerCase();
  if (norm.includes("tablet")) return "tablet";
  if (norm.includes("giyilebilir") || norm.includes("saat") || norm.includes("wearable")) {
    return "wearable";
  }
  if (norm.includes("aksesuar") || norm.includes("accessory")) return "accessory";
  return "phone";
}

function mapUploadError(message?: string): string {
  const lower = (message || "").toLowerCase();
  if (lower.includes("bucket") || lower.includes("not found")) {
    return "Depolama alanı (listings bucket) bulunamadı; Supabase Storage ayarını kontrol edin.";
  }
  if (lower.includes("row-level security") || lower.includes("policy")) {
    return "Fotoğraf yükleme yetkisi reddedildi; oturum ve Storage politikalarını kontrol edin.";
  }
  return message || "Fotoğraf yüklenemedi.";
}


function ListingCategoryPlaceholder({ category, title }: { category?: string | null; title?: string | null }) {
  const hay = `${category ?? ""} ${title ?? ""}`.toLowerCase();

  const isAudio =
    hay.includes("kulaklık") ||
    hay.includes("kulaklik") ||
    hay.includes("airpods") ||
    hay.includes("buds") ||
    hay.includes("aksesuar") ||
    hay.includes("headphone");

  const isWatch =
    hay.includes("saat") ||
    hay.includes("watch") ||
    hay.includes("bileklik") ||
    hay.includes("giyilebilir");

  const isTablet = hay.includes("tablet") || hay.includes("ipad") || hay.includes("pad");

  if (isAudio) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-violet-50 to-slate-100 text-violet-500">
        <svg className="h-9 w-9 opacity-85" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 13a8 8 0 0 1 16 0v4a2 2 0 0 1-2 2h-1.5v-6H20M4 13v4a2 2 0 0 0 2 2h1.5v-6H4" />
        </svg>
        <span className="text-[11px] font-extrabold tracking-tight text-violet-900/65">Aksesuar</span>
      </div>
    );
  }

  if (isWatch) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-violet-50 to-slate-100 text-violet-500">
        <svg className="h-9 w-9 opacity-85" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6}>
          <rect x="7" y="6.5" width="10" height="11" rx="2.5" />
          <path strokeLinecap="round" d="M9.5 6.5V3.5h5v3M9.5 17.5v3h5v-3M12 10v2.5l1.5 1" />
        </svg>
        <span className="text-[11px] font-extrabold tracking-tight text-violet-900/65">Giyilebilir</span>
      </div>
    );
  }

  if (isTablet) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-violet-50 to-slate-100 text-violet-500">
        <svg className="h-9 w-9 opacity-85" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6}>
          <rect x="4" y="3" width="16" height="18" rx="2" />
          <circle cx="12" cy="18" r="0.8" fill="currentColor" />
        </svg>
        <span className="text-[11px] font-extrabold tracking-tight text-violet-900/65">Tablet</span>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-violet-50 to-slate-100 text-violet-500">
      <svg className="h-9 w-9 opacity-85" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6}>
        <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
        <path strokeLinecap="round" d="M10 18.5h4" />
      </svg>
      <span className="text-[11px] font-extrabold tracking-tight text-violet-900/65">Telefon</span>
    </div>
  );
}

export default function CepioHomePage() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [listings, setListings] = useState<ListingItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [toast, setToast] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<MainTab>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedBrand, setSelectedBrand] = useState<string>("all");
  const [selectedCity, setSelectedCity] = useState<string>("all");
  const [selectedDistrict, setSelectedDistrict] = useState<string>("all");
  const [minPrice, setMinPrice] = useState<string>("");
  const [maxPrice, setMaxPrice] = useState<string>("");
  const [mobileFilterOpen, setMobileFilterOpen] = useState<boolean>(false);

  const [modal, setModal] = useState<ModalMode>(null);
  const [pendingCreateAfterAuth, setPendingCreateAfterAuth] = useState<boolean>(false);
  const [selectedListing, setSelectedListing] = useState<ListingItem | null>(null);

  // Auth state
  const [authTab, setAuthTab] = useState<AuthTab>("login");
  const [authEmail, setAuthEmail] = useState<string>("");
  const [authPassword, setAuthPassword] = useState<string>("");
  const [showAuthPassword, setShowAuthPassword] = useState<boolean>(false);
  const [authBusy, setAuthBusy] = useState<boolean>(false);
  const [authMessage, setAuthMessage] = useState<string | null>(null);

  // B2B quick login state
  const [b2bEmail, setB2bEmail] = useState<string>("");
  const [b2bPassword, setB2bPassword] = useState<string>("");
  const [showB2bPass, setShowB2bPass] = useState<boolean>(false);
  const [b2bBusy, setB2bBusy] = useState<boolean>(false);
  const [b2bError, setB2bError] = useState<string | null>(null);

  // Create listing state
  const [form, setForm] = useState<ListingFormState>(INITIAL_FORM);
  const [batteryCustomMode, setBatteryCustomMode] = useState(false);
  const [colorCustomMode, setColorCustomMode] = useState(false);
  const [trustBadges, setTrustBadges] = useState<TrustBadgeKey[]>([]);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareModalOpen, setCompareModalOpen] = useState(false);
  
  const resolvedCompareSpecs = useMemo(() => {
    const mapById = new Map<string, DeviceSpec>();
    for (const item of listings) {
      const spec = getDeviceSpec(item.brand, item.model);
      if (spec) mapById.set(spec.id, spec);
    }
    const dict = MODEL_CATALOG || {};
    for (const [brand, models] of Object.entries(dict)) {
      for (const model of models) {
        const spec = getDeviceSpec(brand, model);
        if (spec) mapById.set(spec.id, spec);
      }
    }
    return compareIds
      .map((id) => mapById.get(id))
      .filter((item): item is DeviceSpec => Boolean(item));
  }, [compareIds, listings]);
const [customModelMode, setCustomModelMode] = useState<boolean>(false);
  const [customDistrictMode, setCustomDistrictMode] = useState<boolean>(false);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [formBusy, setFormBusy] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  const resultsRef = useRef<HTMLDivElement | null>(null);



  const showToast = useCallback((msg: string) => {

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("cepio_compare_ids");
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        setCompareIds(parsed.filter((x): x is string => typeof x === "string").slice(0, 3));
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const setCompareIds = useCallback((next: string[]) => {
    const trimmed = next.slice(0, 3);
    setCompareIds(trimmed);
    try {
      window.localStorage.setItem("cepio_compare_ids", JSON.stringify(trimmed));
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleCompareSpec = useCallback(
    (spec: DeviceSpec) => {
      if (compareIds.includes(spec.id)) {
        setCompareIds(compareIds.filter((id) => id !== spec.id));
        showToast(`${spec.brand} ${spec.model} kıyas listesinden çıkarıldı.`);
        return;
      }
      if (compareIds.length >= 3) {
        showToast("En fazla 3 cihaz kıyaslayabilirsiniz; listeden bir cihaz çıkarın.");
        return;
      }
      setCompareIds([...compareIds, spec.id]);
      showToast(`${spec.brand} ${spec.model} kıyas listesine eklendi.`);
    },
    [compareIds, setCompareIds, showToast]
  );

  const compareTraySpecs = useMemo(() => {
    const mapById = new Map<string, DeviceSpec>();
    for (const item of listings) {
      const spec = getDeviceSpec(item.brand, item.model);
      if (spec) mapById.set(spec.id, spec);
    }
    const dict = MODEL_CATALOG || {};
    for (const [brand, models] of Object.entries(dict)) {
      for (const model of models) {
        const spec = getDeviceSpec(brand, model);
        if (spec) mapById.set(spec.id, spec);
      }
    }
    return compareIds
      .map((id) => mapById.get(id))
      .filter((item): item is DeviceSpec => Boolean(item));
  }, [compareIds, listings]);
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const fetchListings = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("listings")
        .select("*")
        .eq("status", "approved")
        .order("created_at", { ascending: false })
        .limit(120);

      if (error) {
        const fallback = await supabase
          .from("listings")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(120);
        if (!fallback.error && Array.isArray(fallback.data)) {
          setListings(fallback.data as ListingItem[]);
        } else {
          showToast("İlanlar yüklenirken bir sorun oluştu.");
        }
      } else {
        setListings((data || []) as ListingItem[]);
      }
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void fetchListings();

    supabase.auth.getUser().then(({ data }) => {
      setCurrentUser(data.user ?? null);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setCurrentUser(session?.user ?? null);
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, [fetchListings]);

  const brandOptions = useMemo(() => {
    const set = new Set<string>(BRAND_CATALOG || ["Apple", "Samsung", "Xiaomi", "Redmi", "POCO"]);
    listings.forEach((item) => {
      if (item.brand) set.add(item.brand);
    });
    return Array.from(set);
  }, [listings]);

  const modelOptionsForForm = useMemo(() => {
    const dict = MODEL_CATALOG || {};
    return dict[form.brand] || ["Diğer Model"];
  }, [form.brand]);

  const districtOptionsForForm = useMemo(() => {
    const dict = DISTRICT_CATALOG || {};
    return dict[form.city] || ["Merkez"];
  }, [form.city]);

  const filterDistrictOptions = useMemo(() => {
    if (selectedCity === "all") return [];
    const dict = DISTRICT_CATALOG || {};
    const fromCatalog = dict[selectedCity] || [];
    const fromListings = listings
      .filter((x) => x.city === selectedCity && x.district)
      .map((x) => x.district as string);
    return Array.from(new Set([...fromCatalog, ...fromListings]));
  }, [selectedCity, listings]);

  const filteredListings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const minVal = minPrice ? Number(minPrice) : null;
    const maxVal = maxPrice ? Number(maxPrice) : null;

    return listings.filter((item) => {
      if (activeTab !== "all" && getCategoryBucket(item.category) !== activeTab) {
        return false;
      }
      if (selectedBrand !== "all" && (item.brand || "") !== selectedBrand) {
        return false;
      }
      if (selectedCity !== "all" && (item.city || "") !== selectedCity) {
        return false;
      }
      if (selectedDistrict !== "all" && (item.district || "") !== selectedDistrict) {
        return false;
      }
      if (typeof minVal === "number" && !Number.isNaN(minVal) && minVal > 0) {
        if ((item.price || 0) < minVal) return false;
      }
      if (typeof maxVal === "number" && !Number.isNaN(maxVal) && maxVal > 0) {
        if ((item.price || 0) > maxVal) return false;
      }
      if (q) {
        const hay = [
          item.title,
          item.brand,
          item.model,
          item.storage,
          item.city,
          item.district,
          item.description,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    listings,
    activeTab,
    selectedBrand,
    selectedCity,
    selectedDistrict,
    minPrice,
    maxPrice,
    searchQuery,
  ]);
  const orderedListings = useMemo(() => [...filteredListings].sort((a: any, b: any) => Number(Boolean(b?.is_urgent)) - Number(Boolean(a?.is_urgent))), [filteredListings]);

  const resetCreateForm = useCallback(() => {
    const defaultCity = "İstanbul";
    const defaultBrand = "Apple";
    const defaultModel = MODEL_CATALOG?.[defaultBrand]?.[0] || "iPhone 15 Pro";
    const defaultDistrict = DISTRICT_CATALOG?.[defaultCity]?.[0] || "Kadıköy";
    setForm({
      ...INITIAL_FORM,
      brand: defaultBrand,
      model: defaultModel,
      city: defaultCity,
      district: defaultDistrict,
      sellerName: currentUser?.user_metadata?.full_name || "",
    });
    setCustomModelMode(false);
    setCustomDistrictMode(false);
    setImageFiles([]);
    setFormError(null);
  }, [currentUser]);

  const handleOpenCreateListing = useCallback(() => {
    if (!currentUser) {
      setPendingCreateAfterAuth(true);
      setAuthTab("login");
      setAuthMessage("İlan vermek için önce giriş yapın; giriş sonrası ilan sayfasına geçeceksiniz.");
      setModal("auth");
      return;
    }
    resetCreateForm();
    setModal("create");
  }, [currentUser, resetCreateForm]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthMessage(null);

    try {
      const email = authEmail.trim();
      if (!email) {
        setAuthMessage("E-posta adresi zorunludur.");
        return;
      }

      if (authTab === "reset") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: buildAuthCallbackUrl("/"),
        });
        if (error) {
          setAuthMessage(error.message);
        } else {
          setAuthMessage("Şifre sıfırlama bağlantısı e-posta adresinize gönderildi.");
        }
        return;
      }

      if (authTab === "register") {
        const { error } = await supabase.auth.signUp({
          email,
          password: authPassword,
          options: { emailRedirectTo: buildAuthCallbackUrl("/") },
        });
        if (error) {
          setAuthMessage(error.message);
        } else {
          setAuthMessage("Kayıt oluşturuldu. E-posta doğrulamasından sonra giriş yapabilirsiniz.");
        }
        return;
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password: authPassword,
      });
      if (error) {
        setAuthMessage(error.message);
        return;
      }

      setCurrentUser(data.user ?? null);
      const nextRoute = getPostAuthRedirect("/");
      const shouldOpenCreate = pendingCreateAfterAuth;
      setPendingCreateAfterAuth(false);

      if (shouldOpenCreate) {
        resetCreateForm();
        setModal("create");
      } else if (nextRoute && nextRoute !== "/") {
        window.location.href = nextRoute;
      } else {
        setModal(null);
      }
      showToast("Giriş başarılı.");
    } finally {
      setAuthBusy(false);
    }
  };

  const handleB2bLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setB2bBusy(true);
    setB2bError(null);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: b2bEmail.trim(),
        password: b2bPassword,
      });
      if (error) {
        setB2bError(error.message);
        return;
      }
      setModal(null);
      window.location.href = "/toptan";
    } finally {
      setB2bBusy(false);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setCurrentUser(null);
    showToast("Çıkış yapıldı.");
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 5);
    for (const f of files) {
      const err = validateImageFile(f);
      if (err) {
        setFormError(err);
        return;
      }
    }
    setFormError(null);
    setImageFiles(files);
  };

  const uploadImages = async (userId: string): Promise<string[]> => {
    const uploadedUrls: string[] = [];
    for (const file of imageFiles) {
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
      const filePath = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      let uploaded = false;
      let lastError = "";

      for (const bucket of FALLBACK_BUCKETS) {
        const { error } = await supabase.storage.from(bucket).upload(filePath, file, {
          cacheControl: "3600",
          upsert: false,
        });
        if (!error) {
          const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);
          if (data?.publicUrl) uploadedUrls.push(data.publicUrl);
          uploaded = true;
          break;
        }
        lastError = error.message;
      }

      if (!uploaded) {
        throw new Error(mapUploadError(lastError));
      }
    }
    return uploadedUrls;
  };

  const handleCreateListingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!currentUser) {
      setPendingCreateAfterAuth(true);
      setAuthTab("login");
      setAuthMessage("İlan yayınlamak için önce giriş yapmalısınız.");
      setModal("auth");
      return;
    }

    const numericPrice = Number(form.price.replace(/[^\d]/g, ""));
    if (!numericPrice || numericPrice <= 0) {
      setFormError("Geçerli bir satış fiyatı girin.");
      return;
    }

    setFormBusy(true);
    try {
      const images = imageFiles.length > 0 ? await uploadImages(currentUser.id) : [];
      const computedTitle =
        form.title.trim() || `${form.brand} ${form.model} ${form.storage}`.trim();

      const payload = {
        user_id: currentUser.id,
        title: computedTitle,
        category: normalizeCategory(form.category),
        brand: form.brand.trim(),
        model: form.model.trim(),
        storage: form.storage.trim() || null,
        color: (form.color || "Belirtilmedi").trim() || "Belirtilmedi",
        condition: form.condition,
        battery_health: form.batteryHealth ? Number(form.batteryHealth) : null,
        price: numericPrice,
        city: form.city.trim(),
        district: form.district.trim(),
        description: encodeDescriptionWithBadges(form.description, trustBadges) || `${form.brand} ${form.model} - ${form.condition}`.trim(),
        seller_name: form.sellerName.trim() || currentUser.email || "Satıcı",
        seller_phone: form.sellerPhone.trim() || null,
        images,
        status: "pending" as ListingStatus,
      };

      const { data: insertedRow, error } = await supabase.from("listings").insert(payload).select("id, status").maybeSingle();
      if (!error) {
        console.log("PENDING_INSERT_OK", insertedRow);
        showToast("İlanınız alındı. Yönetici onayının ardından vitrinde yayınlanacaktır.");
      }
      if (error) {
        setFormError(error.message);
        return;
      }

      setModal(null);
      resetCreateForm();
      showToast("İlanınız alındı; onay sonrası vitrinde yayınlanacaktır.");
      void fetchListings();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "İlan kaydedilemedi.";
      setFormError(mapUploadError(msg));
    } finally {
      setFormBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7FB] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-violet-300 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="rounded-xl bg-violet-950 px-3 py-1.5 text-sm font-black tracking-wide text-white"
            >
              cepio.net
            </Link>
            <span className="hidden whitespace-nowrap text-xs font-extrabold text-slate-700 md:inline">
              CEPİO İkinci El &amp; Sıfır Teknoloji Vitrini
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/toptan"
              className="whitespace-nowrap rounded-xl border border-violet-300 bg-violet-50 px-3 py-2 text-xs font-extrabold text-violet-900 hover:bg-violet-100"
            >
              Toptan B2B
            </Link>
            <button
              type="button"
              onClick={handleOpenCreateListing}
              className="rounded-xl bg-violet-700 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-violet-600"
            >
              ÜCRETSİZ İLAN VER
            </button>
            {currentUser ? (
              <>
                <button
                  type="button"
                  onClick={() => setModal("prefs")}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
                >
                  Eşleşme
                </button>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
                >
                  Çıkış
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setPendingCreateAfterAuth(false);
                  setAuthTab("login");
                  setAuthMessage(null);
                  setModal("auth");
                }}
                className="rounded-xl border border-violet-300 bg-violet-50 px-3 py-2 text-xs font-extrabold text-violet-900 hover:bg-violet-100"
              >
                Giriş Yap
              </button>
            )}
          </div>
        </div>
      </header>

      <section className="border-b border-violet-200 bg-gradient-to-r from-violet-950 via-violet-900 to-indigo-900 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4">
          <div className="flex items-center gap-3">
            <span className="rounded-md bg-white/15 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-300">
              Reklam Alanı
            </span>
            <p className="text-xs font-semibold text-violet-100">
              Sponsorlu banner ve marka yerleştirme için kiralık vitrin bandı.
            </p>
          </div>
          <Link
            href="/iletisim"
            className="shrink-0 rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-white/20"
          >
            Reklam Al
          </Link>
        </div>
      </section>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5">
        <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            {TAB_ITEMS.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={
                  activeTab === key
                    ? "rounded-xl bg-violet-700 px-3.5 py-2 text-xs font-extrabold text-white"
                    : "rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100"
                }
              >
                {label}
              </button>
            ))}
          
            <Link
              href="/karsilastir"
              className="whitespace-nowrap rounded-xl border border-violet-300 bg-violet-50 px-3.5 py-2 text-xs font-extrabold text-violet-900 hover:bg-violet-100"
            >
              ÜRÜN KARŞILAŞTIRMA
            </Link>
          </div>

          <div className="flex w-full gap-2 lg:w-auto">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Model, marka veya ilçe ara..."
              className={`${INPUT_CLASS} lg:w-72`}
            />
            <button
              type="button"
              onClick={() => {
                setMobileFilterOpen((prev) => !prev);
                resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
              }}
              className="shrink-0 rounded-xl border border-violet-300 bg-white px-3.5 py-2 text-xs font-extrabold text-violet-900 hover:bg-violet-50"
            >
              Detaylı Arama
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[260px_1fr]">
          <aside
            className={`${
              mobileFilterOpen ? "block" : "hidden"
            } lg:block h-fit space-y-4 rounded-2xl border border-slate-300 bg-white p-4 shadow-sm lg:sticky lg:top-20`}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black text-slate-900">Filtreler</h2>
              <button
                type="button"
                onClick={() => {
                  setSelectedBrand("all");
                  setSelectedCity("all");
                  setSelectedDistrict("all");
                  setMinPrice("");
                  setMaxPrice("");
                  setSearchQuery("");
                }}
                className="text-xs font-bold text-violet-700 hover:underline"
              >
                Temizle
              </button>
            </div>

            <div>
              <label className={LABEL_CLASS}>Marka</label>
              <select
                value={selectedBrand}
                onChange={(e) => setSelectedBrand(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="all">Tüm Markalar</option>
                {brandOptions.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={LABEL_CLASS}>İl</label>
              <select
                value={selectedCity}
                onChange={(e) => {
                  setSelectedCity(e.target.value);
                  setSelectedDistrict("all");
                }}
                className={INPUT_CLASS}
              >
                <option value="all">Tüm İller</option>
                {CITY_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={LABEL_CLASS}>İlçe</label>
              <select
                value={selectedDistrict}
                onChange={(e) => setSelectedDistrict(e.target.value)}
                disabled={selectedCity === "all"}
                className={INPUT_CLASS}
              >
                <option value="all">Tüm İlçeler</option>
                {filterDistrictOptions.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={LABEL_CLASS}>Min TL</label>
                <input
                  type="number"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  placeholder="0"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Max TL</label>
                <input
                  type="number"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  placeholder="150000"
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setMobileFilterOpen(false);
                resultsRef.current?.scrollIntoView({ behavior: "smooth" });
              }}
              className="w-full rounded-xl bg-violet-700 py-2.5 text-xs font-extrabold text-white hover:bg-violet-600"
            >
              İlanları Göster ({filteredListings.length})
            </button>
          </aside>

          <section ref={resultsRef} className="space-y-4">
            {loading ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm font-semibold text-slate-600">
                İlanlar yükleniyor...
              </div>
            ) : filteredListings.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm font-semibold text-slate-600">
                Seçilen kriterlere uygun ilan bulunamadı.
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {filteredListings.map((item: ListingItem) => {
                  const titleText =
                    item.title || `${item.brand || ""} ${item.model || ""}`.trim() || "İlan";
                  const coverImage = item.images?.[0] || null;
                  return (
                    <article
                      key={item.id}
                      onClick={() => {
                        setSelectedListing(item);
                        setModal("detail");
                      }}
                      className="cursor-pointer overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-violet-300"
                    >
                      <div className="aspect-[4/3] w-full bg-slate-100">
                        {coverImage ? (
                          <img
                            src={coverImage}
                            alt={titleText}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <ListingCategoryPlaceholder category={item.category} title={item.title} />
                        )}
                      </div>
                      <div className="p-4">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="line-clamp-1 text-sm font-extrabold text-slate-900">
                            {titleText}
                          </h3>
                          <span className="shrink-0 rounded-lg bg-violet-50 px-2 py-0.5 text-[11px] font-bold text-violet-800">
                            {item.condition || "İkinci El"}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-1 text-xs font-medium text-slate-600">
                          {[item.storage, item.battery_health ? `Pil %${item.battery_health}` : null]
                            .filter(Boolean)
                            .join(" • ") || "Detay için tıklayın"}
                        </p>
                        <div className="mt-3 flex items-center justify-between">
                          <span className="text-base font-black text-violet-900">
                            {formatPriceTRY(item.price)}
                          </span>
                          <span className="text-xs font-semibold text-slate-500">
                            {[item.city, item.district].filter(Boolean).join(" / ")}
                          </span>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>

      {toast && (
        <div className="fixed bottom-4 right-4 z-50 rounded-xl bg-slate-900 px-4 py-3 text-xs font-bold text-white shadow-lg">
          {toast}
        </div>
      )}

      {/* Auth Modal */}
      {modal === "auth" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-black text-slate-900">
                {authTab === "login"
                  ? "Giriş Yap"
                  : authTab === "register"
                  ? "Kayıt Ol"
                  : "Şifre Sıfırla"}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setPendingCreateAfterAuth(false);
                  setModal(null);
                }}
                className="text-sm font-bold text-slate-500 hover:text-slate-900"
              >
                Kapat
              </button>
            </div>

            <div className="mb-4 flex gap-2 text-xs font-bold">
              <button
                type="button"
                onClick={() => setAuthTab("login")}
                className={`rounded-lg px-3 py-1.5 ${
                  authTab === "login" ? "bg-violet-700 text-white" : "bg-slate-100 text-slate-700"
                }`}
              >
                Giriş
              </button>
              <button
                type="button"
                onClick={() => setAuthTab("register")}
                className={`rounded-lg px-3 py-1.5 ${
                  authTab === "register"
                    ? "bg-violet-700 text-white"
                    : "bg-slate-100 text-slate-700"
                }`}
              >
                Kayıt Ol
              </button>
              <button
                type="button"
                onClick={() => setAuthTab("reset")}
                className={`rounded-lg px-3 py-1.5 ${
                  authTab === "reset" ? "bg-violet-700 text-white" : "bg-slate-100 text-slate-700"
                }`}
              >
                Şifremi Unuttum
              </button>
            </div>

            <form onSubmit={(e) => void handleAuthSubmit(e)} className="space-y-3">
              <div>
                <label className={LABEL_CLASS}>E-posta</label>
                <input
                  type="email"
                  required
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              {authTab !== "reset" && (
                <div>
                  <label className={LABEL_CLASS}>Şifre</label>
                  <input
                    type={showAuthPassword ? "text" : "password"}
                    required
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    className={INPUT_CLASS}
                  />
                  <button
                    type="button"
                    onClick={() => setShowAuthPassword((v) => !v)}
                    className="mt-1.5 text-xs font-bold text-violet-800 hover:underline"
                  >
                    {showAuthPassword ? "Şifreyi Gizle" : "Şifre Göster"}
                  </button>
                </div>
              )}

              {authMessage && (
                <p className="rounded-xl bg-amber-50 p-2.5 text-xs font-semibold text-amber-900">
                  {authMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="w-full rounded-xl bg-violet-700 py-2.5 text-sm font-extrabold text-white hover:bg-violet-600 disabled:opacity-60"
              >
                {authBusy ? "İşleniyor..." : "Devam Et"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* B2B Login Modal */}
      {modal === "b2b" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-black text-slate-900">Toptan B2B Giriş</h2>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="text-sm font-bold text-slate-500 hover:text-slate-900"
              >
                Kapat
              </button>
            </div>
            <form onSubmit={(e) => void handleB2bLogin(e)} className="space-y-3">
              <div>
                <label className={LABEL_CLASS}>Kurumsal E-posta</label>
                <input
                  type="email"
                  required
                  value={b2bEmail}
                  onChange={(e) => setB2bEmail(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Şifre</label>
                <input
                  type={showB2bPass ? "text" : "password"}
                  required
                  value={b2bPassword}
                  onChange={(e) => setB2bPassword(e.target.value)}
                  className={INPUT_CLASS}
                />
                <button
                  type="button"
                  onClick={() => setShowB2bPass((v) => !v)}
                  className="mt-1.5 text-xs font-bold text-violet-800 hover:underline"
                >
                  {showB2bPass ? "Şifreyi Gizle" : "Şifre Göster"}
                </button>
              </div>
              {b2bError && (
                <p className="rounded-xl bg-rose-50 p-2.5 text-xs font-semibold text-rose-800">
                  {b2bError}
                </p>
              )}
              <button
                type="submit"
                disabled={b2bBusy}
                className="w-full rounded-xl bg-violet-900 py-2.5 text-sm font-extrabold text-white hover:bg-violet-800 disabled:opacity-60"
              >
                {b2bBusy ? "Giriş yapılıyor..." : "Toptan Panele Gir"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Create Listing Modal */}
      {modal === "create" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-black text-slate-900">Yeni Perakende İlan</h2>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="text-sm font-bold text-slate-500 hover:text-slate-900"
              >
                Kapat
              </button>
            </div>

            <form onSubmit={(e) => void handleCreateListingSubmit(e)} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className={LABEL_CLASS}>Kategori</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                    className={INPUT_CLASS}
                  >
                    {CATEGORY_OPTIONS.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={LABEL_CLASS}>Marka</label>
                  <select
                    value={form.brand}
                    onChange={(e) => {
                      const nextBrand = e.target.value;
                      const nextModels = MODEL_CATALOG?.[nextBrand] || [];
                      setForm((f) => ({
                        ...f,
                        brand: nextBrand,
                        model: nextModels[0] || "",
                      }));
                      setCustomModelMode(false);
                    }}
                    className={INPUT_CLASS}
                  >
                    {brandOptions.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={LABEL_CLASS}>Model (Seçmeli)</label>
                  {customModelMode ? (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        required
                        value={form.model}
                        onChange={(e) => setForm((f) => ({ ...f, model: e.target.value }))}
                        placeholder="Model adı yazın"
                        className={INPUT_CLASS}
                      />
                      <button
                        type="button"
                        onClick={() => setCustomModelMode(false)}
                        className="shrink-0 rounded-xl border border-slate-300 px-3 text-xs font-bold"
                      >
                        Liste
                      </button>
                    </div>
                  ) : (
                    <select
                      value={form.model}
                      onChange={(e) => {
                        if (e.target.value === "__custom__") {
                          setCustomModelMode(true);
                          setForm((f) => ({ ...f, model: "" }));
                        } else {
                          setForm((f) => ({ ...f, model: e.target.value }));
                        }
                      }}
                      className={INPUT_CLASS}
                    >
                      {modelOptionsForForm.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                      <option value="__custom__">Listede Yok (Elle Yaz)</option>
                    </select>
                  )}
                </div>

                <div>
                  <label className={LABEL_CLASS}>Durum</label>
                  <select
                    value={form.condition}
                    onChange={(e) => setForm((f) => ({ ...f, condition: e.target.value }))}
                    className={INPUT_CLASS}
                  >
                    {CONDITION_OPTIONS.map((cond) => (
                      <option key={cond} value={cond}>
                        {cond}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={LABEL_CLASS}>İl</label>
                  <select
                    value={form.city}
                    onChange={(e) => {
                      const nextCity = e.target.value;
                      const nextDistricts = DISTRICT_CATALOG?.[nextCity] || [];
                      setForm((f) => ({
                        ...f,
                        city: nextCity,
                        district: nextDistricts[0] || "",
                      }));
                      setCustomDistrictMode(false);
                    }}
                    className={INPUT_CLASS}
                  >
                    {CITY_OPTIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={LABEL_CLASS}>İlçe (Seçmeli)</label>
                  {customDistrictMode ? (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        required
                        value={form.district}
                        onChange={(e) => setForm((f) => ({ ...f, district: e.target.value }))}
                        placeholder="İlçe adı yazın"
                        className={INPUT_CLASS}
                      />
                      <button
                        type="button"
                        onClick={() => setCustomDistrictMode(false)}
                        className="shrink-0 rounded-xl border border-slate-300 px-3 text-xs font-bold"
                      >
                        Liste
                      </button>
                    </div>
                  ) : (
                    <select
                      value={form.district}
                      onChange={(e) => {
                        if (e.target.value === "__custom__") {
                          setCustomDistrictMode(true);
                          setForm((f) => ({ ...f, district: "" }));
                        } else {
                          setForm((f) => ({ ...f, district: e.target.value }));
                        }
                      }}
                      className={INPUT_CLASS}
                    >
                      {districtOptionsForForm.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                      <option value="__custom__">Listede Yok (Elle Yaz)</option>
                    </select>
                  )}
                </div>

                <div>
                  <label className={LABEL_CLASS}>Fiyat (TL)</label>
                  <input
                    type="number"
                    required
                    value={form.price}
                    onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                    placeholder="Örn: 48000"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS}>Hafıza</label>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                  value={
                    !form.storage
                      ? ""
                      : ["64 GB", "128 GB", "256 GB", "512 GB", "1 TB", "2 TB"].includes(String(form.storage))
                        ? String(form.storage)
                        : "custom"
                  }
                  onChange={(e) => {
    const v = e.target.value;
    setForm((f) => ({ ...f, storage: v === "custom" ? "" : v }));
  }}
                  className={INPUT_CLASS}
                >
                  <option value="">Hafıza Seçiniz</option>
                  <option value="64 GB">64 GB</option>
                  <option value="128 GB">128 GB</option>
                  <option value="256 GB">256 GB</option>
                  <option value="512 GB">512 GB</option>
                  <option value="1 TB">1 TB</option>
                  <option value="2 TB">2 TB</option>
                  <option value="custom">Diğer / Özel</option>
                  </select>
                  </div>
                </div>

            <div className="mt-3">
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Batarya (Pil Sağlığı %)
              </label>
              <select
                value={
                  batteryCustomMode ||
                  (form.batteryHealth !== "" &&
                    !["100", "95", "90", "85", "80"].includes(String(form.batteryHealth)))
                    ? "custom"
                    : String(form.batteryHealth ?? "")
                }
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === "custom") {
                    setBatteryCustomMode(true);
                    setForm((f) => ({
                      ...f,
                      batteryHealth: ["100", "95", "90", "85", "80"].includes(String(f.batteryHealth))
                        ? ""
                        : String(f.batteryHealth ?? ""),
                    }));
                  } else {
                    setBatteryCustomMode(false);
                    setForm((f) => ({ ...f, batteryHealth: v }));
                  }
                }}
                className={INPUT_CLASS}
              >
                <option value="">Seçenek seçiniz</option>
                <option value="100">%100 (Sıfır / Yeni)</option>
                <option value="95">%95 - %99</option>
                <option value="90">%90 - %94</option>
                <option value="85">%85 - %89</option>
                <option value="80">%80 - %84</option>
                <option value="custom">Özel Değer</option>
              </select>
              {(batteryCustomMode ||
                (form.batteryHealth !== "" &&
                  !["100", "95", "90", "85", "80"].includes(String(form.batteryHealth)))) && (
                <input
                  type="number"
                  min={1}
                  max={100}
                  autoFocus
                  value={form.batteryHealth ?? ""}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      batteryHealth: e.target.value.replace(/[^0-9]/g, "").slice(0, 3),
                    }))
                  }
                  placeholder="Örn: 88"
                  className={INPUT_CLASS + " mt-2"}
                />
              )}
            </div>
            <div className="mt-3">
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Renk
              </label>
              <select
                value={
                  colorCustomMode ||
                  (form.color &&
                    ![
                      "Siyah",
                      "Beyaz",
                      "Titanyum Doğal",
                      "Çöl Titanyum",
                      "Mavi",
                      "Gece Yarısı",
                      "Yeşil",
                      "Mor",
                    ].includes(form.color))
                    ? "custom"
                    : (form.color ?? "")
                }
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === "custom") {
                    setColorCustomMode(true);
                    setForm((f) => ({ ...f, color: "" }));
                  } else {
                    setColorCustomMode(false);
                    setForm((f) => ({ ...f, color: v }));
                  }
                }}
                className={INPUT_CLASS}
              >
                <option value="">Renk seçiniz</option>
                <option value="Siyah">Siyah</option>
                <option value="Beyaz">Beyaz</option>
                <option value="Titanyum Doğal">Titanyum Doğal</option>
                <option value="Çöl Titanyum">Çöl Titanyum</option>
                <option value="Mavi">Mavi</option>
                <option value="Gece Yarısı">Gece Yarısı</option>
                <option value="Yeşil">Yeşil</option>
                <option value="Mor">Mor</option>
                <option value="custom">Özel Renk Gir...</option>
              </select>
              {(colorCustomMode ||
                (form.color &&
                  ![
                    "Siyah",
                    "Beyaz",
                    "Titanyum Doğal",
                    "Çöl Titanyum",
                    "Mavi",
                    "Gece Yarısı",
                    "Yeşil",
                    "Mor",
                  ].includes(form.color))) && (
                <input
                  type="text"
                  value={form.color ?? ""}
                  onChange={(e) => setForm((f) => ({ ...f, color: e.target.value }))}
                  placeholder="Örn: Çöl Titanyum"
                  className={INPUT_CLASS + " mt-2"}
                />
              )}
            </div>
              </div>

              <div>
                <label className={LABEL_CLASS}>Fotoğraflar (En fazla 5 adet, max 4 MB)</label>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleImageChange}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className={LABEL_CLASS}>Açıklama</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="Cihaz durumu, kutu/fatura bilgisi..."
                  className={INPUT_CLASS}
                />
              </div>

              {formError && (
                <p className="rounded-xl bg-rose-50 p-3 text-xs font-bold text-rose-800">
                  {formError}
                </p>
              )}

              <button
                type="submit"
                disabled={formBusy}
                className="w-full rounded-xl bg-violet-700 py-3 text-sm font-black text-white hover:bg-violet-600 disabled:opacity-60"
              >
                {formBusy ? "Yayınlanıyor..." : "Yayınla"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {modal === "detail" && selectedListing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-black text-slate-900">
                {selectedListing.title ||
                  `${selectedListing.brand || ""} ${selectedListing.model || ""}`.trim()}
              </h2>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="text-sm font-bold text-slate-500 hover:text-slate-900"
              >
                Kapat
              </button>
            </div>
            {selectedListing.images?.[0] && (
              <img
                src={selectedListing.images[0]}
                alt={selectedListing.title || "İlan görseli"}
                className="h-64 w-full rounded-xl object-cover"
              />
            )}
            <div>
              <p className="text-xl font-black text-violet-900">
                {formatPriceTRY(selectedListing.price)}
              </p>
              <p className="mt-1 text-xs font-semibold text-slate-600">
                {[
                  selectedListing.brand,
                  selectedListing.model,
                  selectedListing.storage,
                  selectedListing.condition,
                  selectedListing.city,
                  selectedListing.district,
                ]
                  .filter(Boolean)
                  .join(" • ")}
              </p>
            </div>

            {selectedListing.description && (
              <p className="text-sm text-slate-700">{selectedListing.description}</p>
            )}
          </div>
        </div>
      )}

      {/* Trust & Checklist Preview */}
      {modal === "detail" && selectedListing && (
        <div className="sr-only">
          <TrustBadgesCard badges={decodeDescriptionWithBadges(selectedListing.description).badges} showChecklist />
        </div>
      )}
      <CompareTray
        selectedSpecs={resolvedCompareSpecs}
        onRemove={(id) => setCompareIds(compareIds.filter((x) => x !== id))}
        onClear={() => setCompareIds([])}
      />
      {/* Supplier Prefs Modal */}
      {modal === "prefs" && currentUser && (
        <SupplierPrefsModal
          open={true}
          userId={currentUser.id}
          userEmail={currentUser.email ?? ""}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            showToast("Eşleşme tercihleri kaydedildi.");
          }}
        />
      )}
      <CompareModal open={compareModalOpen} items={resolvedCompareSpecs} onClose={() => setCompareModalOpen(false)} onRemove={(id) => setCompareIds(compareIds.filter((x) => x !== id))} onClear={() => setCompareIds([])} />
    </div>
  );
}