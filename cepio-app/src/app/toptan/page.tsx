"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import SupplierPrefsModal from "@/components/SupplierPrefsModal";

type PageSection = "market" | "urgent";
type WholesaleCategory = "all" | "lot" | "accessory" | "wearable" | "repair";
type ModalMode =
  | "create_lot"
  | "create_buy_request"
  | "create_urgent"
  | "offer_urgent"
  | "urgent_thread"
  | "inquiry"
  | "detail"
  | null;

interface WholesaleListing {
  id: string;
  title: string;
  brand: string;
  model: string;
  category: string;
  price: number;
  city: string;
  district: string;
  description: string;
  phone?: string | null;
  images?: string[] | null;
  is_wholesale?: boolean | null;
  min_order_qty?: number | null;
  stock_qty?: number | null;
  has_invoice?: boolean | null;
  trade_type?: "sell" | "buy" | null;
  user_id?: string | null;
  created_at?: string;
}

interface UrgentRequest {
  id: string;
  requester_id: string;
  requester_label: string;
  category: string;
  brand: string;
  model: string;
  qty: number;
  target_price: number;
  city: string;
  district: string;
  note: string;
  status: "open" | "matched" | "expired";
  accepted_offer_id?: string | null;
  expires_at: string;
  created_at: string;
}

interface UrgentOffer {
  id: string;
  request_id: string;
  supplier_id: string;
  supplier_company: string;
  supplier_phone: string;
  supplier_city: string;
  unit_price: number;
  available_qty: number;
  delivery_note: string;
  status: "pending" | "accepted" | "rejected";
  created_at: string;
}

interface UrgentMessage {
  id: string;
  request_id: string;
  sender_id: string;
  sender_label: string;
  body: string;
  created_at: string;
}

interface SupplierPref {
  user_id: string;
  categories: string[];
  brands: string[];
  notify_urgent: boolean;
}

interface DetailMessage {
  id: string;
  sender: string;
  body: string;
  created_at: string;
}

const CATEGORY_LABELS: Record<string, string> = {
  all: "Tümü",
  lot: "Telefon Lot",
  phone: "Telefon Lot",
  telefon: "Telefon Lot",
  accessory: "Aksesuar Koli",
  aksesuar: "Aksesuar Koli",
  wearable: "Giyilebilir",
  repair: "Servis Parça",
};

function formatRemaining(expiresAt: string, nowMs: number): string {
  const diff = new Date(expiresAt).getTime() - nowMs;
  if (diff <= 0) return "Süre doldu";
  const mins = Math.floor(diff / 60000);
  const secs = Math.floor((diff % 60000) / 1000);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function ToptanPage() {
  const router = useRouter();

  const [authChecked, setAuthChecked] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [section, setSection] = useState<PageSection>("market");
  const [nowMs, setNowMs] = useState<number>(0);
  useEffect(() => { setNowMs(Date.now()); }, []);

  // Giriş
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginBusy, setLoginBusy] = useState(false);

  // Veriler
  const [listings, setListings] = useState<WholesaleListing[]>([]);
  const [urgentRequests, setUrgentRequests] = useState<UrgentRequest[]>([]);
  const [urgentOffers, setUrgentOffers] = useState<UrgentOffer[]>([]);
  const [urgentMessages, setUrgentMessages] = useState<UrgentMessage[]>([]);
  const [myPref, setMyPref] = useState<SupplierPref | null>(null);
  const [onlyMatchedUrgent, setOnlyMatchedUrgent] = useState(true);

  // Filtreler & Modallar
  const [activeTab, setActiveTab] = useState<WholesaleCategory>("all");
  const [search, setSearch] = useState("");
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [modal, setModal] = useState<ModalMode>(null);
  const [selectedListing, setSelectedListing] = useState<WholesaleListing | null>(null);
  const [selectedUrgent, setSelectedUrgent] = useState<UrgentRequest | null>(null);

  // Detay modalı galeri ve mesaj kutusu
  const [detailImageIdx, setDetailImageIdx] = useState(0);
  const [detailMessages, setDetailMessages] = useState<DetailMessage[]>([]);
  const [detailMsgInput, setDetailMsgInput] = useState("");
  const [detailMsgBusy, setDetailMsgBusy] = useState(false);
  const [detailMsgFeedback, setDetailMsgFeedback] = useState<string | null>(null);

  // Hızlı talep
  const [inquiryQty, setInquiryQty] = useState("5");
  const [inquiryNote, setInquiryNote] = useState("");
  const [inquirySent, setInquirySent] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Satış / Alış formu
  const [fCat, setFCat] = useState<Exclude<WholesaleCategory, "all">>("lot");
  const [fBrand, setFBrand] = useState("");
  const [fModel, setFModel] = useState("");
  const [fPrice, setFPrice] = useState("");
  const [fMinQty, setFMinQty] = useState("5");
  const [fStockQty, setFStockQty] = useState("20");
  const [fHasInvoice, setFHasInvoice] = useState(true);
  const [fCity, setFCity] = useState("İstanbul");
  const [fDistrict, setFDistrict] = useState("Kadıköy");
  const [fDesc, setFDesc] = useState("");

  // Acil Talep formu
  const [uCat, setUCat] = useState("lot");
  const [uBrand, setUBrand] = useState("Apple");
  const [uModel, setUModel] = useState("");
  const [uQty, setUQty] = useState("3");
  const [uTargetPrice, setUTargetPrice] = useState("");
  const [uCity, setUCity] = useState("İstanbul");
  const [uDistrict, setUDistrict] = useState("Kadıköy");
  const [uNote, setUNote] = useState("");

  // Maskeli Teklif formu
  const [oCompany, setOCompany] = useState("");
  const [oPhone, setOPhone] = useState("");
  const [oCity, setOCity] = useState("İstanbul");
  const [oPrice, setOPrice] = useState("");
  const [oQty, setOQty] = useState("3");
  const [oNote, setONote] = useState("");

  const [msgText, setMsgText] = useState("");

  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const loadAll = useCallback(async (uid: string) => {
    const [lRes, rRes, oRes, pRes] = await Promise.all([
      supabase.from("listings").select("*").order("created_at", { ascending: false }),
      supabase.from("urgent_requests").select("*").order("created_at", { ascending: false }),
      supabase.from("urgent_offers").select("*").order("created_at", { ascending: true }),
      supabase.from("supplier_preferences").select("*").eq("user_id", uid).maybeSingle(),
    ]);

    if (!lRes.error && lRes.data) {
      setListings(
        (lRes.data as WholesaleListing[]).filter(
          (i) => Boolean(i.is_wholesale) || i.category === "lot"
        )
      );
    }
    if (!rRes.error && rRes.data) {
      const now = Date.now();
      const rows = (rRes.data as UrgentRequest[]).map((r) =>
        r.status === "open" && new Date(r.expires_at).getTime() <= now
          ? { ...r, status: "expired" as const }
          : r
      );
      setUrgentRequests(rows.filter((r) => r.status !== "expired"));
    }
    if (!oRes.error && oRes.data) setUrgentOffers(oRes.data as UrgentOffer[]);
    if (!pRes.error && pRes.data) setMyPref(pRes.data as SupplierPref);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (!active) return;
      const u = data.session?.user ?? null;
      setCurrentUser(u);
      setAuthChecked(true);
      if (u) void loadAll(u.id);
    })();

    const { data: listener } = supabase.auth.onAuthStateChange((_ev, session) => {
      if (!active) return;
      const u = session?.user ?? null;
      setCurrentUser(u);
      setAuthChecked(true);
      if (u) void loadAll(u.id);
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [loadAll]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3500);
  };

  const openListingDetail = async (item: WholesaleListing) => {
    setSelectedListing(item);
    setDetailImageIdx(0);
    setDetailMsgFeedback(null);
    setDetailMsgInput("");
    setModal("detail");

    const { data, error } = await supabase
      .from("listing_messages")
      .select("id, sender_email, message, created_at")
      .eq("listing_id", item.id)
      .order("created_at", { ascending: true });

    if (!error && data) {
      setDetailMessages(
        data.map((m) => ({
          id: String(m.id),
          sender: m.sender_email || "Üye",
          body: m.message,
          created_at: m.created_at,
        }))
      );
    } else {
      setDetailMessages([]);
    }
  };

  const handleSendDetailMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedListing) return;
    const text = detailMsgInput.trim();
    if (!text) return;

    setDetailMsgBusy(true);
    setDetailMsgFeedback(null);
    try {
      const senderLabel = currentUser?.email || "Onaylı B2B Üye";
      const { data, error } = await supabase
        .from("listing_messages")
        .insert({
          listing_id: selectedListing.id,
          sender_id: currentUser?.id ?? null,
          sender_email: senderLabel,
          message: text,
        })
        .select("id, sender_email, message, created_at")
        .single();

      if (error) {
        setDetailMessages((prev) => [
          ...prev,
          {
            id: `local-${Date.now()}`,
            sender: senderLabel,
            body: text,
            created_at: new Date().toISOString(),
          },
        ]);
        setDetailMsgFeedback(
          "Mesaj ekrana eklendi (listing_messages tablosu henüz aktif değil)."
        );
      } else if (data) {
        setDetailMessages((prev) => [
          ...prev,
          {
            id: String(data.id),
            sender: data.sender_email || senderLabel,
            body: data.message,
            created_at: data.created_at,
          },
        ]);
        setDetailMsgFeedback("Mesaj iletildi.");
      }
      setDetailMsgInput("");
    } finally {
      setDetailMsgBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginBusy(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: loginEmail.trim(),
        password: loginPassword,
      });
      if (error) setLoginError(error.message || "Giriş başarısız.");
    } finally {
      setLoginBusy(false);
    }
  };

  const handleCreateMarket = async (e: React.FormEvent, mode: "sell" | "buy") => {
    e.preventDefault();
    if (!currentUser) return;
    setFormError(null);
    setSubmitting(true);
    try {
      const prefix = mode === "buy" ? "[ALIŞ TALEBİ] " : "";
      const { data, error } = await supabase
        .from("listings")
        .insert({
          title: `${prefix}${fBrand.trim()} ${fModel.trim()}`,
          brand: fBrand.trim(),
          model: fModel.trim(),
          category: fCat,
          price: Number(fPrice),
          city: fCity.trim() || "İstanbul",
          district: fDistrict.trim() || "Kadıköy",
          description: fDesc.trim(),
          is_wholesale: true,
          min_order_qty: Math.max(1, Number(fMinQty) || 1),
          stock_qty: Math.max(1, Number(fStockQty) || 1),
          has_invoice: fHasInvoice,
          trade_type: mode,
          user_id: currentUser.id,
        })
        .select("*")
        .single();
      if (error) {
        setFormError(error.message);
        return;
      }
      if (data) setListings((prev) => [data as WholesaleListing, ...prev]);
      setModal(null);
      showToast(mode === "buy" ? "Alış talebi açıldı." : "Toptan satış ilanı yayınlandı.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateUrgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setFormError(null);
    setSubmitting(true);
    try {
      const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
      const { data, error } = await supabase
        .from("urgent_requests")
        .insert({
          requester_id: currentUser.id,
          requester_label: currentUser.email?.split("@")[0] || "Mağaza",
          category: uCat,
          brand: uBrand.trim(),
          model: uModel.trim(),
          qty: Math.max(1, Number(uQty) || 1),
          target_price: Number(uTargetPrice) || 0,
          city: uCity.trim() || "İstanbul",
          district: uDistrict.trim() || "Kadıköy",
          note: uNote.trim(),
          status: "open",
          expires_at: expiresAt,
        })
        .select("*")
        .single();
      if (error) {
        setFormError(error.message);
        return;
      }
      if (data) setUrgentRequests((prev) => [data as UrgentRequest, ...prev]);
      setModal(null);
      setSection("urgent");
      showToast("2 saatlik acil talep onaylandı ve eşleşen tedarikçilere iletildi.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !selectedUrgent) return;
    setFormError(null);
    setSubmitting(true);
    try {
      const { data, error } = await supabase
        .from("urgent_offers")
        .insert({
          request_id: selectedUrgent.id,
          supplier_id: currentUser.id,
          supplier_company:
            oCompany.trim() || currentUser.email?.split("@")[0] || "Tedarikçi",
          supplier_phone: oPhone.trim(),
          supplier_city: oCity.trim() || "İstanbul",
          unit_price: Number(oPrice),
          available_qty: Math.max(1, Number(oQty) || 1),
          delivery_note: oNote.trim(),
          status: "pending",
        })
        .select("*")
        .single();
      if (error) {
        setFormError(error.message);
        return;
      }
      if (data) setUrgentOffers((prev) => [...prev, data as UrgentOffer]);
      setModal(null);
      showToast("Maskeli teklifiniz iletildi.");
    } finally {
      setSubmitting(false);
    }
  };

  const openUrgentThread = async (req: UrgentRequest) => {
    setSelectedUrgent(req);
    setMsgText("");
    setModal("urgent_thread");
    const { data } = await supabase
      .from("urgent_messages")
      .select("*")
      .eq("request_id", req.id)
      .order("created_at", { ascending: true });
    if (data) setUrgentMessages(data as UrgentMessage[]);
  };

  const handleAcceptOffer = async (req: UrgentRequest, offer: UrgentOffer) => {
    if (!currentUser || req.requester_id !== currentUser.id) return;
    await supabase.from("urgent_offers").update({ status: "accepted" }).eq("id", offer.id);
    await supabase
      .from("urgent_offers")
      .update({ status: "rejected" })
      .eq("request_id", req.id)
      .neq("id", offer.id);
    await supabase
      .from("urgent_requests")
      .update({ status: "matched", accepted_offer_id: offer.id })
      .eq("id", req.id);

    setUrgentOffers((prev) =>
      prev.map((o) =>
        o.request_id !== req.id
          ? o
          : o.id === offer.id
          ? { ...o, status: "accepted" }
          : { ...o, status: "rejected" }
      )
    );
    setUrgentRequests((prev) =>
      prev.map((r) =>
        r.id === req.id ? { ...r, status: "matched", accepted_offer_id: offer.id } : r
      )
    );
    setSelectedUrgent({ ...req, status: "matched", accepted_offer_id: offer.id });
    showToast(`${offer.supplier_company} teklifi onaylandı.`);
  };

  const handleSendUrgentMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !selectedUrgent || !msgText.trim()) return;
    const { data } = await supabase
      .from("urgent_messages")
      .insert({
        request_id: selectedUrgent.id,
        sender_id: currentUser.id,
        sender_label: currentUser.email?.split("@")[0] || "Üye",
        body: msgText.trim(),
      })
      .select("*")
      .single();
    if (data) setUrgentMessages((prev) => [...prev, data as UrgentMessage]);
    setMsgText("");
  };

  const isMatchedToMe = useCallback(
    (req: UrgentRequest) => {
      if (!myPref || !myPref.notify_urgent) return true;
      const catOk =
        myPref.categories.length === 0 || myPref.categories.includes(req.category);
      const brandOk =
        myPref.brands.length === 0 ||
        myPref.brands.some((b) => b.toLowerCase() === req.brand.toLowerCase());
      return catOk && brandOk;
    },
    [myPref]
  );

  const visibleUrgent = useMemo(() => {
    return urgentRequests.filter((r) => {
      if (new Date(r.expires_at).getTime() <= nowMs && r.status === "open") return false;
      if (onlyMatchedUrgent && currentUser && r.requester_id !== currentUser.id) {
        return isMatchedToMe(r);
      }
      return true;
    });
  }, [urgentRequests, nowMs, onlyMatchedUrgent, currentUser, isMatchedToMe]);

  const filteredListings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return listings.filter((i) => {
      if (activeTab !== "all" && i.category !== activeTab) return false;
      if (q) {
        const hay = `${i.title} ${i.brand} ${i.model} ${i.city}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [listings, activeTab, search]);

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#070514] text-slate-300 text-sm">
        Yükleniyor...
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#070514] text-slate-100 px-4 py-8">
        <div className="mx-auto max-w-5xl">
          <section className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-400/35 bg-gradient-to-r from-[#1c103b] via-[#27134e] to-[#170d2e] px-5 py-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                B2B SPONSORLU REKLAM ALANI
              </p>
              <h1 className="text-base font-bold text-white">
                Toptancınız, Distribütörünüz veya Acil Havuz Desteğiniz Burada Yer Alsın
              </h1>
            </div>
            <a
              href="mailto:reklam@cepio.net"
              className="rounded-lg bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950"
            >
              B2B Reklam Ver
            </a>
          </section>

          <form
            onSubmit={handleLogin}
            className="mx-auto max-w-md rounded-2xl border border-amber-400/35 bg-[#120c26] p-6 shadow-2xl"
          >
            <h2 className="text-lg font-bold text-amber-300">Toptan (B2B) Giriş</h2>
            {loginError && (
              <div className="mt-3 rounded-lg bg-rose-950/60 px-3 py-2 text-xs text-rose-200">
                {loginError}
              </div>
            )}
            <input
              type="email"
              required
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              placeholder="Onaylı E-posta"
              className="mt-4 w-full rounded-xl border border-violet-500/35 bg-[#0b071c] px-3 py-2.5 text-sm"
            />
            <input
              type="password"
              required
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              placeholder="Şifre"
              className="mt-3 w-full rounded-xl border border-violet-500/35 bg-[#0b071c] px-3 py-2.5 text-sm"
            />
            <button
              type="submit"
              disabled={loginBusy}
              className="mt-4 w-full rounded-xl bg-amber-400 py-2.5 text-sm font-extrabold text-slate-950"
            >
              {loginBusy ? "Giriş yapılıyor..." : "Toptan Pazarına Gir"}
            </button>
            <button
              type="button"
              onClick={() => router.push("/")}
              className="mt-3 w-full rounded-xl border border-white/15 py-2 text-xs text-slate-300"
            >
              Perakende Vitrine Dön
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#070514] text-slate-100">
      <header className="sticky top-0 z-30 border-b border-violet-500/20 bg-[#0b071d]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="rounded-lg bg-violet-600 px-3 py-1.5 text-sm font-extrabold text-white">
              CEPIO B2B
            </span>
            <button
              type="button"
              onClick={() => setSection("market")}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                section === "market"
                  ? "bg-violet-600 text-white"
                  : "bg-[#130e2a] text-slate-300"
              }`}
            >
              Toptan Pazar
            </button>
            <button
              type="button"
              onClick={() => setSection("urgent")}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                section === "urgent"
                  ? "bg-amber-400 text-slate-950"
                  : "bg-amber-500/15 text-amber-200"
              }`}
            >
              Acil Havuz (2 Saat) • {visibleUrgent.length}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPrefsOpen(true)}
              className="rounded-lg border border-violet-400/40 bg-[#130e2a] px-3 py-2 text-xs font-semibold text-violet-200"
            >
              Eşleşme Seçimim
            </button>
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setModal("create_urgent");
              }}
              className="rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-slate-950"
            >
              + Acil Talep Aç
            </button>
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setModal("create_lot");
              }}
              className="rounded-lg bg-violet-600 px-3 py-2 text-xs font-bold text-white"
            >
              + Satış İlanı
            </button>
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setModal("create_buy_request");
              }}
              className="rounded-lg border border-white/20 px-3 py-2 text-xs font-semibold"
            >
              + Alış Talebi
            </button>
            <button
              type="button"
              onClick={() => router.push("/")}
              className="rounded-lg border border-white/15 px-3 py-2 text-xs text-slate-300"
            >
              Perakende
            </button>
            <button
              type="button"
              onClick={async () => {
                await supabase.auth.signOut();
                router.push("/");
              }}
              className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200"
            >
              Çıkış
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5">
        <section className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-400/35 bg-gradient-to-r from-[#1c103b] via-[#27134e] to-[#170d2e] px-5 py-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
              B2B SPONSORLU REKLAM ALANI
            </p>
            <h1 className="text-base font-bold text-white">
              Mağazalar Arası Acil Stok &amp; Toptan Havuzu — Seçmeli Eşleşme, 2 Saatlik Teklif Penceresi
            </h1>
          </div>
          <a
            href="mailto:reklam@cepio.net"
            className="rounded-lg bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950"
          >
            B2B Reklam Ver
          </a>
        </section>

        {toast && (
          <div className="mb-4 rounded-xl border border-emerald-500/40 bg-emerald-950/50 px-4 py-3 text-sm text-emerald-200">
            {toast}
          </div>
        )}

        {section === "urgent" ? (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={onlyMatchedUrgent}
                  onChange={(e) => setOnlyMatchedUrgent(e.target.checked)}
                />
                Sadece benim seçtiğim marka/kategori eşleşmeleri (kendi taleplerim hariç)
              </label>
              <span>Teklif verenler onaylanana kadar maskeli görünür • Süre: 2 saat</span>
            </div>

            {visibleUrgent.length === 0 ? (
              <div className="rounded-2xl border border-violet-500/25 bg-[#120c26] p-10 text-center text-sm text-slate-400">
                Aktif 2 saatlik acil talep bulunmuyor.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {visibleUrgent.map((req) => {
                  const offers = urgentOffers.filter((o) => o.request_id === req.id);
                  const isOwner = req.requester_id === currentUser.id;
                  const accepted = offers.find((o) => o.id === req.accepted_offer_id);

                  return (
                    <article
                      key={req.id}
                      className="rounded-2xl border border-violet-500/30 bg-[#120c26] p-5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-md bg-amber-400 px-2 py-0.5 text-[11px] font-extrabold text-slate-950">
                          {req.status === "matched"
                            ? "ONAYLANDI"
                            : `KALAN: ${formatRemaining(req.expires_at, nowMs)}`}
                        </span>
                        <span className="text-xs text-slate-400">
                          {req.city} / {req.district}
                        </span>
                      </div>

                      <h2 className="mt-2 text-base font-bold text-white">
                        {req.brand} {req.model} • {req.qty} adet
                      </h2>
                      <p className="text-xs text-violet-300">
                        Hedef: {Number(req.target_price).toLocaleString("tr-TR")} TL / adet • Açan: {req.requester_label}
                      </p>
                      {req.note && (
                        <p className="mt-2 text-xs text-slate-300">{req.note}</p>
                      )}

                      <div className="mt-4 space-y-2 border-t border-white/10 pt-3">
                        <p className="text-xs font-semibold text-slate-300">
                          Gelen Teklifler ({offers.length})
                        </p>
                        {offers.map((off, idx) => {
                          const revealed =
                            off.status === "accepted" ||
                            off.supplier_id === currentUser.id;
                          return (
                            <div
                              key={off.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0b071c] p-3 text-xs"
                            >
                              <div>
                                <p className="font-bold text-white">
                                  {revealed
                                    ? off.supplier_company
                                    : `Maskeli Teklif #${idx + 1}`}{" "}
                                  <span className="text-amber-300">
                                    • {Number(off.unit_price).toLocaleString("tr-TR")} TL
                                  </span>
                                </p>
                                <p className="text-slate-400">
                                  Stok: {off.available_qty} •{" "}
                                  {revealed
                                    ? `${off.supplier_city} • ${off.supplier_phone || "Tel gizli"}`
                                    : `${off.supplier_city} (Detay onayda açılır)`}
                                </p>
                              </div>

                              {isOwner &&
                                req.status === "open" &&
                                off.status === "pending" && (
                                  <button
                                    type="button"
                                    onClick={() => void handleAcceptOffer(req, off)}
                                    className="rounded-lg bg-emerald-400 px-3 py-1.5 text-[11px] font-extrabold text-slate-950 hover:bg-emerald-300"
                                  >
                                    Teklifi Onayla
                                  </button>
                                )}
                              {off.status === "accepted" && (
                                <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                                  Onaylandı
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2">
                        {!isOwner && req.status === "open" && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedUrgent(req);
                              setFormError(null);
                              setOPrice(String(req.target_price || ""));
                              setOQty(String(req.qty));
                              setONote("");
                              setModal("offer_urgent");
                            }}
                            className="rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-violet-500"
                          >
                            Maskeli Teklif Ver
                          </button>
                        )}
                        {(accepted || isOwner) && (
                          <button
                            type="button"
                            onClick={() => void openUrgentThread(req)}
                            className="rounded-lg border border-amber-400/50 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-200"
                          >
                            Özel Mesajlaşma
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        ) : (
          <section>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ["all", "Tümü"],
                    ["lot", "Telefon Lot"],
                    ["accessory", "Aksesuar Koli"],
                    ["wearable", "Giyilebilir"],
                    ["repair", "Servis Parça"],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setActiveTab(k)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                      activeTab === k
                        ? "bg-violet-600 text-white"
                        : "bg-[#130e2a] text-slate-300"
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Marka, model veya il ara..."
                className="w-60 rounded-xl border border-violet-500/30 bg-[#130e2a] px-3 py-2 text-xs"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredListings.map((item) => (
                <article
                  key={item.id}
                  onClick={() => void openListingDetail(item)}
                  className="cursor-pointer overflow-hidden rounded-2xl border border-violet-500/25 bg-[#120c26] p-4 hover:border-violet-400/70"
                >
                  <div className="flex items-center justify-between text-[11px] font-bold text-amber-300">
                    <span>
                      {item.trade_type === "buy" ? "ALIŞ TALEBİ" : "SATIŞ LOTU"}
                    </span>
                    <span className="text-violet-300">
                      {item.has_invoice ? "Faturalı" : "Belgesiz"}
                    </span>
                  </div>
                  <h2 className="mt-2 text-base font-bold text-white">
                    {item.title}
                  </h2>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-400">
                    {item.description}
                  </p>
                  <div className="mt-4 flex items-end justify-between border-t border-white/10 pt-3">
                    <div>
                      <p className="text-lg font-extrabold text-white">
                        {Number(item.price).toLocaleString("tr-TR")} TL / adet
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Min {item.min_order_qty ?? 5} • Stok {item.stock_qty ?? 20} •{" "}
                        {item.city}/{item.district}
                      </p>
                    </div>
                    <span className="rounded-lg border border-violet-500/35 px-2.5 py-1 text-xs text-violet-200">
                      İncele
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
      </main>

      <SupplierPrefsModal
        open={prefsOpen}
        userId={currentUser.id}
        userEmail={currentUser.email || ""}
        onClose={() => setPrefsOpen(false)}
        onSaved={() => {
          void loadAll(currentUser.id);
          showToast("Eşleşme tercihleriniz güncellendi.");
        }}
      />

      {/* Toptan İncele Detay Modalı */}
      {modal === "detail" && selectedListing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-violet-500/40 bg-[#130d29] p-6 text-white shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-violet-300">
                  <span>
                    {selectedListing.trade_type === "buy"
                      ? "ALIŞ TALEBİ"
                      : "SATIŞ LOTU"}
                  </span>
                  <span>•</span>
                  <span>
                    {CATEGORY_LABELS[selectedListing.category] ??
                      selectedListing.category}
                  </span>
                  <span>•</span>
                  <span>
                    {selectedListing.city} / {selectedListing.district}
                  </span>
                </div>
                <h2 className="mt-1 text-xl font-bold text-white">
                  {selectedListing.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-lg border border-white/20 px-3 py-1.5 text-xs hover:bg-white/10"
              >
                Kapat
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <div className="aspect-[4/3] w-full overflow-hidden rounded-xl border border-violet-500/25 bg-[#090517]">
                  {selectedListing.images?.[detailImageIdx] ? (
                    <img
                      src={selectedListing.images[detailImageIdx]}
                      alt={selectedListing.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-slate-400">
                      Görsel yok
                    </div>
                  )}
                </div>
                {selectedListing.images && selectedListing.images.length > 1 && (
                  <div className="mt-2 flex gap-2 overflow-x-auto">
                    {selectedListing.images.map((img, idx) => (
                      <button
                        key={`${img}-${idx}`}
                        type="button"
                        onClick={() => setDetailImageIdx(idx)}
                        className={`h-14 w-20 shrink-0 overflow-hidden rounded-lg border ${
                          detailImageIdx === idx
                            ? "border-amber-400"
                            : "border-white/15 opacity-70"
                        }`}
                      >
                        <img
                          src={img}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-4">
                <div className="rounded-xl border border-violet-500/25 bg-[#0b071c] p-4">
                  <p className="text-2xl font-extrabold text-amber-300">
                    {Number(selectedListing.price).toLocaleString("tr-TR")} TL / adet
                  </p>
                  <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <dt className="text-slate-400">Marka / Model</dt>
                      <dd className="font-semibold text-white">
                        {selectedListing.brand} {selectedListing.model}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Fatura Durumu</dt>
                      <dd className="font-semibold text-white">
                        {selectedListing.has_invoice ? "Faturalı" : "Belgesiz"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Min Sipariş</dt>
                      <dd className="font-semibold text-white">
                        {selectedListing.min_order_qty ?? 5} adet
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Stok / Adet</dt>
                      <dd className="font-semibold text-white">
                        {selectedListing.stock_qty ?? 20} adet
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="rounded-xl border border-violet-500/25 bg-[#0b071c] p-4 text-xs">
                  <p className="font-bold text-violet-200">Bayi / Satıcı Bilgisi</p>
                  <p className="mt-1 text-slate-300">
                    Konum: {selectedListing.city} / {selectedListing.district}
                  </p>
                  <p className="mt-1 text-slate-300">
                    Hesap:{" "}
                    {selectedListing.user_id
                      ? `Onaylı Üye (${selectedListing.user_id.slice(0, 8)})`
                      : "CEPIO B2B"}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {selectedListing.phone && (
                      <a
                        href={`tel:${selectedListing.phone}`}
                        className="rounded-lg bg-violet-600 px-3 py-1.5 font-semibold text-white hover:bg-violet-500"
                      >
                        Ara: {selectedListing.phone}
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setInquiryQty(String(selectedListing.min_order_qty ?? 5));
                        setInquiryNote("");
                        setInquirySent(false);
                        setModal("inquiry");
                      }}
                      className="rounded-lg bg-amber-400 px-3 py-1.5 font-extrabold text-slate-950 hover:bg-amber-300"
                    >
                      Talep Oluştur
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-5 rounded-xl border border-white/10 bg-[#0b071c] p-4">
              <p className="text-xs font-bold text-violet-200">
                Lot / Talep Açıklaması
              </p>
              <p className="mt-1.5 whitespace-pre-line text-sm text-slate-200">
                {selectedListing.description || "Açıklama girilmemiş."}
              </p>
            </div>

            <div className="mt-5 rounded-xl border border-violet-500/30 bg-[#0b071c] p-4">
              <p className="text-xs font-bold text-amber-300">
                Alıcı – Satıcı Mesaj Kutusu
              </p>
              {detailMsgFeedback && (
                <p className="mt-2 text-xs text-emerald-300">{detailMsgFeedback}</p>
              )}
              <div className="mt-3 max-h-40 space-y-2 overflow-y-auto">
                {detailMessages.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Henüz mesaj yok. Lot adedi, fatura veya teslimat için mesaj
                    yazabilirsin.
                  </p>
                ) : (
                  detailMessages.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-lg border border-white/10 bg-[#130d29] p-2.5 text-xs"
                    >
                      <div className="flex justify-between text-slate-400">
                        <span className="font-semibold text-violet-200">
                          {m.sender}
                        </span>
                        <span>
                          {new Date(m.created_at).toLocaleTimeString("tr-TR")}
                        </span>
                      </div>
                      <p className="mt-1 text-slate-100">{m.body}</p>
                    </div>
                  ))
                )}
              </div>
              <form
                onSubmit={handleSendDetailMessage}
                className="mt-3 flex gap-2"
              >
                <input
                  type="text"
                  value={detailMsgInput}
                  onChange={(e) => setDetailMsgInput(e.target.value)}
                  placeholder="Satıcıya veya alıcıya mesaj yazın..."
                  className="flex-1 rounded-xl border border-violet-500/35 bg-[#130d29] px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  disabled={detailMsgBusy}
                  className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
                >
                  {detailMsgBusy ? "Gönderiliyor..." : "Gönder"}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Hızlı Talep Modalı */}
      {modal === "inquiry" && selectedListing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md rounded-2xl border border-violet-500/40 bg-[#130d29] p-6 text-white shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold">Talep Oluştur</h2>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-lg border border-white/20 px-2.5 py-1 text-xs"
              >
                Kapat
              </button>
            </div>
            <p className="mb-3 text-xs text-slate-300">{selectedListing.title}</p>
            {inquirySent ? (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/50 p-4 text-sm text-emerald-200">
                Talebiniz alındı. İlan sahibi en kısa sürede dönüş yapacaktır.
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setInquirySent(true);
                }}
                className="space-y-3"
              >
                <input
                  type="number"
                  min={1}
                  value={inquiryQty}
                  onChange={(e) => setInquiryQty(e.target.value)}
                  placeholder="Talep Edilen Adet"
                  className="w-full rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm text-white"
                />
                <textarea
                  rows={3}
                  value={inquiryNote}
                  onChange={(e) => setInquiryNote(e.target.value)}
                  placeholder="Teslimat, fatura veya teklif notunuz..."
                  className="w-full rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm text-white"
                />
                <button
                  type="submit"
                  className="w-full rounded-xl bg-violet-600 py-2.5 text-sm font-bold text-white hover:bg-violet-500"
                >
                  Talebi Gönder
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Acil Talep Aç Modalı */}
      {modal === "create_urgent" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <form
            onSubmit={handleCreateUrgent}
            className="w-full max-w-lg space-y-3 rounded-2xl border border-amber-400/40 bg-[#130d29] p-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-amber-300">
                2 Saatlik Acil Talep Aç
              </h2>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded border border-white/20 px-2 py-1 text-xs"
              >
                Kapat
              </button>
            </div>
            {formError && <p className="text-xs text-rose-300">{formError}</p>}
            <div className="grid grid-cols-2 gap-3">
              <select
                value={uCat}
                onChange={(e) => setUCat(e.target.value)}
                className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
              >
                <option value="lot">Telefon Lot</option>
                <option value="accessory">Aksesuar Koli</option>
                <option value="wearable">Giyilebilir</option>
                <option value="repair">Servis Parça</option>
              </select>
              <input
                type="text"
                required
                value={uBrand}
                onChange={(e) => setUBrand(e.target.value)}
                placeholder="Marka (Apple, Samsung...)"
                className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                value={uModel}
                onChange={(e) => setUModel(e.target.value)}
                placeholder="Model"
                className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
              />
              <input
                type="number"
                min={1}
                required
                value={uQty}
                onChange={(e) => setUQty(e.target.value)}
                placeholder="Adet"
                className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
              />
              <input
                type="number"
                min={0}
                required
                value={uTargetPrice}
                onChange={(e) => setUTargetPrice(e.target.value)}
                placeholder="Hedef Fiyat (TL)"
                className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={uCity}
                onChange={(e) => setUCity(e.target.value)}
                placeholder="İl"
                className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
              />
            </div>
            <textarea
              rows={2}
              value={uNote}
              onChange={(e) => setUNote(e.target.value)}
              placeholder="Acil müşteri / fatura / teslim notu..."
              className="w-full rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-amber-400 py-2.5 text-sm font-extrabold text-slate-950"
            >
              {submitting
                ? "Gönderiliyor..."
                : "Onayla ve Eşleşenlere Gönder (2 Saat)"}
            </button>
          </form>
        </div>
      )}

      {/* Maskeli Teklif Ver Modalı */}
      {modal === "offer_urgent" && selectedUrgent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <form
            onSubmit={handleSubmitOffer}
            className="w-full max-w-md space-y-3 rounded-2xl border border-violet-500/40 bg-[#130d29] p-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Maskeli Teklif Ver</h2>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded border border-white/20 px-2 py-1 text-xs"
              >
                Kapat
              </button>
            </div>
            <p className="text-xs text-slate-300">
              {selectedUrgent.brand} {selectedUrgent.model} • {selectedUrgent.qty}{" "}
              adet
            </p>
            {formError && <p className="text-xs text-rose-300">{formError}</p>}
            <input
              type="text"
              required
              value={oCompany}
              onChange={(e) => setOCompany(e.target.value)}
              placeholder="Mağaza / Toptancı Adı (onayda açılır)"
              className="w-full rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={oPhone}
              onChange={(e) => setOPhone(e.target.value)}
              placeholder="Telefon (onayda açılır)"
              className="w-full rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                required
                value={oPrice}
                onChange={(e) => setOPrice(e.target.value)}
                placeholder="Birim Teklif (TL)"
                className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
              />
              <input
                type="number"
                min={1}
                required
                value={oQty}
                onChange={(e) => setOQty(e.target.value)}
                placeholder="Hazır Adet"
                className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
              />
            </div>
            <input
              type="text"
              value={oCity}
              onChange={(e) => setOCity(e.target.value)}
              placeholder="İl"
              className="w-full rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
            />
            <textarea
              rows={2}
              value={oNote}
              onChange={(e) => setONote(e.target.value)}
              placeholder="Kurye / elden teslim notu..."
              className="w-full rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-violet-600 py-2.5 text-sm font-bold text-white"
            >
              {submitting ? "Gönderiliyor..." : "Teklifi İlet"}
            </button>
          </form>
        </div>
      )}

      {/* Onay Sonrası Özel Mesajlaşma */}
      {modal === "urgent_thread" && selectedUrgent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-amber-400/40 bg-[#130d29] p-6">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="text-base font-bold text-amber-300">
                Özel Mesajlaşma • {selectedUrgent.brand} {selectedUrgent.model}
              </h2>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded border border-white/20 px-2 py-1 text-xs"
              >
                Kapat
              </button>
            </div>
            <div className="mt-3 max-h-60 space-y-2 overflow-y-auto">
              {urgentMessages.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Henüz mesaj yok. Teslimat ve fatura detayını buradan yazın.
                </p>
              ) : (
                urgentMessages.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl border border-white/10 bg-[#0b071c] p-3 text-xs"
                  >
                    <p className="font-semibold text-violet-200">
                      {m.sender_label}
                    </p>
                    <p className="mt-1 text-white">{m.body}</p>
                  </div>
                ))
              )}
            </div>
            <form
              onSubmit={handleSendUrgentMessage}
              className="mt-3 flex gap-2"
            >
              <input
                type="text"
                value={msgText}
                onChange={(e) => setMsgText(e.target.value)}
                placeholder="Mesaj yaz..."
                className="flex-1 rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950"
              >
                Gönder
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Satış / Alış İlan Modalı */}
      {(modal === "create_lot" || modal === "create_buy_request") && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <form
            onSubmit={(e) =>
              handleCreateMarket(
                e,
                modal === "create_buy_request" ? "buy" : "sell"
              )
            }
            className="w-full max-w-lg space-y-3 rounded-2xl border border-violet-500/40 bg-[#130d29] p-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">
                {modal === "create_buy_request"
                  ? "Yeni Alış Talebi"
                  : "Yeni Toptan Satış İlanı"}
              </h2>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded border border-white/20 px-2 py-1 text-xs"
              >
                Kapat
              </button>
            </div>
            {formError && <p className="text-xs text-rose-300">{formError}</p>}
            <div className="grid grid-cols-2 gap-3">
              <select
                value={fCat}
                onChange={(e) =>
                  setFCat(e.target.value as Exclude<WholesaleCategory, "all">)
                }
                className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
              >
                <option value="lot">Telefon Lot</option>
                <option value="accessory">Aksesuar Koli</option>
                <option value="wearable">Giyilebilir</option>
                <option value="repair">Servis Parça</option>
              </select>
              <input
                type="number"
                required
                value={fPrice}
                onChange={(e) => setFPrice(e.target.value)}
                placeholder="Birim Fiyat (TL)"
                className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                value={fBrand}
                onChange={(e) => setFBrand(e.target.value)}
                placeholder="Marka"
                className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                value={fModel}
                onChange={(e) => setFModel(e.target.value)}
                placeholder="Model"
                className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
              />
              <input
                type="number"
                min={1}
                value={fMinQty}
                onChange={(e) => setFMinQty(e.target.value)}
                placeholder="Min Adet"
                className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
              />
              <input
                type="number"
                min={1}
                value={fStockQty}
                onChange={(e) => setFStockQty(e.target.value)}
                placeholder="Stok"
                className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={fCity}
                onChange={(e) => setFCity(e.target.value)}
                placeholder="İl"
                className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={fDistrict}
                onChange={(e) => setFDistrict(e.target.value)}
                placeholder="İlçe"
                className="rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
              />
            </div>
            <textarea
              rows={3}
              required
              value={fDesc}
              onChange={(e) => setFDesc(e.target.value)}
              placeholder="Fatura, garanti, koli detayı..."
              className="w-full rounded-xl border border-violet-500/30 bg-[#0b071c] px-3 py-2 text-sm"
            />
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={fHasInvoice}
                onChange={(e) => setFHasInvoice(e.target.checked)}
              />
              Faturalı
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-violet-600 py-2.5 text-sm font-bold text-white"
            >
              {submitting ? "Kaydediliyor..." : "Yayınla"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}