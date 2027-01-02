import { getDeviceSpec, type DeviceSpec } from "@/data/deviceSpecs";

const SITE_BASE_URL = "https://cepio.net";

export function parseCompareModelIds(raw?: string | null): string[] {
  if (!raw) return [];
  return Array.from(
    new Set(
      raw
        .split(",")
        .map((part) => decodeURIComponent(part).trim().toLowerCase())
        .filter(Boolean)
    )
  ).slice(0, 3);
}

export function buildCompareUrl(ids: string[], baseUrl = SITE_BASE_URL): string {
  const clean = ids.map((id) => id.trim()).filter(Boolean).slice(0, 3);
  if (clean.length === 0) return `${baseUrl.replace(/\/$/, "")}/karsilastir`;
  return `${baseUrl.replace(/\/$/, "")}/karsilastir?models=${encodeURIComponent(
    clean.join(",")
  )}`;
}

export function resolveSpecsFromIds(
  ids: string[],
  catalogEntries: Array<{ brand: string; model: string }> = []
): DeviceSpec[] {
  const byId = new Map<string, DeviceSpec>();

  for (const entry of catalogEntries) {
    const spec = getDeviceSpec(entry.brand, entry.model);
    if (spec) byId.set(spec.id.toLowerCase(), spec);
  }

  return ids
    .map((id) => byId.get(id.toLowerCase()))
    .filter((item): item is DeviceSpec => Boolean(item));
}

export function buildCompareSeoMeta(specs: DeviceSpec[]) {
  if (specs.length === 0) {
    return {
      title: "Cihaz Karşılaştırma | cepio.net",
      description:
        "İkinci el ve sıfır akıllı telefonların teknik özelliklerini yan yana karşılaştırın, onaylı cepio.net ilanlarına geçin.",
      shareText: "cepio.net üzerinden telefon modellerini yan yana karşılaştırın.",
    };
  }

  const names = specs.map((s) => `${s.brand} ${s.model}`);
  const title = `${names.join(" vs ")} Karşılaştırma | cepio.net`;
  const highlights = specs
    .map((s) => {
      const extra = (s as DeviceSpec & { battery?: string; chipset?: string }).battery
        ?? (s as DeviceSpec & { chipset?: string }).chipset;
      return extra ? `${s.model}: ${s.display}, ${extra}` : `${s.model}: ${s.display}`;
    })
    .join(" | ");

  return {
    title,
    description: `${names.join(", ")} teknik kıyaslaması. ${highlights} — cepio.net vitrini.`,
    shareText: `cepio.net Kıyas: ${names.join(" vs ")} — teknik özellikler ve güncel ilanlar:`,
  };
}

export function buildWhatsAppShareUrl(shareText: string, url: string): string {
  const text = `${shareText}\n${url}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function buildXShareUrl(shareText: string, url: string): string {
  return `https://twitter.com/intent/tweet?text=${encodeURIComponent(
    shareText
  )}&url=${encodeURIComponent(url)}`;
}
