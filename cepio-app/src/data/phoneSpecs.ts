# 1) Otomatik teknik özellikler katalogu: src/data/phoneSpecs.ts
New-Item -ItemType Directory -Force -Path "src\data" | Out-Null

@'
export interface PhoneTechSpecs {
  os: { software: string; type: string };
  hardware: { cpu: string; chipset: string; speed: string; gpu: string; cores: string };
  storage: { options: string[]; ram: string };
  display: {
    size: string;
    resolution: string;
    technology: string;
    refreshRate: string;
    screenToBody: string;
    ppi: string;
  };
  connectivity: {
    headphone: string;
    usb: string;
    has4G: boolean;
    has5G: boolean;
    dualSim: boolean;
    bluetooth: string;
  };
  camera: {
    rear: string;
    rearCount: string;
    videoFps: string;
    videoRes: string;
    opticalZoom: boolean;
    wideAngle: boolean;
    steadyVideo: boolean;
    ois: boolean;
    nightMode: boolean;
    front: string;
    frontVideoFps: string;
    frontVideoRes: string;
    frontFlash: boolean;
  };
  design: { dimensions: string; speaker: string; weight: string; colors: string[] };
  battery: { capacity: string; life: string; technology: string };
  other: { waterResistant: boolean; fingerprint: boolean; releaseYear: string };
}

export const PHONE_TECH_SPECS: Record<string, PhoneTechSpecs> = {
  "iPhone 14 Pro": {
    os: { software: "iOS 16", type: "iOS" },
    hardware: {
      cpu: "Hexa-Core",
      chipset: "Apple A16 Bionic",
      speed: "3.46 GHz",
      gpu: "5x Apple GPU",
      cores: "6",
    },
    storage: { options: ["128 GB", "256 GB", "512 GB", "1 TB"], ram: "6 GB" },
    display: {
      size: '6.1"',
      resolution: "1179 x 2556 px",
      technology: "LTPO Super Retina XDR OLED",
      refreshRate: "120 Hz",
      screenToBody: "87.0%",
      ppi: "460 PPI",
    },
    connectivity: {
      headphone: "Lightning",
      usb: "Lightning",
      has4G: true,
      has5G: true,
      dualSim: true,
      bluetooth: "5.3",
    },
    camera: {
      rear: "48 MP",
      rearCount: "3",
      videoFps: "4K@24/25/30/60fps",
      videoRes: "4K Ultra HD",
      opticalZoom: true,
      wideAngle: true,
      steadyVideo: true,
      ois: true,
      nightMode: true,
      front: "12 MP",
      frontVideoFps: "4K@24/25/30/60fps",
      frontVideoRes: "4K Ultra HD",
      frontFlash: true,
    },
    design: {
      dimensions: "147.5 x 71.5 x 7.9 mm",
      speaker: "Stereo",
      weight: "206 g",
      colors: ["Altın", "Mor", "Gümüş", "Siyah"],
    },
    battery: { capacity: "3200 mAh", life: "75 saat", technology: "Li-Ion" },
    other: { waterResistant: true, fingerprint: false, releaseYear: "2022" },
  },
};

export function getPhoneTechSpecs(model: string): PhoneTechSpecs | null {
  if (!model) return null;
  if (PHONE_TECH_SPECS[model]) return PHONE_TECH_SPECS[model];
  const found = Object.keys(PHONE_TECH_SPECS).find((k) =>
    model.toLowerCase().includes(k.toLowerCase())
  );
  return found ? PHONE_TECH_SPECS[found] : null;
}
'@ | Set-Content -Path "src\data\phoneSpecs.ts" -Encoding UTF8

# 2) /toptan/ilan-ver sayfasına otomatik Teknik Bilgiler önizlemesini ve kaydını ekle
node -e '
const fs = require("fs");
const p = "src/app/toptan/ilan-ver/page.tsx";
let s = fs.readFileSync(p, "utf8");

if (!s.includes("getPhoneTechSpecs")) {
  s = s.replace(
    `import { PHONE_BRANDS, PHONE_BRAND_MODELS } from "@/data/phoneCatalog";`,
    `import { PHONE_BRANDS, PHONE_BRAND_MODELS } from "@/data/phoneCatalog";\nimport { getPhoneTechSpecs } from "@/data/phoneSpecs";`
  );

  s = s.replace(
    `const availablePhoneModels = useMemo(`,
    `const techSpecs = useMemo(() => (wCat === "telefon" ? getPhoneTechSpecs(wModel) : null), [wCat, wModel]);\n  const [wStorage, setWStorage] = useState("128 GB");\n  const [wColor, setWColor] = useState("Siyah");\n\n  const availablePhoneModels = useMemo(`
  );

  s = s.replace(
    `specs: {`,
    `specs: {\n          storage: wCat === "telefon" ? wStorage : undefined,\n          color: wCat === "telefon" ? wColor : undefined,\n          tech: techSpecs ?? undefined,`
  );

  const previewAnchor = `<button\n                type="submit"\n                disabled={creating}`;
  const previewBlock = `{wCat === "telefon" && (
                <div className="rounded-xl border border-indigo-900/60 bg-slate-950/70 p-4 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">Dahili Hafıza</label>
                      <select
                        value={wStorage}
                        onChange={(e) => setWStorage(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
                      >
                        {(techSpecs?.storage.options ?? ["128 GB", "256 GB", "512 GB", "1 TB"]).map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">Renk</label>
                      <select
                        value={wColor}
                        onChange={(e) => setWColor(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
                      >
                        {(techSpecs?.design.colors ?? ["Siyah", "Beyaz", "Gümüş", "Altın", "Mor", "Mavi"]).map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {techSpecs && (
                    <div className="border-t border-slate-800 pt-3 space-y-2 text-[11px]">
                      <div className="font-bold text-indigo-300">Teknik Bilgiler ({wModel}) — Otomatik</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-slate-300">
                        <div><strong>İşletim Sistemi:</strong> {techSpecs.os.software}</div>
                        <div><strong>Chipset:</strong> {techSpecs.hardware.chipset} ({techSpecs.hardware.speed})</div>
                        <div><strong>CPU / GPU:</strong> {techSpecs.hardware.cpu} / {techSpecs.hardware.gpu}</div>
                        <div><strong>RAM:</strong> {techSpecs.storage.ram}</div>
                        <div><strong>Ekran:</strong> {techSpecs.display.size} {techSpecs.display.technology}</div>
                        <div><strong>Çözünürlük:</strong> {techSpecs.display.resolution} • {techSpecs.display.refreshRate}</div>
                        <div><strong>Arka Kamera:</strong> {techSpecs.camera.rear} ({techSpecs.camera.rearCount} kamera) • {techSpecs.camera.videoFps}</div>
                        <div><strong>Ön Kamera:</strong> {techSpecs.camera.front} • {techSpecs.camera.frontVideoFps}</div>
                        <div><strong>Bağlantı:</strong> {techSpecs.connectivity.usb} • BT {techSpecs.connectivity.bluetooth} • 5G</div>
                        <div><strong>Boyut / Ağırlık:</strong> {techSpecs.design.dimensions} • {techSpecs.design.weight}</div>
                        <div><strong>Batarya:</strong> {techSpecs.battery.capacity} • {techSpecs.battery.technology}</div>
                        <div><strong>Çıkış Yılı:</strong> {techSpecs.other.releaseYear} • Suya Dayanıklı: {techSpecs.other.waterResistant ? "Evet" : "Hayır"}</div>
                      </div>
                    </div>
                  )}
                </div>
              )}\n\n              ` + previewAnchor;

  if (s.includes(previewAnchor)) {
    s = s.replace(previewAnchor, previewBlock);
  }
}

fs.writeFileSync(p, s, "utf8");