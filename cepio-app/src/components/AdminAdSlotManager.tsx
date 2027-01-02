"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

interface AdminAdSlotManagerProps {
  isAdmin: boolean;
  slotKey?: string;
}

interface AdRecord {
  slot_key: string;
  title: string;
  subtitle: string;
  image_url: string;
  target_url: string;
  is_active: boolean;
}

const DEFAULT_SLOT = "home_hero_banner";

export default function AdminAdSlotManager({
  isAdmin,
  slotKey = DEFAULT_SLOT,
}: AdminAdSlotManagerProps) {
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [targetUrl, setTargetUrl] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      const { data, error: fetchErr } = await supabase
        .from("site_ads")
        .select("slot_key, title, subtitle, image_url, target_url, is_active")
        .eq("slot_key", slotKey)
        .maybeSingle();

      if (!active) return;
      if (fetchErr) {
        setError(fetchErr.message);
      } else if (data) {
        const row = data as AdRecord;
        setTitle(row.title || "");
        setSubtitle(row.subtitle || "");
        setImageUrl(row.image_url || "");
        setTargetUrl(row.target_url || "");
        setIsActive(Boolean(row.is_active));
      }
      setLoading(false);
    };
    load();
    return () => {
      active = false;
    };
  }, [slotKey]);

  if (!isAdmin) {
    return null;
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);

    try {
      let finalImageUrl = imageUrl.trim();

      if (file) {
        const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
        const filePath = `ads/${slotKey}-${Date.now()}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from("cepio-media")
          .upload(filePath, file, {
            cacheControl: "3600",
            upsert: true,
          });

        if (upErr) {
          throw new Error(upErr.message);
        }

        const { data: pub } = supabase.storage
          .from("cepio-media")
          .getPublicUrl(filePath);
        if (pub?.publicUrl) {
          finalImageUrl = pub.publicUrl;
          setImageUrl(pub.publicUrl);
        }
      }

      const payload: AdRecord = {
        slot_key: slotKey,
        title: title.trim(),
        subtitle: subtitle.trim(),
        image_url: finalImageUrl,
        target_url: targetUrl.trim(),
        is_active: isActive,
      };

      const { error: saveErr } = await supabase
        .from("site_ads")
        .upsert(payload, { onConflict: "slot_key" });

      if (saveErr) {
        throw new Error(saveErr.message);
      }

      setFile(null);
      setMessage("Reklam alanı güncellendi.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kayıt sırasında hata oluştu.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Reklam Alanı Yönetimi (cepio-media)
          </h2>
          <p className="text-xs text-slate-500">Slot: {slotKey}</p>
        </div>
        <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
          />
          Yayında
        </label>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Yükleniyor...</p>
      ) : (
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Başlık
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Örn: Haftanın Fırsatları"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Hedef Link (URL)
              </label>
              <input
                type="text"
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
                placeholder="https://cepio.net veya /karsilastir"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Alt Metin
            </label>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Kısa kampanya açıklaması"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Banner Görseli (cepio-media)
            </label>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            {imageUrl && (
              <div className="mt-3 overflow-hidden rounded-xl border border-slate-200">
                <img
                  src={imageUrl}
                  alt={title || "Reklam önizleme"}
                  className="max-h-44 w-full object-cover"
                />
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          {message && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
              {message}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {saving ? "Kaydediliyor..." : "Reklamı Kaydet"}
          </button>
        </form>
      )}
    </section>
  );
}