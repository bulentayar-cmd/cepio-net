"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import SupplierPrefsModal from "@/components/SupplierPrefsModal";
import B2bStockAlertCard from "@/components/B2bStockAlertCard";

type PageSection = "market" | "urgent";
type WholesaleCategory = "all" | "low_qty" | "lot" | "accessory" | "wearable" | "repair";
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
  id: number | string;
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
  cosmetic_grade?: string | null;
  replaced_parts?: string | null;
  imei_checked?: boolean | null;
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
  supplier_phone: string | null;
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

const BRAND_CATALOG = [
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
];

const CITY_CATALOG = [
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
];

const CATEGORY_LABELS: Record<string, string> = {
  all: "Tümü",
  low_qty: "Düşük Adet / Tekli",
  lot: "Telefon (Lot / Tekli)",
  phone: "Telefon (Lot / Tekli)",
  telefon: "Telefon (Lot / Tekli)",
  accessory: "Aksesuar (Koli / Paket)",
  aksesuar: "Aksesuar (Koli / Paket)",
  wearable: "Giyilebilir Teknoloji",
  repair: "Servis Parça",
};

function formatRemaining(expiresAt: string, nowMs: number): string {
  if (!nowMs) return "02:00:00";
  const diff = new Date(expiresAt).getTime() - nowMs;
  if (diff <= 0) return "Süre doldu";
  const totalSec = Math.floor(diff / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function ToptanPage() {
  const router = useRouter();

  const [authChecked, setAuthChecked] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [section, setSection] = useState<PageSection>("market");
  const [nowMs, setNowMs] = useState<number>(0);

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginBusy, setLoginBusy] = useState(false);
  const [showLoginPass, setShowLoginPass] = useState(false);

  const [listings, setListings] = useState<WholesaleListing[]>([]);
  const [urgentRequests, setUrgentRequests] = useState<UrgentRequest[]>([]);
  const [urgentOffers, setUrgentOffers] = useState<UrgentOffer[]>([]);
  const [urgentMessages, setUrgentMessages] = useState<UrgentMessage[]>([]);
  const [myPref, setMyPref] = useState<SupplierPref | null>(null);
  const [onlyMatchedUrgent, setOnlyMatchedUrgent] = useState(true);

  const [activeTab, setActiveTab] = useState<WholesaleCategory>("all");
  const [search, setSearch] = useState("");
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [modal, setModal] = useState<ModalMode>(null);
  const [selectedListing, setSelectedListing] = useState<WholesaleListing | null>(null);
  const [selectedUrgent, setSelectedUrgent] = useState<UrgentRequest | null>(null);

  const [detailImageIdx, setDetailImageIdx] = useState(0);
  const [detailMessages, setDetailMessages] = useState<DetailMessage[]>([]);
  const [detailMsgInput, setDetailMsgInput] = useState("");
  const [detailMsgBusy, setDetailMsgBusy] = useState(false);
  const [detailMsgFeedback, setDetailMsgFeedback] = useState<string | null>(null);

  const [inquiryQty, setInquiryQty] = useState("1");
  const [inquiryOrderMode, setInquiryOrderMode] = useState<"low_qty" | "lot">("low_qty");
  const [inquiryNote, setInquiryNote] = useState("");
  const [inquiryBusy, setInquiryBusy] = useState(false);
  const [inquirySent, setInquirySent] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Satış / Alış formu
  const [fCat, setFCat] = useState<Exclude<WholesaleCategory, "all" | "low_qty">>("lot");
  const [fBrandSel, setFBrandSel] = useState("Apple");
  const [fBrandCustom, setFBrandCustom] = useState("");
  const [fModel, setFModel] = useState("");
  const [fPrice, setFPrice] = useState("");
  const [fMinQty, setFMinQty] = useState("1");
  const [fStockQty, setFStockQty] = useState("20");
  const [fHasInvoice, setFHasInvoice] = useState(true);
  const [fCosmetic, setFCosmetic] = useState("A (Çok Temiz)");
  const [fReplacedParts, setFReplacedParts] = useState("Değişensiz / Orijinal");
  const [fImeiChecked, setFImeiChecked] = useState(true);
  const [fCitySel, setFCitySel] = useState("İstanbul");
  const [fCityCustom, setFCityCustom] = useState("");
  const [fDistrict, setFDistrict] = useState("Kadıköy");
  const [fDesc, setFDesc] = useState("");

  // Acil Talep formu
  const [uCat, setUCat] = useState("lot");
  const [uBrandSel, setUBrandSel] = useState("Apple");
  const [uBrandCustom, setUBrandCustom] = useState("");
  const [uModel, setUModel] = useState("");
  const [uQty, setUQty] = useState("1");
  const [uTargetPrice, setUTargetPrice] = useState("");
  const [uCitySel, setUCitySel] = useState("İstanbul");
  const [uCityCustom, setUCityCustom] = useState("");
  const [uDistrict, setUDistrict] = useState("Kadıköy");
  const [uNote, setUNote] = useState("");

  // Maskeli Teklif formu
  const [oCompany, setOCompany] = useState("");
  const [oPhone, setOPhone] = useState("");
  const [oCity, setOCity] = useState("İstanbul");
  const [oPrice, setOPrice] = useState("");
  const [oQty, setOQty] = useState("1");
  const [oNote, setONote] = useState("");

  const [msgText, setMsgText] = useState("");

  useEffect(() => {
    setNowMs(Date.now());
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3500);
  }, []);

  const loadAll = useCallback(async (uid: string) => {
    const [lRes, rRes, oMaskedRes, pRes] = await Promise.all([
      supabase.from("listings").select("*").order("created_at", { ascending: false }),
      supabase.from("urgent_requests").select("*").order("created_at", { ascending: false }),
      supabase.from("urgent_offers_masked").select("*").order("created_at", { ascending: true }),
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
    if (!oMaskedRes.error && oMaskedRes.data) {
      setUrgentOffers(oMaskedRes.data as UrgentOffer[]);
    } else {
      const { data: oFallback } = await supabase
        .from("urgent_offers")
        .select("*")
        .order("created_at", { ascending: true });
      if (oFallback) setUrgentOffers(oFallback as UrgentOffer[]);
    }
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
        setDetailMsgFeedback(`Mesaj kaydedilemedi: ${error.message}`);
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
        setDetailMsgInput("");
      }
    } finally {
      setDetailMsgBusy(false);
    }
  };

  const handleSubmitInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !selectedListing) return;
    setInquiryBusy(true);
    try {
      const { error } = await supabase.from("b2b_inquiries").insert({
        listing_id: String(selectedListing.id),
        buyer_id: currentUser.id,
        buyer_email: currentUser.email ?? null,
        order_mode: inquiryOrderMode,
        qty: Math.max(1, Number(inquiryQty) || 1),
        note: inquiryNote.trim(),
        status: "pending",
      });
      if (error) {
        showToast(`Talep kaydedilemedi: ${error.message}`);
        return;
      }
      setInquirySent(true);
    } finally {
      setInquiryBusy(false);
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
    const finalBrand = fBrandSel === "Diğer (Elle Yaz)" ? fBrandCustom.trim() : fBrandSel;
    const finalCity = fCitySel === "Diğer (Elle Yaz)" ? fCityCustom.trim() : fCitySel;
    if (!finalBrand || !fModel.trim()) {
      setFormError("Marka ve model alanları zorunludur.");
      return;
    }

    setSubmitting(true);
    try {
      const prefix = mode === "buy" ? "[ALIŞ TALEBİ] " : "";
      const { data, error } = await supabase
        .from("listings")
        .insert({
          title: `${prefix}${finalBrand} ${fModel.trim()}`,
          brand: finalBrand,
          model: fModel.trim(),
          category: fCat,
          price: Number(fPrice),
          city: finalCity || "İstanbul",
          district: fDistrict.trim() || "Kadıköy",
          description: fDesc.trim(),
          is_wholesale: true,
          min_order_qty: Math.max(1, Number(fMinQty) || 1),
          stock_qty: Math.max(1, Number(fStockQty) || 1),
          has_invoice: fHasInvoice,
          cosmetic_grade: fCosmetic,
          replaced_parts: fReplacedParts,
          imei_checked: fImeiChecked,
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
    const finalBrand = uBrandSel === "Diğer (Elle Yaz)" ? uBrandCustom.trim() : uBrandSel;
    const finalCity = uCitySel === "Diğer (Elle Yaz)" ? uCityCustom.trim() : uCitySel;
    if (!finalBrand || !uModel.trim()) {
      setFormError("Marka ve model alanları zorunludur.");
      return;
    }

    setSubmitting(true);
    try {
      const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
      const { data, error } = await supabase
        .from("urgent_requests")
        .insert({
          requester_id: currentUser.id,
          requester_label: currentUser.email?.split("@")[0] || "Mağaza",
          category: uCat,
          brand: finalBrand,
          model: uModel.trim(),
          qty: Math.max(1, Number(uQty) || 1),
          target_price: Number(uTargetPrice) || 0,
          city: finalCity || "İstanbul",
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
      showToast("acil talep onaylandı ve eşleşen tedarikçilere iletildi.");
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
      const { error } = await supabase.from("urgent_offers").insert({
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
      });
      if (error) {
        setFormError(error.message);
        return;
      }
      await loadAll(currentUser.id);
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

    await loadAll(currentUser.id);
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
      if (nowMs && new Date(r.expires_at).getTime() <= nowMs && r.status === "open") {
        return false;
      }
      if (onlyMatchedUrgent && currentUser && r.requester_id !== currentUser.id) {
        return isMatchedToMe(r);
      }
      return true;
    });
  }, [urgentRequests, nowMs, onlyMatchedUrgent, currentUser, isMatchedToMe]);

  const filteredListings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return listings.filter((i) => {
      if (activeTab === "low_qty") {
        const minQ = i.min_order_qty ?? 1;
        if (minQ > 5) return false;
      } else if (activeTab !== "all" && i.category !== activeTab) {
        return false;
      }
      if (q) {
        const hay = `${i.title} ${i.brand} ${i.model} ${i.city}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [listings, activeTab, search]);

  const inputClass =
    "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 placeholder:text-slate-500 focus:border-violet-700 focus:outline-none";

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F7FB] text-slate-800 text-sm font-semibold">
        Yükleniyor...
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#F6F7FB] text-slate-900 px-4 py-8">
        <div className="mx-auto max-w-5xl">
          <form
            onSubmit={handleLogin}
            className="mx-auto max-w-md rounded-2xl border border-slate-300 bg-white p-6 shadow-xl"
          >
            <h1 className="text-lg font-extrabold text-amber-800">Toptan (B2B) Giriş</h1>
            {loginError && (
              <div className="mt-3 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800">
                {loginError}
              </div>
            )}
            <input
              type="email"
              required
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              placeholder="Onaylı E-posta"
              className={`mt-4 ${inputClass}`}
            />
            <input
              type={showLoginPass ? "text" : "password"} required value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              placeholder="Şifre"
              className={`mt-3 ${inputClass}`}
            />
            <button
              type="submit"
              disabled={loginBusy}
              className="mt-4 w-full rounded-xl bg-amber-400 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-amber-300"
            >
              {loginBusy ? "Giriş yapılıyor..." : "Toptan Pazarına Gir"}
            </button>
            <button
              type="button"
              onClick={() => router.push("/")}
              className="mt-3 w-full rounded-xl border border-slate-300 bg-slate-50 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100"
            >
              Perakende Vitrine Dön
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7FB] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-violet-300 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-violet-700 px-3 py-1.5 text-sm font-extrabold text-white">
              CEPIO B2B
            </span>
            <button
              type="button"
              onClick={() => setSection("market")}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                section === "market"
                  ? "bg-violet-700 text-white"
                  : "border border-slate-300 bg-slate-100 text-slate-900 hover:bg-slate-200"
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
                  : "border border-amber-400 bg-amber-100 text-amber-950 hover:bg-amber-200"
              }`}
            >
              Acil Havuz (2 Saat) • {visibleUrgent.length}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPrefsOpen(true)}
              className="rounded-lg border border-violet-400 bg-violet-50 px-3 py-2 text-xs font-bold text-violet-900 hover:bg-violet-100"
            >
              Eşleşme Seçimim
            </button>
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setModal("create_urgent");
              }}
              className="rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
            >
              + Acil / Tekli Talep Aç
            </button>
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setModal("create_lot");
              }}
              className="rounded-lg bg-violet-700 px-3 py-2 text-xs font-bold text-white hover:bg-violet-600"
            >
              + Satış İlanı
            </button>
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setModal("create_buy_request");
              }}
              className="rounded-lg border border-slate-400 bg-white px-3 py-2 text-xs font-bold text-slate-900 hover:bg-slate-100"
            >
              + Alış Talebi
            </button>
            <button
              type="button"
              onClick={() => router.push("/")}
              className="rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-xs font-bold text-slate-900 hover:bg-slate-200"
            >
              Perakende
            </button>
            <button
              type="button"
              onClick={async () => {
                await supabase.auth.signOut();
                router.push("/");
              }}
              className="rounded-lg border border-rose-400 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-900 hover:bg-rose-100"
            >
              Çıkış
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5">
        {toast && (
          <div className="mb-4 rounded-xl border border-emerald-400 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-900">
            {toast}
          </div>
        )}

        {section === "urgent" ? (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-800">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={onlyMatchedUrgent}
                  onChange={(e) => setOnlyMatchedUrgent(e.target.checked)}
                />
                Sadece benim seçtiğim marka/kategori eşleşmeleri
              </label>
              <span>Teklif verenler onaylanana kadar maskeli görünür • Süre: 2 saat</span>
            </div>

            {visibleUrgent.length === 0 ? (
              <div className="rounded-2xl border border-slate-300 bg-white p-10 text-center text-sm font-semibold text-slate-700">
                Aktif 2 saatlik acil veya düşük adetli talep bulunmuyor.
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
                      className="rounded-2xl border border-slate-300 bg-white p-5 shadow-sm"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-md bg-amber-400 px-2 py-0.5 text-[11px] font-extrabold text-slate-950">
                          {req.status === "matched"
                            ? "ONAYLANDI"
                            : `KALAN: ${formatRemaining(req.expires_at, nowMs)}`}
                        </span>
                        <span className="text-xs font-semibold text-slate-600">
                          {req.city} / {req.district}
                        </span>
                      </div>

                      <h2 className="mt-2 text-base font-extrabold text-slate-950">
                        {req.brand} {req.model} • {req.qty} adet
                      </h2>
                      <p className="text-xs font-bold text-violet-800">
                        Hedef: {Number(req.target_price).toLocaleString("tr-TR")} TL / adet • Açan: {req.requester_label}
                      </p>

                      <div className="mt-4 space-y-2 border-t border-slate-200 pt-3">
                        {offers.map((off, idx) => {
                          const revealed =
                            off.status === "accepted" || off.supplier_id === currentUser.id;
                          return (
                            <div
                              key={off.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                            >
                              <div>
                                <p className="font-bold text-slate-950">
                                  {revealed ? off.supplier_company : `Maskeli Teklif #${idx + 1}`}{" "}
                                  <span className="text-amber-800">
                                    • {Number(off.unit_price).toLocaleString("tr-TR")} TL
                                  </span>
                                </p>
                                <p className="text-slate-600">
                                  Stok: {off.available_qty} •{" "}
                                  {revealed
                                    ? `${off.supplier_city} • ${off.supplier_phone || "Tel gizli"}`
                                    : `${off.supplier_city} (Detay onayda açılır)`}
                                </p>
                              </div>
                              {isOwner && req.status === "open" && off.status === "pending" && (
                                <button
                                  type="button"
                                  onClick={() => void handleAcceptOffer(req, off)}
                                  className="rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-extrabold text-white"
                                >
                                  Teklifi Onayla
                                </button>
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
                            className="rounded-lg bg-violet-700 px-3.5 py-2 text-xs font-bold text-white"
                          >
                            Maskeli Teklif Ver
                          </button>
                        )}
                        {(accepted || isOwner) && (
                          <button
                            type="button"
                            onClick={() => void openUrgentThread(req)}
                            className="rounded-lg border border-amber-500 bg-amber-100 px-3.5 py-2 text-xs font-bold text-amber-950"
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
                    ["low_qty", "Düşük Adet / Tekli"],
                    ["lot", "Telefon (Lot / Tekli)"],
                    ["accessory", "Aksesuar (Koli / Paket)"],
                    ["wearable", "Giyilebilir Teknoloji"],
                    ["repair", "Servis Parça"],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setActiveTab(k)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                      activeTab === k
                        ? "bg-violet-700 text-white"
                        : "border border-slate-300 bg-white text-slate-900 hover:bg-slate-100"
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
                className="w-64 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 placeholder:text-slate-500 focus:border-violet-700 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredListings.map((item) => {
                const minQ = item.min_order_qty ?? 1;
                return (
                  <article
                    key={item.id}
                    onClick={() => void openListingDetail(item)}
                    className="cursor-pointer overflow-hidden rounded-2xl border border-slate-300 bg-white p-4 shadow-sm transition hover:border-violet-600"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold">
                      <span className="text-amber-800">
                        {item.trade_type === "buy" ? "ALIŞ TALEBİ" : minQ <= 5 ? "DÜŞÜK ADET UYGUN" : "SATIŞ LOTU"}
                      </span>
                      <span className="text-violet-800">
                        {item.has_invoice ? "Faturalı" : "Belgesiz"}
                      </span>
                    </div>
                    <h2 className="mt-2 text-base font-extrabold text-slate-950">{item.title}</h2>
                    <p className="mt-1 line-clamp-2 text-xs font-medium text-slate-700">
                      {item.description}
                    </p>
                    <div className="mt-4 flex items-end justify-between border-t border-slate-200 pt-3">
                      <div>
                        <p className="text-lg font-extrabold text-slate-950">
                          {Number(item.price).toLocaleString("tr-TR")} TL / adet
                        </p>
                        <p className="text-[11px] font-semibold text-slate-600">
                          Min {minQ} adet • Stok {item.stock_qty ?? 20} • {item.city}/{item.district}
                        </p>
                      </div>
                      <span className="rounded-lg border border-violet-400 bg-violet-50 px-2.5 py-1 text-xs font-bold text-violet-900">
                        İncele
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      
      <div className="mt-6">
        <B2bStockAlertCard listings={listings} />
      </div>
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

      {/* İncele Detay Modalı */}
      {modal === "detail" && selectedListing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-300 bg-white p-6 text-slate-900 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-xl font-extrabold text-slate-950">{selectedListing.title}</h2>
                <p className="text-xs font-bold text-violet-800">
                  {CATEGORY_LABELS[selectedListing.category] ?? selectedListing.category} •{" "}
                  {selectedListing.city} / {selectedListing.district}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-lg border border-slate-400 bg-white px-3 py-1.5 text-xs font-bold text-slate-900 hover:bg-slate-100"
              >
                Kapat
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <div className="aspect-[4/3] w-full overflow-hidden rounded-xl border border-slate-300 bg-[#E5E9F2]">
                  {selectedListing.images?.[detailImageIdx] ? (
                    <img
                      src={selectedListing.images[detailImageIdx]}
                      alt={selectedListing.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs font-bold text-slate-700">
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
                        className={`h-14 w-20 shrink-0 overflow-hidden rounded-lg border-2 ${
                          detailImageIdx === idx ? "border-amber-500" : "border-slate-300"
                        }`}
                      >
                        <img src={img} alt="" className="h-full w-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-4">
                <div className="rounded-xl border border-slate-300 bg-slate-50 p-4">
                  <p className="text-2xl font-extrabold text-amber-800">
                    {Number(selectedListing.price).toLocaleString("tr-TR")} TL / adet
                  </p>
                  <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <dt className="font-semibold text-slate-600">Min Sipariş</dt>
                      <dd className="font-bold text-slate-950">{selectedListing.min_order_qty ?? 1} adet</dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-slate-600">Stok / Adet</dt>
                      <dd className="font-bold text-slate-950">{selectedListing.stock_qty ?? 20} adet</dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-slate-600">Kozmetik</dt>
                      <dd className="font-bold text-slate-950">{selectedListing.cosmetic_grade || "—"}</dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-slate-600">IMEI Beyanı</dt>
                      <dd className="font-bold text-slate-950">
                        {selectedListing.imei_checked ? "Kontrol Edildi" : "Beyan Yok"}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="flex flex-wrap gap-2">
                  {selectedListing.phone && (
                    <a
                      href={`tel:${selectedListing.phone}`}
                      className="rounded-lg bg-violet-700 px-3 py-2 text-xs font-bold text-white"
                    >
                      Ara: {selectedListing.phone}
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setInquiryQty("1");
                      setInquiryOrderMode("low_qty");
                      setInquiryNote("");
                      setInquirySent(false);
                      setModal("inquiry");
                    }}
                    className="rounded-lg bg-amber-400 px-3 py-2 text-xs font-extrabold text-slate-950"
                  >
                    Düşük Adet / Talep Oluştur
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-5 rounded-xl border border-slate-300 bg-slate-50 p-4 text-sm font-medium text-slate-800">
              {selectedListing.description || "Açıklama girilmemiş."}
            </div>

            <div className="mt-5 rounded-xl border border-slate-300 bg-slate-50 p-4">
              <p className="text-xs font-extrabold text-amber-800">Alıcı – Satıcı Mesaj Kutusu</p>
              {detailMsgFeedback && (
                <p className="mt-2 text-xs font-bold text-emerald-800">{detailMsgFeedback}</p>
              )}
              <div className="mt-3 max-h-40 space-y-2 overflow-y-auto">
                {detailMessages.length === 0 ? (
                  <p className="text-xs font-medium text-slate-600">Henüz mesaj yok.</p>
                ) : (
                  detailMessages.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-lg border border-slate-300 bg-white p-2.5 text-xs text-slate-900"
                    >
                      <span className="font-bold text-violet-900">{m.sender}: </span>
                      <span>{m.body}</span>
                    </div>
                  ))
                )}
              </div>
              <form onSubmit={handleSendDetailMessage} className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={detailMsgInput}
                  onChange={(e) => setDetailMsgInput(e.target.value)}
                  placeholder="Mesaj yazın..."
                  className={inputClass}
                />
                <button
                  type="submit"
                  disabled={detailMsgBusy}
                  className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950"
                >
                  {detailMsgBusy ? "..." : "Gönder"}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Hızlı / Düşük Adetli Talep Modalı */}
      {modal === "inquiry" && selectedListing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-300 bg-white p-6 text-slate-900 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-950">Sipariş / Numune Talebi</h2>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded border border-slate-400 px-2.5 py-1 text-xs font-bold text-slate-900"
              >
                Kapat
              </button>
            </div>
            {inquirySent ? (
              <div className="rounded-xl border border-emerald-400 bg-emerald-50 p-4 text-sm font-bold text-emerald-900">
                Talebiniz veritabanına kaydedildi ({inquiryOrderMode === "low_qty" ? "Düşük Adet / Numune" : "Lot Siparişi"} • {inquiryQty} adet).
              </div>
            ) : (
              <form onSubmit={handleSubmitInquiry} className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setInquiryOrderMode("low_qty");
                      setInquiryQty("1");
                    }}
                    className={`rounded-xl py-2 text-xs font-bold ${
                      inquiryOrderMode === "low_qty"
                        ? "bg-amber-400 text-slate-950"
                        : "border border-slate-300 bg-slate-50 text-slate-800"
                    }`}
                  >
                    Düşük Adet (1+)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInquiryOrderMode("lot");
                      setInquiryQty(String(selectedListing.min_order_qty ?? 5));
                    }}
                    className={`rounded-xl py-2 text-xs font-bold ${
                      inquiryOrderMode === "lot"
                        ? "bg-violet-700 text-white"
                        : "border border-slate-300 bg-slate-50 text-slate-800"
                    }`}
                  >
                    Lot / Koli
                  </button>
                </div>
                <input
                  type="number"
                  min={1}
                  value={inquiryQty}
                  onChange={(e) => setInquiryQty(e.target.value)}
                  placeholder="Talep adedi (1+)"
                  className={inputClass}
                />
                <textarea
                  rows={3}
                  value={inquiryNote}
                  onChange={(e) => setInquiryNote(e.target.value)}
                  placeholder="Örn. 2 adet numune veya düşük adetli alım talebi..."
                  className={inputClass}
                />
                <button
                  type="submit"
                  disabled={inquiryBusy}
                  className="w-full rounded-xl bg-violet-700 py-2.5 text-sm font-bold text-white"
                >
                  {inquiryBusy ? "Kaydediliyor..." : "Talebi Gönder"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Acil / Düşük Adet Talep Aç Modalı */}
      {modal === "create_urgent" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4">
          <form
            onSubmit={handleCreateUrgent}
            className="w-full max-w-lg space-y-3 rounded-2xl border border-slate-300 bg-white p-6 text-slate-900 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-amber-800">Acil / Tekli Talep Aç</h2>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded border border-slate-400 px-2 py-1 text-xs font-bold text-slate-900"
              >
                Kapat
              </button>
            </div>
            {formError && <p className="text-xs font-bold text-rose-800">{formError}</p>}
            <div className="grid grid-cols-2 gap-3">
              <select value={uCat} onChange={(e) => setUCat(e.target.value)} className={inputClass}>
                <option value="lot">Telefon (Lot / Tekli)</option>
                <option value="accessory">Aksesuar (Koli / Paket)</option>
                <option value="wearable">Giyilebilir Teknoloji</option>
                <option value="repair">Servis Parça</option>
              </select>
              <select value={uBrandSel} onChange={(e) => setUBrandSel(e.target.value)} className={inputClass}>
                {BRAND_CATALOG.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
              {uBrandSel === "Diğer (Elle Yaz)" && (
                <input
                  type="text"
                  value={uBrandCustom}
                  onChange={(e) => setUBrandCustom(e.target.value)}
                  placeholder="Marka yazın..."
                  className={`col-span-2 ${inputClass}`}
                />
              )}
              <input
                type="text"
                required
                value={uModel}
                onChange={(e) => setUModel(e.target.value)}
                placeholder="Model"
                className={inputClass}
              />
              <input
                type="number"
                min={1}
                required
                value={uQty}
                onChange={(e) => setUQty(e.target.value)}
                placeholder="Adet (1+)"
                className={inputClass}
              />
              <input
                type="number"
                min={0}
                required
                value={uTargetPrice}
                onChange={(e) => setUTargetPrice(e.target.value)}
                placeholder="Hedef Fiyat (TL)"
                className={inputClass}
              />
              <select value={uCitySel} onChange={(e) => setUCitySel(e.target.value)} className={inputClass}>
                {CITY_CATALOG.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              {uCitySel === "Diğer (Elle Yaz)" && (
                <input
                  type="text"
                  value={uCityCustom}
                  onChange={(e) => setUCityCustom(e.target.value)}
                  placeholder="İl yazın..."
                  className={`col-span-2 ${inputClass}`}
                />
              )}
              <input
                type="text"
                value={uDistrict}
                onChange={(e) => setUDistrict(e.target.value)}
                placeholder="İlçe"
                className={`col-span-2 ${inputClass}`}
              />
            </div>
            <textarea
              rows={2}
              value={uNote}
              onChange={(e) => setUNote(e.target.value)}
              placeholder="Acil veya düşük adetli not..."
              className={inputClass}
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-amber-400 py-2.5 text-sm font-extrabold text-slate-950"
            >
              {submitting ? "Gönderiliyor..." : "Onayla ve Eşleşenlere Gönder (2 Saat)"}
            </button>
          </form>
        </div>
      )}

      {/* Maskeli Teklif Ver Modalı */}
      {modal === "offer_urgent" && selectedUrgent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4">
          <form
            onSubmit={handleSubmitOffer}
            className="w-full max-w-md space-y-3 rounded-2xl border border-slate-300 bg-white p-6 text-slate-900 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-950">Maskeli Teklif Ver</h2>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded border border-slate-400 px-2 py-1 text-xs font-bold text-slate-900"
              >
                Kapat
              </button>
            </div>
            {formError && <p className="text-xs font-bold text-rose-800">{formError}</p>}
            <input
              type="text"
              required
              value={oCompany}
              onChange={(e) => setOCompany(e.target.value)}
              placeholder="Mağaza / Toptancı Adı (onayda açılır)"
              className={inputClass}
            />
            <input
              type="text"
              value={oPhone}
              onChange={(e) => setOPhone(e.target.value)}
              placeholder="Telefon (onayda açılır)"
              className={inputClass}
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                required
                value={oPrice}
                onChange={(e) => setOPrice(e.target.value)}
                placeholder="Birim Teklif (TL)"
                className={inputClass}
              />
              <input
                type="number"
                min={1}
                required
                value={oQty}
                onChange={(e) => setOQty(e.target.value)}
                placeholder="Hazır Adet"
                className={inputClass}
              />
            </div>
            <input
              type="text"
              value={oCity}
              onChange={(e) => setOCity(e.target.value)}
              placeholder="İl"
              className={inputClass}
            />
            <textarea
              rows={2}
              value={oNote}
              onChange={(e) => setONote(e.target.value)}
              placeholder="Teslim notu..."
              className={inputClass}
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-violet-700 py-2.5 text-sm font-bold text-white"
            >
              {submitting ? "Gönderiliyor..." : "Teklifi İlet"}
            </button>
          </form>
        </div>
      )}

      {/* Özel Mesajlaşma */}
      {modal === "urgent_thread" && selectedUrgent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-300 bg-white p-6 text-slate-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-base font-extrabold text-amber-800">
                Özel Mesajlaşma • {selectedUrgent.brand} {selectedUrgent.model}
              </h2>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded border border-slate-400 px-2 py-1 text-xs font-bold text-slate-900"
              >
                Kapat
              </button>
            </div>
            <div className="mt-3 max-h-60 space-y-2 overflow-y-auto">
              {urgentMessages.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                >
                  <p className="font-bold text-violet-900">{m.sender_label}</p>
                  <p className="mt-1 text-slate-900">{m.body}</p>
                </div>
              ))}
            </div>
            <form onSubmit={handleSendUrgentMessage} className="mt-3 flex gap-2">
              <input
                type="text"
                value={msgText}
                onChange={(e) => setMsgText(e.target.value)}
                placeholder="Mesaj yaz..."
                className={inputClass}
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4">
          <form
            onSubmit={(e) =>
              handleCreateMarket(e, modal === "create_buy_request" ? "buy" : "sell")
            }
            className="max-h-[92vh] w-full max-w-lg overflow-y-auto space-y-3 rounded-2xl border border-slate-300 bg-white p-6 text-slate-900 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-950">
                {modal === "create_buy_request"
                  ? "Yeni Alış Talebi"
                  : "Yeni Toptan Satış İlanı"}
              </h2>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded border border-slate-400 px-2 py-1 text-xs font-bold text-slate-900"
              >
                Kapat
              </button>
            </div>
            {formError && <p className="text-xs font-bold text-rose-800">{formError}</p>}
            <div className="grid grid-cols-2 gap-3">
              <select
                value={fCat}
                onChange={(e) =>
                  setFCat(
                    e.target.value as Exclude<WholesaleCategory, "all" | "low_qty">
                  )
                }
                className={inputClass}
              >
                <option value="lot">Telefon (Lot / Tekli)</option>
                <option value="accessory">Aksesuar (Koli / Paket)</option>
                <option value="wearable">Giyilebilir Teknoloji</option>
                <option value="repair">Servis Parça</option>
              </select>
              <input
                type="number"
                required
                value={fPrice}
                onChange={(e) => setFPrice(e.target.value)}
                placeholder="Birim Fiyat (TL)"
                className={inputClass}
              />
              <select value={fBrandSel} onChange={(e) => setFBrandSel(e.target.value)} className={inputClass}>
                {BRAND_CATALOG.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
              {fBrandSel === "Diğer (Elle Yaz)" && (
                <input
                  type="text"
                  value={fBrandCustom}
                  onChange={(e) => setFBrandCustom(e.target.value)}
                  placeholder="Marka yazın..."
                  className={inputClass}
                />
              )}
              <input
                type="text"
                required
                value={fModel}
                onChange={(e) => setFModel(e.target.value)}
                placeholder="Model"
                className={inputClass}
              />
              <input
                type="number"
                min={1}
                value={fMinQty}
                onChange={(e) => setFMinQty(e.target.value)}
                placeholder="Min Adet (1+)"
                className={inputClass}
              />
              <input
                type="number"
                min={1}
                value={fStockQty}
                onChange={(e) => setFStockQty(e.target.value)}
                placeholder="Stok"
                className={inputClass}
              />
              <select value={fCosmetic} onChange={(e) => setFCosmetic(e.target.value)} className={inputClass}>
                <option value="A+ (Kutusundan Çıkmış Gibi)">A+ (Kutusundan Çıkmış Gibi)</option>
                <option value="A (Çok Temiz)">A (Çok Temiz)</option>
                <option value="B (Kılcal Çizikli)">B (Kılcal Çizikli)</option>
                <option value="C (Kozmetik Yıpranmalı)">C (Kozmetik Yıpranmalı)</option>
              </select>
              <select
                value={fReplacedParts}
                onChange={(e) => setFReplacedParts(e.target.value)}
                className={inputClass}
              >
                <option value="Değişensiz / Orijinal">Değişensiz / Orijinal</option>
                <option value="Pil Değişmiş">Pil Değişmiş</option>
                <option value="Ekran Değişmiş">Ekran Değişmiş</option>
                <option value="Birden Fazla Parça Değişmiş">Birden Fazla Parça Değişmiş</option>
              </select>
              <select value={fCitySel} onChange={(e) => setFCitySel(e.target.value)} className={inputClass}>
                {CITY_CATALOG.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              {fCitySel === "Diğer (Elle Yaz)" && (
                <input
                  type="text"
                  value={fCityCustom}
                  onChange={(e) => setFCityCustom(e.target.value)}
                  placeholder="İl yazın..."
                  className={inputClass}
                />
              )}
              <input
                type="text"
                value={fDistrict}
                onChange={(e) => setFDistrict(e.target.value)}
                placeholder="İlçe"
                className={inputClass}
              />
            </div>
            <textarea
              rows={3}
              required
              value={fDesc}
              onChange={(e) => setFDesc(e.target.value)}
              placeholder="Fatura, garanti, koli veya tekli satış detayı..."
              className={inputClass}
            />
            <div className="flex flex-wrap gap-4 text-xs font-bold text-slate-900">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={fHasInvoice}
                  onChange={(e) => setFHasInvoice(e.target.checked)}
                />
                Faturalı
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={fImeiChecked}
                  onChange={(e) => setFImeiChecked(e.target.checked)}
                />
                IMEI Kontrol Edildi
              </label>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-violet-700 py-2.5 text-sm font-bold text-white"
            >
              {submitting ? "Kaydediliyor..." : "Yayınla"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}