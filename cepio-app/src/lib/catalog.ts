export type RetailCategory = "plus" | "phone" | "tablet" | "accessory" | "repair";
export type WholesaleCategory = "all" | "low_qty" | "lot" | "accessory" | "wearable" | "repair";

export const BRAND_CATALOG = [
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
] as const;

export const CITY_CATALOG = [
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
] as const;

export const RETAIL_CATEGORY_LABELS: Record<string, string> = {
  plus: "Plus Öne Çıkanlar",
  phone: "Telefon",
  telefon: "Telefon",
  tablet: "Tablet",
  accessory: "Aksesuar",
  aksesuar: "Aksesuar",
  repair: "Teknik Servis",
};

export const WHOLESALE_CATEGORY_LABELS: Record<string, string> = {
  all: "Tümü",
  low_qty: "Düşük Adet / Tekli",
  lot: "Telefon (Lot / Tekli)",
  phone: "Telefon (Lot / Tekli)",
  telefon: "Telefon (Lot / Tekli)",
  accessory: "Aksesuar (Koli / Paket)",
  aksesuar: "Aksesuar (Koli / Paket)",
  wearable: "Giyilebilir",
  repair: "Servis Parça",
};

export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

export function normalizeRetailCategory(raw?: string | null): RetailCategory | "lot" {
  const v = (raw || "").toLowerCase().trim();
  if (v === "lot" || v === "toptan") return "lot";
  if (v === "plus") return "plus";
  if (v === "tablet") return "tablet";
  if (v === "accessory" || v === "aksesuar") return "accessory";
  if (v === "repair") return "repair";
  return "phone";
}

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return `${file.name}: Yalnızca JPG, PNG veya WebP yüklenebilir.`;
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return `${file.name}: Dosya boyutu 4 MB sınırını aşıyor.`;
  }
  return null;
}
export const MODEL_CATALOG: Record<string, string[]> = {
  Apple: ["iPhone 16 Pro Max", "iPhone 16 Pro", "iPhone 16", "iPhone 15 Pro", "iPhone 15", "iPhone 14", "iPhone 13", "iPad Pro"],
  Samsung: ["Galaxy S25 Ultra", "Galaxy S24 Ultra", "Galaxy S24", "Galaxy A55", "Galaxy A35", "Galaxy Z Fold6"],
  Xiaomi: ["Xiaomi 14T Pro", "Xiaomi 14", "Xiaomi 13T"],
  Redmi: ["Redmi Note 14 Pro", "Redmi Note 13", "Redmi 13C"],
  POCO: ["POCO F6 Pro", "POCO X6 Pro", "POCO M6 Pro"],
  Huawei: ["Pura 70", "Mate 60 Pro", "Nova 12"],
  Honor: ["Honor 200 Pro", "Honor 90"],
  Oppo: ["Reno 12 Pro", "Find X7"],
  Realme: ["Realme GT 6", "Realme 12+"],
  Nothing: ["Phone (2a)", "Phone (2)"],
};

export const DISTRICT_CATALOG: Record<string, string[]> = {
  İstanbul: ["Kadıköy", "Kartal", "Maltepe", "Ümraniye", "Şişli", "Beşiktaş", "Fatih", "Bakırköy"],
  Ankara: ["Çankaya", "Keçiören", "Yenimahalle", "Etimesgut"],
  İzmir: ["Konak", "Karşıyaka", "Bornova", "Buca"],
  Bursa: ["Nilüfer", "Osmangazi", "Yıldırım"],
  Antalya: ["Muratpaşa", "Kepez", "Konyaaltı"],
  Adana: ["Seyhan", "Çukurova"],
  Konya: ["Selçuklu", "Meram"],
  Gaziantep: ["Şahinbey", "Şehitkamil"],
  Kocaeli: ["İzmit", "Gebze"],
};
export const CATEGORY_OPTIONS = [
  "Telefon",
  "Tablet",
  "Giyilebilir Teknoloji",
  "Aksesuar",
] as const;

export const CITY_OPTIONS = [
  "İstanbul",
  "Ankara",
  "İzmir",
  "Bursa",
  "Antalya",
  "Adana",
  "Konya",
  "Gaziantep",
  "Kocaeli",
] as const;

export const CONDITION_OPTIONS = [
  "Sıfır (Kapalı Kutu)",
  "İkinci El - Çok İyi",
  "İkinci El - İyi",
  "Yenilenmiş",
] as const;

export function normalizeCategory(value: string): string {
  const v = (value || "").trim().toLowerCase();
  if (v.includes("tablet")) return "Tablet";
  if (v.includes("giyilebilir") || v.includes("saat") || v.includes("wearable")) {
    return "Giyilebilir Teknoloji";
  }
  if (v.includes("aksesuar") || v.includes("accessory")) return "Aksesuar";
  return "Telefon";
}
