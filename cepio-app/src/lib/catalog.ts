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