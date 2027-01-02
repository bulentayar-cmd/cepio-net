"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { normalizeReferralCode } from "@/lib/referral";

function getBrowserSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  return createClient(url, anonKey);
}

function KayitFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = useMemo(() => getBrowserSupabase(), []);

  const queryRef = normalizeReferralCode(searchParams.get("ref"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [referralCode, setReferralCode] = useState(queryRef);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (queryRef) {
      setReferralCode(queryRef);
      if (typeof window !== "undefined") {
        window.localStorage.setItem("cepio_ref_code", queryRef);
      }
    } else if (typeof window !== "undefined") {
      const saved = window.localStorage.getItem("cepio_ref_code");
      if (saved) setReferralCode(normalizeReferralCode(saved));
    }
  }, [queryRef]);

  async function handleSignUp(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    const normalizedRef = normalizeReferralCode(referralCode);

    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo:
            typeof window !== "undefined"
              ? `${window.location.origin}/auth/callback?next=/`
              : undefined,
          data: {
            full_name: fullName.trim(),
            pending_referral_code: normalizedRef || null,
          },
        },
      });

      if (signUpError) {
        setError(signUpError.message);
        return;
      }

      if (data.session && normalizedRef) {
        const { data: refRes, error: rpcError } = await supabase.rpc(
          "attach_referral_code",
          { p_ref_code: normalizedRef }
        );

        if (rpcError) {
          setMessage(
            "Kayıt tamamlandı, ancak davet kodu bağlanırken uyarı oluştu: " +
              rpcError.message
          );
        } else if (refRes && refRes.ok === false) {
          setMessage(`Kayıt tamamlandı. Davet kodu notu: ${refRes.error}`);
        } else {
          setMessage(
            "Kayıt ve davet kodu bağlantısı tamamlandı! İlk onaylı ilanınızda +1 ücretsiz ilan kredisi tanımlanacak."
          );
        }
      } else {
        setMessage(
          normalizedRef
            ? `Kayıt başarılı. E-postanızı onayladıktan sonra ilk girişte davet kodunuz (${normalizedRef}) otomatik bağlanacaktır.`
            : "Kayıt başarılı. Lütfen e-postanızı onaylayın."
        );
      }

      if (typeof window !== "undefined") {
        window.localStorage.removeItem("cepio_ref_code");
      }

      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Beklenmeyen bir hata oluştu."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-md px-4 py-10">
      <h1 className="text-2xl font-bold tracking-tight">Cepio.net Hesap Oluştur</h1>
      <p className="mt-2 text-sm text-neutral-600">
        Davet koduyla kayıt ol; ilk ilanınız onaylandığında hem size hem davet edene +1 ücretsiz ilan hakkı tanımlansın.
      </p>

      <form onSubmit={handleSignUp} className="mt-6 space-y-4 rounded-xl border p-5">
        <div>
          <label className="block text-sm font-medium">Ad Soyad / Firma Adı</label>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
            placeholder="Örn: Bülent Ayar"
          />
        </div>

        <div>
          <label className="block text-sm font-medium">E-posta</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
            placeholder="ornek@firma.com"
          />
        </div>

        <div>
          <label className="block text-sm font-medium">Şifre</label>
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
            placeholder="En az 6 karakter"
          />
        </div>

        <div>
          <label className="block text-sm font-medium">Davet Kodu (İsteğe Bağlı)</label>
          <input
            type="text"
            value={referralCode}
            onChange={(e) => setReferralCode(normalizeReferralCode(e.target.value))}
            className="mt-1 w-full rounded-lg border px-3 py-2 text-sm uppercase"
            placeholder="Örn: CEP1A2B3C"
          />
        </div>

        {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {message && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-black px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
        >
          {loading ? "Kaydediliyor..." : "Kayıt Ol"}
        </button>
      </form>
    </main>
  );
}

export default function KayitPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm">Yükleniyor...</div>}>
      <KayitFormInner />
    </Suspense>
  );
}
