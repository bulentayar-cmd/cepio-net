"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

interface PromoBannerSlotProps {
  slotKey?: string;
}

interface AdRecord {
  title: string;
  subtitle: string;
  image_url: string;
  target_url: string;
  is_active: boolean;
}

export default function PromoBannerSlot({
  slotKey = "home_hero_banner",
}: PromoBannerSlotProps) {
  const [ad, setAd] = useState<AdRecord | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const { data } = await supabase
        .from("site_ads")
        .select("title, subtitle, image_url, target_url, is_active")
        .eq("slot_key", slotKey)
        .maybeSingle();

      if (!active || !data) return;
      const row = data as AdRecord;
      if (row.is_active && (row.image_url || row.title)) {
        setAd(row);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [slotKey]);

  if (!ad) return null;

  const content = (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {ad.image_url && (
        <img
          src={ad.image_url}
          alt={ad.title || "Sponsorlu Alan"}
          className="max-h-52 w-full object-cover"
        />
      )}
      {(ad.title || ad.subtitle) && (
        <div className="flex items-center justify-between gap-4 px-4 py-3">
          <div>
            {ad.title && (
              <div className="text-sm font-bold text-slate-900">{ad.title}</div>
            )}
            {ad.subtitle && (
              <div className="text-xs text-slate-600">{ad.subtitle}</div>
            )}
          </div>
          <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
            Reklam
          </span>
        </div>
      )}
    </div>
  );

  if (ad.target_url) {
    return (
      <a href={ad.target_url} className="block">
        {content}
      </a>
    );
  }

  return content;
}