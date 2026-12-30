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
      size: "6.1\"",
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
