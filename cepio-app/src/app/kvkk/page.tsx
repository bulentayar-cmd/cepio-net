import Link from "next/link";

export default function KvkkPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-indigo-100 sticky top-0 z-20">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <Link
            href="/"
            className="rounded-full bg-gradient-to-br from-[#6366F1] to-[#7C3AED] text-white font-extrabold px-5 py-1.5 text-sm"
          >
            CEPIO
          </Link>
          <Link href="/" className="text-xs font-bold text-[#7C3AED] hover:underline">
            ← Ana Sayfaya Dön
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8">
        <article className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6 text-sm leading-relaxed text-slate-700">
          <div className="border-b border-slate-200 pb-4">
            <div className="text-xs font-bold uppercase tracking-wider text-indigo-600 mb-1">
              6698 Sayılı Kanun Kapsamında
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              CEPIO Kişisel Verilerin Korunması (KVKK) Aydınlatma Metni
            </h1>
            <p className="text-xs text-slate-500 mt-1">Son güncelleme: 29 Aralık 2026 • Alan adı: cepio.net</p>
          </div>

          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-slate-900">1. Veri Sorumlusu</h2>
            <p>
              İşbu Aydınlatma Metni, 6698 sayılı Kişisel Verilerin Korunması Kanunu (“KVKK”) uyarınca,
              <strong> CEPIO (cepio.net)</strong> platformu tarafından işlenen kişisel verilere ilişkin olarak
              kullanıcıları bilgilendirmek amacıyla hazırlanmıştır.
            </p>
            <div className="bg-indigo-50/70 border border-indigo-100 rounded-xl p-3 text-xs space-y-1">
              <div><strong>Platform / Veri Sorumlusu:</strong> CEPIO Platform Yönetimi</div>
              <div><strong>İletişim E-posta:</strong> destek@cepio.net</div>
              <div><strong>Adres:</strong> İstanbul, Türkiye</div>
            </div>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-slate-900">2. İşlenen Kişisel Veriler</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li><strong>Kimlik ve İletişim Bilgileri:</strong> Ad, soyad, e-posta, cep telefonu, il, ilçe, iş yeri açık adresi.</li>
              <li><strong>Kurumsal / Vergi Bilgileri (Mağaza ve Teknik Servisler):</strong> Firma resmi unvanı, vergi dairesi, vergi numarası (VKN), MERSİS numarası, hizmet/uzmanlık alanı.</li>
              <li><strong>İlan ve Mesajlaşma Verileri:</strong> İlan başlığı, açıklama, fotoğraflar, fiyat bilgileri ve platform içi mesaj kayıtları.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-slate-900">3. Amaç, Aktarım ve Saklama</h2>
            <p>
              Verileriniz üyelik doğrulama, ilan moderasyonu, mağaza/servis rozet kontrolü, vitrin/reklam işlemleri
              ve yasal yükümlülükler kapsamında işlenir; yalnızca zorunlu altyapı/ödeme sağlayıcıları ve yetkili
              kamu kurumlarıyla paylaşılır.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-slate-900">4. KVKK Madde 11 Kapsamındaki Haklarınız</h2>
            <p>
              Verilerinize erişim, düzeltme, silme, itiraz ve şikayet haklarınız için <strong>destek@cepio.net</strong>{" "}
              adresine başvurabilirsiniz.
            </p>
          </section>
        </article>
      </main>
    </div>
  );
}