"use client";

import React, { useMemo, useState } from "react";
import { supabase } from "@/lib/supabase"; // Kendi client yoluna göre ayarla
import { PHONE_BRANDS, PHONE_BRAND_MODELS } from "@/data/phoneCatalog";

type Mode = "login" | "register";

export default function AuthScreen({
  onClose,
  onSuccess,
}: {
  onClose?: () => void;
  onSuccess?: () => void;
}) {
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [kvkkAccepted, setKvkkAccepted] = useState(false);

  const [brand, setBrand] = useState("Apple");
  const models = useMemo(() => PHONE_BRAND_MODELS[brand] ?? ["Diğer"], [brand]);
  const [model, setModel] = useState(models[0]);

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleBrandChange = (nextBrand: string) => {
    setBrand(nextBrand);
    const nextModels = PHONE_BRAND_MODELS[nextBrand] ?? ["Diğer"];
    setModel(nextModels[0]);
  };

  const handleResetPassword = async () => {
    setError(null);
    setMessage(null);
    if (!email.trim()) {
      setError("Şifre sıfırlama bağlantısı için önce e-posta adresini gir.");
      return;
    }
    setLoading(true);
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(
      email.trim(),
      { redirectTo: `${window.location.origin}/sifre-yenile` }
    );
    setLoading(false);
    if (resetError) {
      setError(resetError.message);
    } else {
      setMessage("Şifre sıfırlama bağlantısı e-posta adresine gönderildi.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (mode === "register" && !kvkkAccepted) {
      setError("Kayıt olmak için KVKK Aydınlatma Metni ve Üyelik Koşullarını onaylamalısın.");
      return;
    }

    setLoading(true);
    try {
      if (mode === "login") {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) throw signInError;
        onSuccess?.();
      } else {
        const { error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              device_brand: brand,
              device_model: model,
              kvkk_accepted: true,
              remember_me: rememberMe,
            },
          },
        });
        if (signUpError) throw signUpError;
        setMessage("Kaydın alındı. E-posta doğrulaması gerekiyorsa gelen kutunu kontrol et.");
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "İşlem sırasında hata oluştu.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl rounded-2xl border border-slate-800 bg-slate-950 p-6 text-slate-100 shadow-2xl md:p-8">
      <div className="mb-6 flex items-center justify-between border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-bold">
            {mode === "login" ? "İlan vermek için giriş yap" : "CEPIO hesabı oluştur"}
          </h1>
          <p className="text-sm text-slate-400">
            {mode === "login"
              ? "Onaylı ikinci el ilanlarını yönetmek için oturum aç."
              : "Cihaz bilginle hızlı kayıt ol ve ilan kuyruğuna katıl."}
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="rounded-lg px-3 py-1.5 text-sm text-slate-400 hover:bg-slate-900 hover:text-white"
          >
            ✕
          </button>
        )}
      </div>

      <div className="grid gap-8 md:grid-cols-12">
        <form onSubmit={handleSubmit} className="space-y-4 md:col-span-7">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-300">E-posta</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ornek@mail.com"
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm outline-none focus:border-violet-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-300">Şifre</label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 pr-16 text-sm outline-none focus:border-violet-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-white"
              >
                {showPassword ? "Gizle" : "Göster"}
              </button>
            </div>
          </div>

          {mode === "register" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-300">Marka</label>
                <select
                  value={brand}
                  onChange={(e) => handleBrandChange(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm outline-none focus:border-violet-500"
                >
                  {PHONE_BRANDS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-300">Model</label>
                <select
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm outline-none focus:border-violet-500"
                >
                  {models.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between text-xs text-slate-400">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="rounded border-slate-600"
              />
              Oturum açık kalsın
            </label>
            {mode === "login" && (
              <button
                type="button"
                onClick={handleResetPassword}
                className="text-violet-400 hover:underline"
              >
                Şifremi unuttum
              </button>
            )}
          </div>

          {mode === "register" && (
            <label className="flex cursor-pointer items-start gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                required
                checked={kvkkAccepted}
                onChange={(e) => setKvkkAccepted(e.target.checked)}
                className="mt-0.5 rounded border-slate-600"
              />
              <span>
                <a href="/kvkk" className="text-violet-400 underline">
                  KVKK Aydınlatma Metni
                </a>{" "}
                ve{" "}
                <a href="/sozlesme" className="text-violet-400 underline">
                  Üyelik Sözleşmesi
                </a>
                &apos;ni okudum, kabul ediyorum.
              </span>
            </label>
          )}

          {error && (
            <div className="rounded-lg border border-red-500/40 bg-red-950/60 px-3.5 py-2.5 text-xs text-red-200">
              {error}
            </div>
          )}

          {message && (
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/60 px-3.5 py-2.5 text-xs text-emerald-200">
              {message}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-violet-600 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-60"
          >
            {loading ? "İşleniyor..." : mode === "login" ? "Giriş Yap" : "Hesap Oluştur"}
          </button>

          <div className="pt-2 text-center text-sm text-slate-400">
            {mode === "login" ? (
              <>
                Henüz hesabın yok mu?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode("register");
                    setError(null);
                    setMessage(null);
                  }}
                  className="font-semibold text-violet-400 hover:underline"
                >
                  Hesap aç
                </button>
              </>
            ) : (
              <>
                Zaten hesabın var mı?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setError(null);
                    setMessage(null);
                  }}
                  className="font-semibold text-violet-400 hover:underline"
                >
                  Giriş yap
                </button>
              </>
            )}
          </div>
        </form>

        <aside className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/60 p-5 md:col-span-5">
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-white">CEPIO ile neden devam etmeli?</h2>
            <ul className="space-y-3 text-sm text-slate-300">
              <li>
                <strong className="text-white">Onaylı vitrin:</strong> İlanlar moderasyon sonrası
                yayına alınır, kalabalık ve sahte kayıtlar ayıklanır.
              </li>
              <li>
                <strong className="text-white">Model bazlı kayıt:</strong> Marka ve model bilgisi
                ilan formuna otomatik zemin hazırlar.
              </li>
              <li>
                <strong className="text-white">Tek panel kontrolü:</strong> Durum takibi ve
                yönetim akışı Supabase Auth ile korunur.
              </li>
            </ul>
          </div>

          <div className="mt-6 border-t border-slate-800 pt-4 text-xs text-slate-400">
            <div className="flex gap-3">
              <a href="/sozlesme" className="hover:text-slate-200">
                Bireysel Hesap Sözleşmesi
              </a>
              <span>·</span>
              <a href="/kvkk" className="hover:text-slate-200">
                KVKK Aydınlatma Metni
              </a>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}