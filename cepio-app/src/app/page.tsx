"use client";
import { PHONE_BRANDS, PHONE_BRAND_MODELS } from "@/data/phoneCatalog";
import React, { useEffect, useMemo, useState } from "react";
import { CITIES, LOCATIONS } from "@/lib/locations";

type Category = "telefon" | "aksesuar" | "tamir";
type Status = "approved" | "pending" | "rejected";
type AccountType = "bireysel" | "magaza" | "servis";

interface Listing {
  id: number;
  category: Category;
  brand: string;
  model: string;
  price: number;
  city: string;
  district: string;
  seller: string;
  featured: boolean;
  status: Status;
  color: string;
  desc: string;
  images?: string[];
  storage?: string;
  battery?: string;
  condition?: string;
  warranty?: string;
  turnaround?: string;
  partQuality?: string;
  swap?: boolean;
  phone?: string;
}

const INITIAL_LISTINGS: Listing[] = [
  { id: 1001, category: "telefon", brand: "Apple", model: "iPhone 15 Pro", price: 66500, city: "İstanbul", district: "Kadıköy", seller: "Onaylı Mağaza", featured: true, status: "approved", color: "#312e81", desc: "256 GB, pil %94, değişensiz, kutulu TR cihazı.", storage: "256 GB", battery: "%94", condition: "Çok İyi", warranty: "Var" },
  { id: 1002, category: "telefon", brand: "Samsung", model: "Galaxy S24 Ultra", price: 54900, city: "Ankara", district: "Çankaya", seller: "Onaylı Mağaza", featured: true, status: "approved", color: "#4c1d95", desc: "512 GB, kozmetik A sınıfı, faturalı.", storage: "512 GB", battery: "%98", condition: "Sıfır Ayarında", warranty: "Var" },
  { id: 1003, category: "telefon", brand: "Apple", model: "iPhone 14", price: 33200, city: "İzmir", district: "Karşıyaka", seller: "Bireysel", featured: true, status: "approved", color: "#4338ca", desc: "128 GB, pil %88, çiziksiz ekran.", storage: "128 GB", battery: "%88", condition: "İyi", warranty: "Yok" },
  { id: 1004, category: "telefon", brand: "Xiaomi", model: "14 512GB", price: 35800, city: "Bursa", district: "Nilüfer", seller: "Bireysel", featured: false, status: "approved", color: "#6d28d9", desc: "TR kayıtlı, orijinal şarj aletiyle birlikte.", storage: "512 GB", battery: "%95", condition: "Çok İyi", warranty: "Var" },
  { id: 1005, category: "telefon", brand: "Apple", model: "iPhone 13", price: 27400, city: "Antalya", district: "Muratpaşa", seller: "Onaylı Mağaza", featured: true, status: "approved", color: "#3730a3", desc: "128 GB, pil %86, mağaza kontrollü.", storage: "128 GB", battery: "%86", condition: "İyi", warranty: "Yok" },
  { id: 1006, category: "telefon", brand: "Huawei", model: "P60 Pro", price: 29900, city: "Gaziantep", district: "Şehitkamil", seller: "Onaylı Mağaza", featured: false, status: "approved", color: "#5b21b6", desc: "Temiz kullanım, kamera sorunsuz.", storage: "256 GB", battery: "%91", condition: "Çok İyi", warranty: "Yok" },
  { id: 1007, category: "aksesuar", brand: "Apple", model: "MagSafe 20W", price: 1150, city: "İstanbul", district: "Şişli", seller: "Onaylı Mağaza", featured: true, status: "approved", color: "#4338ca", desc: "Orijinal kutulu hızlı şarj adaptörü." },
  { id: 1008, category: "aksesuar", brand: "Spigen", model: "Liquid Kılıf", price: 850, city: "Bursa", district: "Nilüfer", seller: "Onaylı Mağaza", featured: false, status: "approved", color: "#334155", desc: "Sıfır ayarında darbe emici kılıf." },
  { id: 1009, category: "tamir", brand: "Ekran Tamiri", model: "OLED Ekran", price: 4500, city: "İstanbul", district: "Kartal", seller: "Onaylı Servis", featured: true, status: "approved", color: "#6d28d9", desc: "Aynı gün True Tone aktarımlı ekran değişimi." },
  { id: 1010, category: "tamir", brand: "Anakart", model: "Face ID", price: 2800, city: "Antalya", district: "Muratpaşa", seller: "Onaylı Servis", featured: false, status: "approved", color: "#312e81", desc: "Mikro lehimleme ve entegre onarımı." },
  { id: 1011, category: "telefon", brand: "OnePlus", model: "12 256GB", price: 34500, city: "Kocaeli", district: "İzmit", seller: "Bireysel", featured: false, status: "pending", color: "#4c1d95", desc: "Az kullanılmış." },
  { id: 1012, category: "tamir", brand: "Batarya", model: "Pil Değişimi", price: 1650, city: "Mersin", district: "Yenişehir", seller: "Onaylı Servis", featured: false, status: "pending", color: "#5b21b6", desc: "Yüksek kapasite pil yenileme." },
];

const STORAGE_KEY = "cepio_next_state_v2";
const USER_KEY = "cepio_demo_user_v1";
const DRAFT_KEY = "cepio_ilan_draft_v1";
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

function shortTitle(brand: string, model: string) {
  return `${brand} ${model}`.trim().split(/\s+/).slice(0, 3).join(" ");
}

function normalizePhone(input: string) {
  const digits = input.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("90") && digits.length === 12) return `0${digits.slice(2)}`;
  return digits.slice(0, 11);
}

function formatPhone(digits: string) {
  const d = digits.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 4) return d;
  if (d.length <= 7) return `${d.slice(0, 4)} ${d.slice(4)}`;
  if (d.length <= 9) return `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7)}`;
  return `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7, 9)} ${d.slice(9)}`;
}

async function compressImage(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => (typeof reader.result === "string" ? resolve(reader.result) : reject());
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = reject;
    el.src = dataUrl;
  });

  const maxSide = 1200;
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return dataUrl;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.82);
}

export default function HomePage() {
  const defaultBrand = PHONE_BRANDS[0] ?? "Apple";
  const defaultModel = PHONE_BRAND_MODELS[defaultBrand]?.[0] ?? "";

  const [listings, setListings] = useState<Listing[]>(INITIAL_LISTINGS);
  const [activeTab, setActiveTab] = useState<Category>("telefon");
  const [selectedBrand, setSelectedBrand] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"featured" | "priceAsc" | "priceDesc">("featured");
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [showAd, setShowAd] = useState(true);
  const [adminOpen, setAdminOpen] = useState(false);

  const [currentUser, setCurrentUser] = useState<{ name: string; type: AccountType } | null>(null);
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [modal, setModal] = useState<null | "login" | "register" | "ilan" | "paket">(null);
  const [msgText, setMsgText] = useState("");

  // İlan Ver formu
  const [fCat, setFCat] = useState<Category>("telefon");
  const [fBrand, setFBrand] = useState(defaultBrand);
  const [fModel, setFModel] = useState(defaultModel);
  const [fPrice, setFPrice] = useState("");
  const [fCity, setFCity] = useState("İstanbul");
  const [fDistrict, setFDistrict] = useState("Kadıköy");
  const [fStorage, setFStorage] = useState("128 GB");
  const [fBattery, setFBattery] = useState("");
  const [fCondition, setFCondition] = useState("Çok İyi");
  const [fWarranty, setFWarranty] = useState("Yok");
  const [fTurnaround, setFTurnaround] = useState("Aynı gün");
  const [fPartQuality, setFPartQuality] = useState("Orijinal / Onaylı");
  const [fSwap, setFSwap] = useState(false);
  const [fPhone, setFPhone] = useState("");
  const [fDesc, setFDesc] = useState("");
  const [fFeatured, setFFeatured] = useState(false);
  const [fImages, setFImages] = useState<string[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);

  // Giriş / Kayıt formu
  const [authEmail, setAuthEmail] = useState("");
  const [authPass, setAuthPass] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [regName, setRegName] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regCity, setRegCity] = useState("İstanbul");
  const [regDistrict, setRegDistrict] = useState("Kadıköy");
  const [regType, setRegType] = useState<AccountType>("bireysel");
  const [regCompanyTitle, setRegCompanyTitle] = useState("");
  const [regTaxOffice, setRegTaxOffice] = useState("");
  const [regTaxNumber, setRegTaxNumber] = useState("");
  const [regMersis, setRegMersis] = useState("");
  const [regAuthorized, setRegAuthorized] = useState("");
  const [regSpecialty, setRegSpecialty] = useState("Ekran & Batarya Değişimi");
  const [regAddress, setRegAddress] = useState("");
  const [regTerms, setRegTerms] = useState(false);

  const availablePhoneModels = useMemo(
    () => PHONE_BRAND_MODELS[fBrand] ?? ["Diğer"],
    [fBrand]
  );

  function handleFormCategoryChange(nextCat: Category) {
    setFCat(nextCat);
    if (nextCat === "telefon") {
      const b = PHONE_BRANDS[0] ?? "Apple";
      const models = PHONE_BRAND_MODELS[b] ?? ["Diğer"];
      setFBrand(b);
      setFModel(models[0] ?? "");
    } else {
      setFBrand("");
      setFModel("");
    }
  }

  function handleFormBrandChange(nextBrand: string) {
    setFBrand(nextBrand);
    const models = PHONE_BRAND_MODELS[nextBrand] ?? ["Diğer"];
    setFModel(models[0] ?? "");
  }

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setListings(JSON.parse(saved));
      const savedUser = localStorage.getItem(USER_KEY);
      if (savedUser) setCurrentUser(JSON.parse(savedUser));
      const draftRaw = localStorage.getItem(DRAFT_KEY);
      if (draftRaw) {
        const d = JSON.parse(draftRaw);
        if (d.fCat) setFCat(d.fCat);
        if (d.fBrand) setFBrand(d.fBrand);
        if (d.fModel) setFModel(d.fModel);
        if (d.fPrice) setFPrice(d.fPrice);
        if (d.fCity) setFCity(d.fCity);
        if (d.fDistrict) setFDistrict(d.fDistrict);
        if (d.fStorage) setFStorage(d.fStorage);
        if (d.fBattery) setFBattery(d.fBattery);
        if (d.fCondition) setFCondition(d.fCondition);
        if (d.fWarranty) setFWarranty(d.fWarranty);
        if (d.fTurnaround) setFTurnaround(d.fTurnaround);
        if (d.fPartQuality) setFPartQuality(d.fPartQuality);
        if (typeof d.fSwap === "boolean") setFSwap(d.fSwap);
        if (d.fPhone) setFPhone(d.fPhone);
        if (d.fDesc) setFDesc(d.fDesc);
        if (Array.isArray(d.fImages)) setFImages(d.fImages.slice(0, 4));
      }
    } catch {}
    if (new URLSearchParams(window.location.search).get("admin") === "1") {
      setAdminOpen(true);
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(listings));
    } catch {}
  }, [listings]);

  useEffect(() => {
    if (modal !== "ilan") return;
    const hasContent =
      fBrand.trim() || fModel.trim() || fPrice.trim() || fDesc.trim() || fPhone.trim() || fImages.length > 0;
    if (!hasContent) return;
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          fCat,
          fBrand,
          fModel,
          fPrice,
          fCity,
          fDistrict,
          fStorage,
          fBattery,
          fCondition,
          fWarranty,
          fTurnaround,
          fPartQuality,
          fSwap,
          fPhone,
          fDesc,
          fImages,
        })
      );
      setDraftSavedAt(new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }));
    } catch {}
  }, [
    modal,
    fCat,
    fBrand,
    fModel,
    fPrice,
    fCity,
    fDistrict,
    fStorage,
    fBattery,
    fCondition,
    fWarranty,
    fTurnaround,
    fPartQuality,
    fSwap,
    fPhone,
    fDesc,
    fImages,
  ]);

  const approvedInTab = useMemo(
    () => listings.filter((l) => l.status === "approved" && l.category === activeTab),
    [listings, activeTab]
  );

  const brandCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const l of approvedInTab) map[l.brand] = (map[l.brand] || 0) + 1;
    return map;
  }, [approvedInTab]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const minP = Number(minPrice || 0);
    const maxP = Number(maxPrice || Infinity);

    const list = approvedInTab.filter((l) => {
      if (selectedBrand && l.brand !== selectedBrand) return false;
      if (city && l.city !== city) return false;
      if (district && l.district !== district) return false;
      if (l.price < minP || l.price > maxP) return false;
      if (q && !`${l.brand} ${l.model} ${l.city} ${l.district}`.toLowerCase().includes(q)) return false;
      return true;
    });

    if (sort === "featured") list.sort((a, b) => Number(b.featured) - Number(a.featured) || b.id - a.id);
    if (sort === "priceAsc") list.sort((a, b) => a.price - b.price);
    if (sort === "priceDesc") list.sort((a, b) => b.price - a.price);
    return list;
  }, [approvedInTab, selectedBrand, city, district, minPrice, maxPrice, search, sort]);

  const pendingListings = useMemo(() => listings.filter((l) => l.status === "pending"), [listings]);

  function switchTab(tab: Category) {
    setActiveTab(tab);
    setSelectedBrand("");
  }

  function onFilterCityChange(val: string) {
    setCity(val);
    setDistrict("");
  }

  function onFormCityChange(val: string) {
    setFCity(val);
    setFDistrict((LOCATIONS[val] || ["Merkez"])[0]);
  }

  async function handlePhotoSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length === 0) return;

    const remaining = 4 - fImages.length;
    if (remaining <= 0) {
      setFormError("En fazla 4 fotoğraf ekleyebilirsiniz.");
      return;
    }

    setFormError(null);
    setPhotoBusy(true);
    const added: string[] = [];

    try {
      for (const file of files.slice(0, remaining)) {
        if (!file.type.startsWith("image/")) {
          setFormError("Yalnızca görsel dosyaları (JPG, PNG, WEBP) yükleyebilirsiniz.");
          continue;
        }
        if (file.size > MAX_IMAGE_BYTES) {
          setFormError(`"${file.name}" 5 MB sınırını aşıyor.`);
          continue;
        }
        const compressed = await compressImage(file);
        added.push(compressed);
      }
      if (added.length > 0) {
        setFImages((prev) => [...prev, ...added].slice(0, 4));
      }
    } catch {
      setFormError("Fotoğraf işlenirken bir sorun oluştu. Farklı bir görsel deneyin.");
    } finally {
      setPhotoBusy(false);
    }
  }

  function setCoverPhoto(index: number) {
    if (index <= 0 || index >= fImages.length) return;
    setFImages((prev) => {
      const next = [...prev];
      const [picked] = next.splice(index, 1);
      next.unshift(picked);
      return next;
    });
  }

  function movePhoto(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= fImages.length) return;
    setFImages((prev) => {
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function clearDraft() {
    if (fCat === "telefon") {
      setFBrand(defaultBrand);
      setFModel(defaultModel);
    } else {
      setFBrand("");
      setFModel("");
    }
    setFPrice("");
    setFBattery("");
    setFPhone("");
    setFDesc("");
    setFImages([]);
    setFSwap(false);
    setFFeatured(false);
    setFormError(null);
    setDraftSavedAt(null);
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {}
  }

  function resetFilters() {
    setSelectedBrand("");
    setSearch("");
    setCity("");
    setDistrict("");
    setMinPrice("");
    setMaxPrice("");
    setSort("featured");
  }

  function handleCreateListing(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const brand = fBrand.trim();
    const model = fModel.trim();
    const price = Number(fPrice);
    const phoneDigits = normalizePhone(fPhone);
    const batteryNum = Number(fBattery.replace("%", "").trim());

    if (brand.length < 2) {
      setFormError("Marka veya hizmet adı en az 2 karakter olmalıdır.");
      return;
    }
    if (model.length < 2) {
      setFormError("Model veya kısa başlık en az 2 karakter olmalıdır.");
      return;
    }
    if (!Number.isFinite(price) || price < 50) {
      setFormError("Geçerli bir fiyat girin (en az 50 TL).");
      return;
    }
    if (fCat === "telefon" && fBattery.trim() !== "" && (!Number.isFinite(batteryNum) || batteryNum < 1 || batteryNum > 100)) {
      setFormError("Pil sağlığı 1 ile 100 arasında olmalıdır.");
      return;
    }
    if (phoneDigits && !/^05\d{9}$/.test(phoneDigits)) {
      setFormError("İletişim telefonu 05xx xxx xx xx formatında olmalıdır.");
      return;
    }
    if (fDesc.trim().length > 0 && fDesc.trim().length < 10) {
      setFormError("Açıklama yazacaksanız en az 10 karakter girin.");
      return;
    }

    const newItem: Listing = {
      id: Date.now() % 100000,
      category: fCat,
      brand,
      model,
      price: Math.round(price),
      city: fCity,
      district: fDistrict,
      seller: currentUser?.type === "magaza" ? "Onaylı Mağaza" : currentUser?.type === "servis" ? "Onaylı Servis" : "Bireysel",
      featured: false,
      status: "pending",
      color: "#4c1d95",
      desc: fDesc.trim() || "Detaylı bilgi için satıcıya mesaj gönderebilirsiniz.",
      images: fImages,
      storage: fCat === "telefon" ? fStorage : undefined,
      battery: fCat === "telefon" && fBattery.trim() ? `%${batteryNum}` : undefined,
      condition: fCat !== "tamir" ? fCondition : undefined,
      warranty: fCat === "telefon" ? fWarranty : undefined,
      turnaround: fCat === "tamir" ? fTurnaround : undefined,
      partQuality: fCat === "tamir" ? fPartQuality : undefined,
      swap: fCat !== "tamir" ? fSwap : false,
      phone: phoneDigits ? formatPhone(phoneDigits) : undefined,
    };

    setListings((prev) => [newItem, ...prev]);
    clearDraft();
    setModal(null);
    alert(
      fFeatured
        ? "İlanınız onay kuyruğuna alındı. Vitrin/Öne Çıkan talebi için onay sonrası paket ekranını kullanabilirsiniz."
        : "İlanınız onay kuyruğuna alındı. Alt kısımdaki Yönetici Girişi'nden (şifre: cepio) onaylayıp vitrine çıkarabilirsiniz."
    );
  }

  function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    const user = { name: authEmail.split("@")[0] || "Üye", type: "bireysel" as AccountType };
    setCurrentUser(user);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    setAuthEmail("");
    setAuthPass("");
    setModal(null);
  }

  function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    if (!regTerms) {
      alert("Devam etmek için üyelik koşullarını ve KVKK aydınlatma metnini onaylayın.");
      return;
    }
    if ((regType === "magaza" || regType === "servis") && regTaxNumber.replace(/\D/g, "").length < 10) {
      alert("Mağaza ve teknik servis üyeliği için geçerli bir Vergi Numarası (en az 10 hane) girin.");
      return;
    }
    const user = { name: regName.trim() || "Üye", type: regType };
    setCurrentUser(user);
    localStorage.setItem(
      USER_KEY,
      JSON.stringify({
        ...user,
        companyTitle: regCompanyTitle.trim(),
        taxOffice: regTaxOffice.trim(),
        taxNumber: regTaxNumber.trim(),
        mersis: regMersis.trim(),
        authorized: regAuthorized.trim(),
        city: regCity,
        district: regDistrict,
        address: regAddress.trim(),
        specialty: regType === "servis" ? regSpecialty : undefined,
      })
    );
    setRegName("");
    setRegPhone("");
    setRegCompanyTitle("");
    setRegTaxOffice("");
    setRegTaxNumber("");
    setRegMersis("");
    setRegAuthorized("");
    setRegAddress("");
    setAuthEmail("");
    setAuthPass("");
    setRegTerms(false);
    setModal(null);
    alert(
      regType === "bireysel"
        ? "Bireysel hesabınız oluşturuldu."
        : "Kurumsal üyelik başvurunuz alındı. Vergi bilgileriniz kontrol sonrası onaylı rozetle tanımlanacaktır."
    );
  }

  function handleLogout() {
    setCurrentUser(null);
    localStorage.removeItem(USER_KEY);
  }

  function reviewListing(id: number, status: Status) {
    setListings((prev) => prev.map((l) => (l.id === id ? { ...l, status } : l)));
  }

  function openAdminPrompt() {
    if (window.prompt("Yönetici kodu (demo: cepio):") === "cepio") {
      setAdminOpen(true);
    }
  }

  const pageTitles: Record<Category, string> = {
    telefon: "Telefon Vitrini",
    aksesuar: "Aksesuar Vitrini",
    tamir: "Tamir & Teknik Servis Vitrini",
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-indigo-100 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => switchTab("telefon")}
              className="rounded-full bg-gradient-to-br from-[#6366F1] to-[#7C3AED] text-white font-extrabold px-5 py-1.5 text-lg tracking-wide shadow-sm"
            >
              CEPIO
            </button>
            <div className="leading-tight hidden sm:block">
              <div className="text-xs font-bold text-slate-900">Onaylı İkinci El Cep Vitrini</div>
              <div className="text-[11px] text-indigo-600 font-medium">cepio.net</div>
            </div>
          </div>

          <nav className="flex flex-wrap items-center justify-center gap-1.5 text-xs sm:text-sm font-semibold">
            {(["telefon", "aksesuar", "tamir"] as Category[]).map((tab) => (
              <button
                key={tab}
                onClick={() => switchTab(tab)}
                className={`px-3 py-1.5 rounded-lg transition ${
                  activeTab === tab ? "bg-[#6366F1] text-white" : "bg-slate-100 hover:bg-indigo-50 text-slate-700"
                }`}
              >
                {tab === "telefon" ? "Telefonlar" : tab === "aksesuar" ? "Aksesuarlar" : "Tamir / Servis"}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 text-xs font-semibold">
            {currentUser ? (
              <>
                <span className="px-2.5 py-1.5 rounded-lg bg-indigo-50 text-indigo-800 font-bold">{currentUser.name}</span>
                <button onClick={handleLogout} className="px-2 py-1.5 text-slate-500 hover:text-rose-600">Çıkış</button>
              </>
            ) : (
              <>
                <button onClick={() => setModal("login")} className="px-2.5 py-1.5 text-slate-700 hover:text-[#7C3AED]">Giriş Yap</button>
                <span className="text-slate-300">|</span>
                <button onClick={() => setModal("register")} className="px-2.5 py-1.5 text-slate-700 hover:text-[#7C3AED]">Hesap Aç</button>
              </>
            )}
            <button
              onClick={() => {
                setFormError(null);
                setModal("ilan");
              }}
              className="px-3.5 py-2 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-extrabold tracking-wide shadow-sm"
            >
              ÜCRETSİZ İLAN VER
            </button>
          </div>
        </div>
      </header>

      {showAd && (
        <div className="max-w-7xl w-full mx-auto px-4 pt-4">
          <div className="rounded-xl border border-dashed border-indigo-300 bg-gradient-to-r from-[#312E81] via-[#4C1D95] to-[#312E81] text-white px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div>
              <div className="text-[10px] uppercase tracking-widest text-indigo-200 font-bold mb-1">Sponsorlu Reklam Alanı</div>
              <div className="text-base sm:text-lg font-extrabold">Markanız veya Mağazanız Burada Yer Alsın</div>
              <div className="text-xs text-indigo-100/90">81 ilde ikinci el telefon ve teknik servis kitlesine ulaşın.</div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button onClick={() => setModal("paket")} className="px-4 py-2 rounded-lg bg-white text-[#4C1D95] text-xs font-extrabold">Reklam Ver</button>
              <button onClick={() => setShowAd(false)} className="text-[11px] text-indigo-200 hover:text-white underline ml-2">Reklamı Kapat ▲</button>
            </div>
          </div>
        </div>
      )}

      <main className="max-w-7xl w-full mx-auto px-4 py-5 flex-1 flex flex-col md:flex-row items-start">
        <aside className="w-full md:w-64 shrink-0 bg-white border border-slate-200 md:border-y-0 md:border-l-0 md:border-r md:border-slate-300 md:rounded-none md:bg-transparent md:pr-5 md:mr-5 rounded-xl p-4 md:p-0 space-y-4 mb-5 md:mb-0">
          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-600 mb-1.5">Marka / Model Ara</label>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Örn: iPhone 15, S24..."
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#6366F1]"
            />
          </div>

          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-600 mb-1.5">Sıralama</label>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as "featured" | "priceAsc" | "priceDesc")}
              className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm"
            >
              <option value="featured">Vitrin / Öne Çıkan</option>
              <option value="priceAsc">Fiyat: Düşükten Yükseğe</option>
              <option value="priceDesc">Fiyat: Yüksekten Düşüğe</option>
            </select>
          </div>

          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-600 mb-2">Markalar</div>
            <div className="bg-white border border-slate-200 rounded-xl p-2 space-y-1 max-h-60 overflow-y-auto">
              <button
                onClick={() => setSelectedBrand("")}
                className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-sm ${
                  selectedBrand === "" ? "bg-indigo-100 text-[#4C1D95] font-bold" : "text-slate-700 hover:bg-indigo-50/70"
                }`}
              >
                <span>Tümü</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">{approvedInTab.length}</span>
              </button>
              {Object.keys(brandCounts)
                .sort()
                .map((b) => (
                  <button
                    key={b}
                    onClick={() => setSelectedBrand(b)}
                    className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-sm ${
                      selectedBrand === b ? "bg-indigo-100 text-[#4C1D95] font-bold" : "text-slate-700 hover:bg-indigo-50/70"
                    }`}
                  >
                    <span className="truncate">{b}</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">{brandCounts[b]}</span>
                  </button>
                ))}
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-sm font-extrabold text-slate-900 mb-1">İL</label>
              <select value={city} onChange={(e) => onFilterCityChange(e.target.value)} className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm">
                <option value="">Tüm Türkiye (81 İl)</option>
                {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-extrabold text-slate-900 mb-1">İLÇE</label>
              <select value={district} disabled={!city} onChange={(e) => setDistrict(e.target.value)} className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm disabled:bg-slate-200">
                <option value="">Tüm İlçeler</option>
                {(LOCATIONS[city] || []).map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
          </div>

          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-600 mb-1.5">Fiyat Aralığı (TL)</div>
            <div className="grid grid-cols-2 gap-2">
              <input value={minPrice} onChange={(e) => setMinPrice(e.target.value)} type="number" placeholder="Min TL" className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm" />
              <input value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} type="number" placeholder="Max TL" className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm" />
            </div>
          </div>

          <button onClick={resetFilters} className="w-full py-2 text-xs font-bold text-indigo-700 bg-white border border-indigo-200 hover:bg-indigo-50 rounded-lg">
            Filtreleri Sıfırla
          </button>
        </aside>

        <section className="flex-1 w-full space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-extrabold text-slate-900">{pageTitles[activeTab]}</h1>
              <span className="text-[11px] bg-indigo-50 border border-indigo-200 text-indigo-700 px-2 py-0.5 rounded-full font-semibold">
                {filtered.length} ilan
              </span>
            </div>
            <button onClick={() => setModal("paket")} className="text-[11px] font-bold px-2.5 py-1 rounded-md bg-violet-100 text-violet-900 border border-violet-300">
              ★ Vitrine İlan Ver
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
            {filtered.map((item) => (
              <button
                key={item.id}
                onClick={() => setSelectedListing(item)}
                className="group text-left bg-white border border-slate-200 hover:border-[#7C3AED] rounded-lg overflow-hidden transition shadow-sm"
              >
                <div className="h-24 flex items-center justify-center text-white font-bold text-[11px] text-center relative overflow-hidden" style={{ background: item.color }}>
                  {item.featured && (
                    <span className="absolute top-1 left-1 z-10 bg-gradient-to-r from-[#6366F1] to-[#7C3AED] text-white text-[9px] font-extrabold px-1.5 py-0.5 rounded">
                      VİTRİN
                    </span>
                  )}
                  {item.images && item.images.length > 0 ? (
                    <img src={item.images[0]} alt={item.model} className="w-full h-full object-cover" />
                  ) : (
                    <span>{item.brand}</span>
                  )}
                </div>
                <div className="px-2 py-1.5 space-y-0.5">
                  <div className="text-[11px] font-semibold text-slate-800 group-hover:text-[#7C3AED] truncate">{shortTitle(item.brand, item.model)}</div>
                  <div className="text-[11px] font-extrabold text-[#7C3AED]">{item.price.toLocaleString("tr-TR")} TL</div>
                  <div className="text-[10px] text-slate-500 truncate">{item.city}</div>
                </div>
              </button>
            ))}
          </div>
        </section>
      </main>

      {adminOpen && (
        <section className="max-w-7xl w-full mx-auto px-4 pb-8">
          <div className="bg-[#1E1B4B] text-white rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-extrabold">CEPIO Yönetici Onay Paneli</h2>
                <p className="text-xs text-indigo-200">Onaylanan ilan vitrine düşer.</p>
              </div>
              <button onClick={() => setAdminOpen(false)} className="text-xs px-3 py-1.5 rounded-lg bg-indigo-900">Paneli Kapat</button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {pendingListings.length === 0 ? (
                <div className="text-xs text-indigo-200">Bekleyen ilan yok.</div>
              ) : (
                pendingListings.map((p) => (
                  <div key={p.id} className="bg-indigo-950 rounded-lg p-3 flex items-center justify-between gap-3">
                    <div className="text-xs">
                      <div className="font-bold">{p.brand} {p.model} ({p.category})</div>
                      <div className="text-indigo-200">{p.city} / {p.district} • {p.price.toLocaleString("tr-TR")} TL</div>
                    </div>
                    <div className="flex gap-1.5">
                      <button onClick={() => reviewListing(p.id, "approved")} className="px-2.5 py-1 rounded bg-emerald-400 text-slate-950 font-bold text-xs">Onayla</button>
                      <button onClick={() => reviewListing(p.id, "rejected")} className="px-2.5 py-1 rounded bg-rose-500 text-white font-bold text-xs">Reddet</button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      )}

      <footer className="bg-white border-t border-indigo-100 mt-auto">
        <div className="max-w-7xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <div>Cepio, ilanları beyan ve görsel kontrolüyle yayına alır; teslim güvenliği alıcı-satıcı arasındadır.</div>
          <div className="flex items-center gap-4">
            <a href="/kvkk" className="text-slate-500 hover:text-[#7C3AED] underline">KVKK Aydınlatma Metni</a>
            <button onClick={openAdminPrompt} className="text-slate-400 hover:text-[#7C3AED] underline">Yönetici Girişi</button>
          </div>
        </div>
      </footer>

      {selectedListing && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full overflow-hidden shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="h-44 flex items-center justify-center text-white font-extrabold text-xl relative" style={{ background: selectedListing.color }}>
              <button onClick={() => setSelectedListing(null)} className="absolute top-3 right-3 z-10 bg-black/40 text-white w-7 h-7 rounded-full text-xs">✕</button>
              {selectedListing.images && selectedListing.images.length > 0 ? (
                <img src={selectedListing.images[0]} alt={selectedListing.model} className="w-full h-full object-cover" />
              ) : (
                selectedListing.brand
              )}
            </div>
            {selectedListing.images && selectedListing.images.length > 1 && (
              <div className="flex gap-1.5 p-2 bg-slate-100 overflow-x-auto">
                {selectedListing.images.map((src, i) => (
                  <img key={i} src={src} alt="" className="w-12 h-12 rounded object-cover border" />
                ))}
              </div>
            )}
            <div className="p-5 space-y-3">
              <h3 className="font-extrabold text-base">{selectedListing.brand} {selectedListing.model}</h3>
              <div className="text-2xl font-extrabold text-[#7C3AED]">{selectedListing.price.toLocaleString("tr-TR")} TL</div>
              <div className="grid grid-cols-2 gap-2 text-xs bg-indigo-50/60 p-3 rounded-lg border border-indigo-100">
                <div><span className="text-slate-500 block">Konum</span><strong>{selectedListing.city} / {selectedListing.district}</strong></div>
                <div><span className="text-slate-500 block">Satıcı</span><strong>{selectedListing.seller}</strong></div>
                {selectedListing.storage && <div><span className="text-slate-500 block">Hafıza</span><strong>{selectedListing.storage}</strong></div>}
                {selectedListing.battery && <div><span className="text-slate-500 block">Pil Sağlığı</span><strong>{selectedListing.battery}</strong></div>}
                {selectedListing.condition && <div><span className="text-slate-500 block">Kozmetik</span><strong>{selectedListing.condition}</strong></div>}
                {selectedListing.warranty && <div><span className="text-slate-500 block">Garanti / Fatura</span><strong>{selectedListing.warranty}</strong></div>}
                {selectedListing.turnaround && <div><span className="text-slate-500 block">İşlem Süresi</span><strong>{selectedListing.turnaround}</strong></div>}
                {selectedListing.partQuality && <div><span className="text-slate-500 block">Parça Kalitesi</span><strong>{selectedListing.partQuality}</strong></div>}
                {selectedListing.phone && <div className="col-span-2"><span className="text-slate-500 block">Telefon</span><strong>{selectedListing.phone}</strong></div>}
              </div>
              <p className="text-xs text-slate-600">{selectedListing.desc}</p>
              <div className="pt-2 border-t flex gap-2">
                <input value={msgText} onChange={(e) => setMsgText(e.target.value)} placeholder="Satıcıya mesaj yazın..." className="flex-1 border rounded-lg px-3 py-2 text-xs" />
                <button
                  onClick={() => {
                    if (!msgText.trim()) return;
                    setMsgText("");
                    alert("Mesajınız iletildi (Demo).");
                  }}
                  className="px-3.5 py-2 rounded-lg bg-[#6366F1] text-white text-xs font-bold"
                >
                  Gönder
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {modal === "ilan" && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-xl w-full p-5 space-y-3 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-2">
              <div>
                <h3 className="font-extrabold text-base">Ücretsiz İlan Ver</h3>
                <p className="text-[11px] text-slate-500">
                  {draftSavedAt ? `Taslak otomatik kaydedildi (${draftSavedAt})` : "Görseller otomatik sıkıştırılır; ilk kare kapak olur."}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {(fBrand || fModel || fImages.length > 0) && (
                  <button type="button" onClick={clearDraft} className="text-[11px] text-rose-600 hover:underline font-semibold">
                    Temizle
                  </button>
                )}
                <button onClick={() => setModal(null)} className="text-slate-500 font-bold">✕</button>
              </div>
            </div>

            {formError && (
              <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700">
                {formError}
              </div>
            )}

            <form onSubmit={handleCreateListing} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Fotoğraflar (En fazla 4 adet, maks. 5 MB)
                </label>
                <div className="flex flex-wrap gap-2 items-start">
                  {fImages.map((img, i) => (
                    <div key={i} className="w-20 space-y-1">
                      <div className="relative w-20 h-16 rounded-lg overflow-hidden border border-slate-200">
                        <img src={img} alt="" className="w-full h-full object-cover" />
                        {i === 0 && (
                          <span className="absolute bottom-0.5 left-0.5 bg-[#7C3AED] text-white text-[9px] font-extrabold px-1 rounded">
                            KAPAK
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => setFImages((prev) => prev.filter((_, idx) => idx !== i))}
                          className="absolute top-0.5 right-0.5 bg-black/70 text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center"
                        >
                          ✕
                        </button>
                      </div>
                      <div className="flex items-center justify-between text-[10px]">
                        {i > 0 ? (
                          <button type="button" onClick={() => setCoverPhoto(i)} className="text-indigo-700 font-semibold hover:underline">
                            Kapak Yap
                          </button>
                        ) : (
                          <span className="text-slate-400">1. Sıra</span>
                        )}
                        <span className="flex gap-1">
                          <button type="button" disabled={i === 0} onClick={() => movePhoto(i, -1)} className="disabled:opacity-30">◀</button>
                          <button type="button" disabled={i === fImages.length - 1} onClick={() => movePhoto(i, 1)} className="disabled:opacity-30">▶</button>
                        </span>
                      </div>
                    </div>
                  ))}
                  {fImages.length < 4 && (
                    <label className="w-20 h-16 rounded-lg border-2 border-dashed border-indigo-300 bg-indigo-50/50 hover:bg-indigo-50 flex flex-col items-center justify-center cursor-pointer text-[10px] font-bold text-indigo-700 text-center">
                      <span>{photoBusy ? "İşleniyor..." : "+ Foto"}</span>
                      <input type="file" accept="image/*" multiple disabled={photoBusy} onChange={handlePhotoSelect} className="hidden" />
                    </label>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={fCat}
                  onChange={(e) => handleFormCategoryChange(e.target.value as Category)}
                  className="border rounded-lg px-3 py-2"
                >
                  <option value="telefon">Telefon</option>
                  <option value="aksesuar">Aksesuar</option>
                  <option value="tamir">Tamir / Servis</option>
                </select>
                {fCat === "telefon" ? (
                  <select
                    required
                    value={fBrand || PHONE_BRANDS[0]}
                    onChange={(e) => handleFormBrandChange(e.target.value)}
                    className="border rounded-lg px-3 py-2"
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
                    value={fBrand}
                    onChange={(e) => setFBrand(e.target.value)}
                    placeholder={fCat === "tamir" ? "Hizmet Türü (ör: Ekran Tamiri)" : "Marka (ör: Apple, Spigen)"}
                    className="border rounded-lg px-3 py-2"
                  />
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                {fCat === "telefon" ? (
                  <select
                    required
                    value={fModel || availablePhoneModels[0]}
                    onChange={(e) => setFModel(e.target.value)}
                    className="border rounded-lg px-3 py-2"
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
                    value={fModel}
                    onChange={(e) => setFModel(e.target.value)}
                    placeholder={fCat === "tamir" ? "Cihaz / Kısa Başlık" : "Model / Kısa Başlık"}
                    className="border rounded-lg px-3 py-2"
                  />
                )}
                <input
                  required
                  type="number"
                  min={50}
                  step={1}
                  value={fPrice}
                  onChange={(e) => setFPrice(e.target.value)}
                  placeholder="Fiyat (TL)"
                  className="border rounded-lg px-3 py-2"
                />
              </div>

              {fCat === "telefon" && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <select value={fStorage} onChange={(e) => setFStorage(e.target.value)} className="border rounded-lg px-2 py-2 text-xs">
                    <option value="64 GB">64 GB</option>
                    <option value="128 GB">128 GB</option>
                    <option value="256 GB">256 GB</option>
                    <option value="512 GB">512 GB</option>
                    <option value="1 TB">1 TB</option>
                  </select>
                  <input value={fBattery} onChange={(e) => setFBattery(e.target.value)} placeholder="Pil % (ör: 92)" className="border rounded-lg px-2 py-2 text-xs" />
                  <select value={fCondition} onChange={(e) => setFCondition(e.target.value)} className="border rounded-lg px-2 py-2 text-xs">
                    <option value="Sıfır Ayarında">Sıfır Ayarında</option>
                    <option value="Çok İyi">Çok İyi</option>
                    <option value="İyi">İyi</option>
                    <option value="Orta">Orta</option>
                  </select>
                  <select value={fWarranty} onChange={(e) => setFWarranty(e.target.value)} className="border rounded-lg px-2 py-2 text-xs">
                    <option value="Var">Garanti Var</option>
                    <option value="Yok">Garanti Yok</option>
                  </select>
                </div>
              )}

              {fCat === "aksesuar" && (
                <div className="grid grid-cols-2 gap-2">
                  <select value={fCondition} onChange={(e) => setFCondition(e.target.value)} className="border rounded-lg px-3 py-2 text-xs">
                    <option value="Sıfır / Kutulu">Sıfır / Kutulu</option>
                    <option value="Çok İyi">Çok İyi</option>
                    <option value="İyi">İyi</option>
                  </select>
                  <select value={fWarranty} onChange={(e) => setFWarranty(e.target.value)} className="border rounded-lg px-3 py-2 text-xs">
                    <option value="Var">Faturalı / Garantili</option>
                    <option value="Yok">Garanti Beyanı Yok</option>
                  </select>
                </div>
              )}

              {fCat === "tamir" && (
                <div className="grid grid-cols-2 gap-2">
                  <select value={fTurnaround} onChange={(e) => setFTurnaround(e.target.value)} className="border rounded-lg px-3 py-2 text-xs">
                    <option value="Aynı gün">İşlem Süresi: Aynı gün</option>
                    <option value="1-2 iş günü">İşlem Süresi: 1-2 iş günü</option>
                    <option value="3-5 iş günü">İşlem Süresi: 3-5 iş günü</option>
                  </select>
                  <select value={fPartQuality} onChange={(e) => setFPartQuality(e.target.value)} className="border rounded-lg px-3 py-2 text-xs">
                    <option value="Orijinal / Onaylı">Parça: Orijinal / Onaylı</option>
                    <option value="Revize / OLED">Parça: Revize / OLED</option>
                    <option value="Muadil">Parça: Muadil</option>
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <select value={fCity} onChange={(e) => onFormCityChange(e.target.value)} className="border rounded-lg px-3 py-2">
                  {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <select value={fDistrict} onChange={(e) => setFDistrict(e.target.value)} className="border rounded-lg px-3 py-2">
                  {(LOCATIONS[fCity] || ["Merkez"]).map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>

              <div className="space-y-1">
                <input
                  value={fPhone}
                  onChange={(e) => setFPhone(formatPhone(e.target.value))}
                  placeholder="İletişim Telefonu (isteğe bağlı, ör: 05xx xxx xx xx)"
                  className="w-full border rounded-lg px-3 py-2"
                />
                <p className="text-[11px] text-slate-500">
                  Telefon eklerseniz ilan detayında görünür;{" "}
                  <a href="/kvkk" target="_blank" rel="noopener noreferrer" className="underline text-indigo-600">
                    KVKK Aydınlatma Metni
                  </a>{" "}
                  kapsamında paylaşılır.
                </p>
              </div>

              <textarea
                value={fDesc}
                onChange={(e) => setFDesc(e.target.value)}
                rows={3}
                placeholder="Detaylı açıklama (kutu/fatura, değişen parça, çizik durumu...)"
                className="w-full border rounded-lg px-3 py-2"
              />

              <div className="flex flex-col gap-1.5 text-xs text-slate-600">
                {fCat !== "tamir" && (
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={fSwap} onChange={(e) => setFSwap(e.target.checked)} className="accent-[#7C3AED]" />
                    Takas olur
                  </label>
                )}
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={fFeatured} onChange={(e) => setFFeatured(e.target.checked)} className="accent-[#7C3AED]" />
                  Vitrin / Öne Çıkan paket bilgisi istiyorum (onay sonrası ayrı tanımlanır)
                </label>
              </div>

              <button
                type="submit"
                disabled={photoBusy}
                className="w-full py-2.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-60 text-white font-bold"
              >
                {photoBusy ? "Görseller Hazırlanıyor..." : "Onay Kuyruğuna Gönder"}
              </button>
            </form>
          </div>
        </div>
      )}

      {modal === "login" && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-sm w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="font-extrabold text-base">CEPIO’ya Giriş Yap</h3>
              <button onClick={() => setModal(null)} className="text-slate-500 font-bold">✕</button>
            </div>
            <form onSubmit={handleLogin} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">E-posta veya Cep Telefonu</label>
                <input required value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} placeholder="ornek@mail.com" className="w-full border rounded-lg px-3 py-2" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Şifre</label>
                <div className="relative">
                  <input required type={showPass ? "text" : "password"} value={authPass} onChange={(e) => setAuthPass(e.target.value)} placeholder="••••••••" className="w-full border rounded-lg px-3 py-2 pr-14" />
                  <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-2.5 top-2.5 text-[11px] font-bold text-indigo-600">{showPass ? "Gizle" : "Göster"}</button>
                </div>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-600">
                <label className="flex items-center gap-1.5"><input type="checkbox" className="accent-[#7C3AED]" /> Beni hatırla</label>
                <button type="button" onClick={() => alert("Şifre sıfırlama bağlantısı demo modda pasiftir.")} className="text-[#7C3AED] font-semibold">Şifremi unuttum</button>
              </div>
              <button type="submit" className="w-full py-2.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold">Giriş Yap</button>
            </form>
            <div className="text-center text-xs text-slate-500">
              Hesabınız yok mu? <button onClick={() => setModal("register")} className="text-[#7C3AED] font-bold">Ücretsiz Hesap Aç</button>
            </div>
          </div>
        </div>
      )}

      {modal === "register" && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-5 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="font-extrabold text-base">Ücretsiz Hesap Aç</h3>
              <button onClick={() => setModal(null)} className="text-slate-500 font-bold">✕</button>
            </div>
            <form onSubmit={handleRegister} className="space-y-3 text-sm">
              <div className="grid grid-cols-3 gap-1.5 text-xs font-bold">
                {(["bireysel", "magaza", "servis"] as AccountType[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setRegType(t)}
                    className={`py-2 rounded-lg border ${regType === t ? "bg-[#6366F1] text-white border-[#6366F1]" : "bg-slate-50 text-slate-700 border-slate-200"}`}
                  >
                    {t === "bireysel" ? "Bireysel" : t === "magaza" ? "Mağaza" : "Teknik Servis"}
                  </button>
                ))}
              </div>
              <input required value={regName} onChange={(e) => setRegName(e.target.value)} placeholder={regType === "bireysel" ? "Ad Soyad" : "Mağaza / Servis Tabela Adı"} className="w-full border rounded-lg px-3 py-2" />
              {(regType === "magaza" || regType === "servis") && (
                <div className="space-y-2.5 bg-indigo-50/60 border border-indigo-100 rounded-xl p-3">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-700">Kurumsal ve Vergi Bilgileri</div>
                  <input required value={regCompanyTitle} onChange={(e) => setRegCompanyTitle(e.target.value)} placeholder="Firma Resmi Unvanı (Ltd. Şti. / Şahıs Firması)" className="w-full bg-white border rounded-lg px-3 py-2 text-xs" />
                  <div className="grid grid-cols-2 gap-2">
                    <input required value={regTaxOffice} onChange={(e) => setRegTaxOffice(e.target.value)} placeholder="Vergi Dairesi" className="bg-white border rounded-lg px-3 py-2 text-xs" />
                    <input required value={regTaxNumber} onChange={(e) => setRegTaxNumber(e.target.value)} placeholder="Vergi No (10 hane)" maxLength={11} className="bg-white border rounded-lg px-3 py-2 text-xs" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input value={regMersis} onChange={(e) => setRegMersis(e.target.value)} placeholder="MERSİS No (isteğe bağlı)" className="bg-white border rounded-lg px-3 py-2 text-xs" />
                    <input required value={regAuthorized} onChange={(e) => setRegAuthorized(e.target.value)} placeholder="Yetkili Ad Soyad" className="bg-white border rounded-lg px-3 py-2 text-xs" />
                  </div>
                  {regType === "servis" && (
                    <select value={regSpecialty} onChange={(e) => setRegSpecialty(e.target.value)} className="w-full bg-white border rounded-lg px-3 py-2 text-xs">
                      <option value="Ekran & Batarya Değişimi">Uzmanlık: Ekran & Batarya Değişimi</option>
                      <option value="Anakart & Mikro Lehim">Uzmanlık: Anakart & Mikro Lehim</option>
                      <option value="Face ID & Kamera Onarımı">Uzmanlık: Face ID & Kamera Onarımı</option>
                      <option value="Yazılım & Genel Servis">Uzmanlık: Yazılım & Genel Servis</option>
                    </select>
                  )}
                  <textarea required value={regAddress} onChange={(e) => setRegAddress(e.target.value)} rows={2} placeholder="Açık iş yeri adresi (Mahalle, Cadde, No, Kat...)" className="w-full bg-white border rounded-lg px-3 py-2 text-xs" />
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                <input required value={regPhone} onChange={(e) => setRegPhone(e.target.value)} placeholder="Cep Telefonu" className="border rounded-lg px-3 py-2" />
                <select
                  value={regCity}
                  onChange={(e) => {
                    const val = e.target.value;
                    setRegCity(val);
                    setRegDistrict((LOCATIONS[val] || ["Merkez"])[0]);
                  }}
                  className="border rounded-lg px-3 py-2"
                >
                  {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              {(regType === "magaza" || regType === "servis") && (
                <select value={regDistrict} onChange={(e) => setRegDistrict(e.target.value)} className="w-full border rounded-lg px-3 py-2">
                  {(LOCATIONS[regCity] || ["Merkez"]).map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              )}
              <input required type="email" value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} placeholder="E-posta adresi" className="w-full border rounded-lg px-3 py-2" />
              <input required type="password" value={authPass} onChange={(e) => setAuthPass(e.target.value)} placeholder="Şifre (min 6 karakter)" className="w-full border rounded-lg px-3 py-2" />
              <div className="flex items-start gap-2 text-xs text-slate-600">
                <input type="checkbox" checked={regTerms} onChange={(e) => setRegTerms(e.target.checked)} className="accent-[#7C3AED] mt-0.5" />
                <span>
                  Üyelik koşullarını ve{" "}
                  <a href="/kvkk" target="_blank" rel="noopener noreferrer" className="text-[#7C3AED] font-bold underline hover:text-[#6D28D9]">
                    KVKK Aydınlatma Metni’ni
                  </a>{" "}
                  okudum, kabul ediyorum.
                </span>
              </div>
              <button type="submit" className="w-full py-2.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold">Hesap Oluştur</button>
            </form>
            <div className="text-center text-xs text-slate-500">
              Zaten üye misiniz? <button onClick={() => setModal("login")} className="text-[#7C3AED] font-bold">Giriş Yap</button>
            </div>
          </div>
        </div>
      )}

      {modal === "paket" && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-sm w-full p-5 space-y-3">
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="font-extrabold text-base">Vitrin & Reklam Paketleri</h3>
              <button onClick={() => setModal(null)} className="text-slate-500 font-bold">✕</button>
            </div>
            <ul className="text-sm space-y-2 text-slate-700">
              <li>• <strong>7 Günlük Vitrin:</strong> Üst sıra + Vitrin rozeti</li>
              <li>• <strong>30 Günlük Vitrin:</strong> Kategori başı görünürlük</li>
              <li>• <strong>Üst Banner Reklam:</strong> İlk ekranda sponsor alanı</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}