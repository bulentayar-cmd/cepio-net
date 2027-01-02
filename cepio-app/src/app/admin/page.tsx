"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";

type ApprovalStatus = "pending" | "approved" | "rejected";
type SourceKind = "retail" | "wholesale";

interface UnifiedApprovalItem {
  key: string;
  id: string | number;
  kind: SourceKind;
  title: string;
  subtitle: string;
  status: ApprovalStatus;
  createdAt: string;

  isUrgent: boolean;
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const supabase = supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;

function normalizeStatus(v: unknown): ApprovalStatus {
  if (v === "approved" || v === "rejected") return v;
  return "pending";
}

export default function AdminApprovalsPage() {
  const [items, setItems] = useState<UnifiedApprovalItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<"all" | ApprovalStatus>("pending");
  const [kindFilter, setKindFilter] = useState<"all" | SourceKind>("all");
  const [urgentOnly, setUrgentOnly] = useState(false);
  const [urgentKeys, setUrgentKeys] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem("cepio_admin_urgent_keys");
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  });
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const toggleUrgent = async (item: UnifiedApprovalItem) => {
    if (!supabase) return;
    const nextUrgent = !item.isUrgent;
    setBusyKey(item.key);
    const table = item.kind === "retail" ? "listings" : "wholesale_listings";
    const { error } = await supabase.from(table).update({ is_urgent: nextUrgent }).eq("id", item.id);
    if (error) {
      setMessage(`Acil durumu güncellenemedi: ${error.message}`);
    } else {
      setItems((prev) => prev.map((row) => (row.key === item.key ? { ...row, isUrgent: nextUrgent } : row)));
    }
    setBusyKey(null);
  };
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadAllApprovals = useCallback(async () => {
    if (!supabase) {
      setMessage("Supabase ortam değişkenleri bulunamadı.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setMessage(null);

    const { data: authData } = await supabase.auth.getUser();
    const user = authData?.user;
    if (!user) {
      setIsAdmin(false);
      setLoading(false);
      return;
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("is_admin")
      .eq("id", user.id)
      .maybeSingle();

    const adminFlag = Boolean(profile?.is_admin);
    setIsAdmin(adminFlag);

    if (!adminFlag) {
      setLoading(false);
      return;
    }

    const [retailRes, wholesaleRes] = await Promise.all([
      supabase.from("listings").select("*").order("created_at", { ascending: false }),
      supabase.from("wholesale_listings").select("*").order("created_at", { ascending: false }),
    ]);

    if (retailRes.error || wholesaleRes.error) {
      setMessage(
        retailRes.error?.message || wholesaleRes.error?.message || "Onay listesi yüklenemedi."
      );
    }

    const retailItems: UnifiedApprovalItem[] = (retailRes.data ?? []).map((row: Record<string, unknown>) => {
      const brand = String(row.brand ?? "").trim();
      const model = String(row.model ?? "").trim();
      const title = String(row.title ?? "").trim() || [brand, model].filter(Boolean).join(" ") || "İsimsiz İlan";
      const storage = row.storage ? String(row.storage) : "-";
      const price = row.price ? `₺${Number(row.price).toLocaleString("tr-TR")}` : "-";
      return {
        key: `retail-${String(row.id)}`,
        id: row.id as string | number,
        kind: "retail",
        title,
        subtitle: `${storage} · ${price}`,
        status: normalizeStatus(row.status),
        isUrgent: Boolean(row.is_urgent),
        createdAt: String(row.created_at ?? ""),
      };
    });

    const wholesaleItems: UnifiedApprovalItem[] = (wholesaleRes.data ?? []).map((row: Record<string, unknown>) => {
      const brand = String(row.brand ?? "").trim();
      const model = String(row.model ?? "").trim();
      const title = String(row.title ?? "").trim() || [brand, model].filter(Boolean).join(" ") || "Toptan Lot";
      const lotQty = row.lot_quantity ?? row.quantity ?? "-";
      const price = row.price ?? row.unit_price;
      const priceText = price ? `₺${Number(price).toLocaleString("tr-TR")}` : "-";
      return {
        key: `wholesale-${String(row.id)}`,
        id: row.id as string | number,
        kind: "wholesale",
        title,
        subtitle: `Lot: ${String(lotQty)} · ${priceText}`,
        status: normalizeStatus(row.status),
        isUrgent: Boolean(row.is_urgent),
        createdAt: String(row.created_at ?? ""),
      };
    });

    const merged = [...retailItems, ...wholesaleItems];

    setItems(merged);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadAllApprovals();
  }, [loadAllApprovals]);

  async function handleStatusChange(item: UnifiedApprovalItem, nextStatus: ApprovalStatus) {
    if (!supabase) return;
    setBusyKey(item.key);
    setMessage(null);

    const table = item.kind === "retail" ? "listings" : "wholesale_listings";
    const { error } = await supabase
      .from(table)
      .update({ status: nextStatus })
      .eq("id", item.id);

    if (error) {
      setMessage(`Durum güncellenemedi: ${error.message}`);
    } else {
      setItems((prev) =>
        prev.map((row) => (row.key === item.key ? { ...row, status: nextStatus } : row))
      );
      setMessage(
        nextStatus === "approved"
          ? "İlan onaylandı ve vitrine aktarıldı."
          : "İlan reddedildi."
      );
    }

    setBusyKey(null);
  }

  const counts = useMemo(() => {
    const pending = items.filter((i) => i.status === "pending").length;
    const retailPending = items.filter((i) => i.kind === "retail" && i.status === "pending").length;
    const wholesalePending = items.filter((i) => i.kind === "wholesale" && i.status === "pending").length;
    return { pending, retailPending, wholesalePending };
  }, [items]);

  const filtered = useMemo(() => {
      const urgentSet = new Set(items.filter((x) => x.isUrgent).map((x) => x.key));
      return items
        .filter((item) => {
          if (urgentOnly && !urgentSet.has(item.key)) return false;
        if (statusFilter !== "all" && item.status !== statusFilter) return false;
        if (kindFilter !== "all" && item.kind !== kindFilter) return false;
        return true;
      
        })
        .sort((a, b) => {
          const au = urgentSet.has(a.key) ? 1 : 0;
          const bu = urgentSet.has(b.key) ? 1 : 0;
          if (au !== bu) return bu - au;
          return b.createdAt.localeCompare(a.createdAt);
        });
    }, [items, statusFilter, kindFilter, urgentOnly, urgentKeys]);

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Admin Onay Merkezi</h1>
          <p className="text-sm text-slate-600">
            Bekleyen: <strong>{counts.pending}</strong> (Perakende: {counts.retailPending} · Toptan: {counts.wholesalePending})
          </p>
        </div>
        <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void toggleUrgent(item)}
                      className={
                        item.isUrgent
                          ? "rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-white hover:bg-amber-600"
                          : "rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100"
                      }
                    >
                      {item.isUrgent ? "Acil ✓" : "Acil"}
                    </button>
          <button
            type="button"
            onClick={() => void loadAllApprovals()}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
          >
            Yenile
          </button>
          <Link
            href="/"
            className="rounded-lg bg-purple-700 px-3 py-2 text-xs font-bold text-white hover:bg-purple-800"
          >
            Vitrini Aç
          </Link>
        </div>
      </div>

      {message && (
        <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-800">
          {message}
        </div>
      )}
      {items.filter((x) => x.isUrgent).length > 0 && (
        <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
          Uyarı: {items.filter((x) => x.isUrgent).length} adet acil işaretli ilan listenin en üstünde önceliklendirildi.
        </div>
      )}

      {isAdmin === false ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
          Bu ekran yalnızca yönetici (<code>profiles.is_admin = true</code>) hesapları içindir.
        </div>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              {(["pending", "approved", "rejected", "all"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={
                    statusFilter === st
                      ? "rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white"
                      : "rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                  }
                >
                  {st === "pending"
                    ? "Onay Bekleyen"
                    : st === "approved"
                      ? "Onaylanan"
                      : st === "rejected"
                        ? "Reddedilen"
                        : "Tümü"}
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              {(["all", "retail", "wholesale"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKindFilter(k)}
                  className={
                    kindFilter === k
                      ? "rounded-lg bg-purple-700 px-3 py-1.5 text-xs font-bold text-white"
                      : "rounded-lg border border-purple-200 bg-white px-3 py-1.5 text-xs font-semibold text-purple-800"
                  }
                >
                  {k === "all" ? "Tüm Tipler" : k === "retail" ? "Perakende İlan" : "Toptan İlan"}
                </button>
              ))}
            </div>
              <button
                type="button"
                onClick={() => setUrgentOnly((v) => !v)}
                className={
                  urgentOnly
                    ? "rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white"
                    : "rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900"
                }
              >
                Acil ({items.filter((x) => x.isUrgent).length})
              </button>
          </div>

          {loading ? (
            <div className="rounded-2xl border bg-white p-8 text-center text-sm text-slate-500">
              Onay kuyruğu yükleniyor...
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-2xl border bg-white p-8 text-center text-sm text-slate-500">
              Bu filtrede gösterilecek ilan yok.
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((item) => (
                <div
                  key={item.key}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <span
                        className={
                          item.kind === "retail"
                            ? "rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-bold text-indigo-800"
                            : "rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800"
                        }
                      >
                        {item.kind === "retail" ? "Perakende İlan" : "Toptan İlan"}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                        {item.status}
                      </span>
                    </div>
                    <h2 className="truncate text-base font-bold text-slate-900">{item.title}</h2>
                    <p className="text-xs text-slate-500">{item.subtitle}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    {item.status !== "approved" && (
                      <button
                        type="button"
                        disabled={busyKey === item.key}
                        onClick={() => void handleStatusChange(item, "approved")}
                        className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        Onayla
                      </button>
                    )}
                    {item.status !== "rejected" && (
                      <button
                        type="button"
                        disabled={busyKey === item.key}
                        onClick={() => void handleStatusChange(item, "rejected")}
                        className="rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                      >
                        Reddet
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </main>
  );
}
