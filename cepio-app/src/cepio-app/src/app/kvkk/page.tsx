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
              <div><strong>Platform / Veri Sorumlusu:</strong> CEPIO Platform Yönetimi (Şirket kuruluşu sonrası resmi unvan eklenecektir)</div>
              <div><strong>İletişim E-posta:</strong> destek@cepio.net</div>
              <div><strong>Adres:</strong> İstanbul, Türkiye</div>
            </div>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-slate-900">2. İşlenen Kişisel Veriler</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li><strong>Kimlik Bilgileri:</strong> Ad, soyad, mağaza/servis yetkili adı.</li>
              <li><strong>İletişim Bilgileri:</strong> E-posta adresi, cep telefonu numarası, il, ilçe, iş yeri açık adresi.</li>
              <li><strong>Kurumsal / Ticari Bilgiler (Mağaza ve Teknik Servisler):</strong> Firma resmi unvanı, vergi dairesi, vergi kimlik numarası (VKN), MERSİS numarası (varsa), hizmet/uzmanlık alanları.</li>
              <li><strong>İlan ve İşlem Güvenliği Bilgileri:</strong> İlan içerikleri, yüklenen fotoğraflar, fiyat/cihaz bilgileri, site içi mesajlaşma kayıtları, IP/oturum logları.</li>
              <li><strong>Ödeme Bilgileri:</strong> Vitrin, doping veya reklam paketi satın alımlarında ödeme işlem referansları (kart bilgileri doğrudan ödeme kuruluşu tarafından işlenir, Cepio sunucularında saklanmaz).</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-slate-900">3. Kişisel Verilerin İşlenme Amaçları</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>Bireysel, mağaza ve teknik servis üyelik hesaplarının oluşturulması ve doğrulanması.</li>
              <li>İlanların yayınlanması, filtrelenmesi, moderasyon/onay süreçlerinin yürütülmesi ve dolandırıcılıkla mücadele.</li>
              <li>Kurumsal üyelerin (mağaza / teknik servis) vergi ve adres doğrulamalarının yapılarak “Onaylı” rozet süreçlerinin işletilmesi.</li>
              <li>Alıcı ve satıcı arasındaki iletişimin sağlanması, şikayet ve destek taleplerinin sonuçlandırılması.</li>
              <li>Vitrin/reklam paketlerine ilişkin faturalandırma ve ödeme süreçlerinin yürütülmesi.</li>
              <li>5651 sayılı Kanun ve ilgili mevzuattan doğan yasal yükümlülüklerin yerine getirilmesi.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-slate-900">4. Hukuki Sebep ve Toplama Yöntemi</h2>
            <p>
              Kişisel verileriniz; cepio.net web sitesi üzerinden doldurduğunuz üyelik, ilan ve iletişim formları aracılığıyla
              elektronik ortamda toplanmaktadır. Verileriniz KVKK’nın 5. maddesinde belirtilen;
              <em> sözleşmenin kurulması veya ifası</em>, <em>hukuki yükümlülüğün yerine getirilmesi</em> ve
              <em> veri sorumlusunun meşru menfaati</em> hukuki sebeplerine dayanılarak işlenir.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-slate-900">5. Kişisel Verilerin Aktarılması</h2>
            <p>
              Toplanan veriler; yalnızca hizmetin yürütülmesi için gerekli olduğu ölçüde, bulut barındırma/veritabanı
              sağlayıcılarına, lisanslı ödeme kuruluşlarına (PayTR / iyzico), SMS/OTP doğrulama servislerine ve yasal
              talep halinde yetkili kamu kurum ve kuruluşlarına aktarılabilir.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-slate-900">6. Saklama Süresi</h2>
            <p>
              Kişisel verileriniz, üyeliğiniz devam ettiği sürece ve üyelik sona erdikten sonra ilgili ticari/vergi ve
              bilişim mevzuatında öngörülen zamanaşımı süreleri boyunca güvenli şekilde saklanır; sürenin sonunda silinir,
              yok edilir veya anonim hale getirilir.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-extrabold text-slate-900">7. KVKK Kapsamındaki Haklarınız (Madde 11)</h2>
            <p>KVKK’nın 11. maddesi uyarınca veri sorumlusu olarak tarafımıza başvurarak:</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Kişisel verilerinizin işlenip işlenmediğini öğrenme,</li>
              <li>İşlenmişse buna ilişkin bilgi talep etme,</li>
              <li>İşlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme,</li>
              <li>Eksik veya yanlış işlenmişse düzeltilmesini isteme,</li>
              <li>Kanunda öngörülen şartlar çerçevesinde silinmesini veya yok edilmesini talep etme,</li>
              <li>Kanuna aykırı işlenmesi sebebiyle zarara uğramanız halinde zararın giderilmesini talep etme</li>
            </ul>
            <p>
              haklarına sahipsiniz. Taleplerinizi <strong>destek@cepio.net</strong> adresine yazılı olarak iletebilirsiniz.
            </p>
          </section>
        </article>
      </main>
    </div>
  );
}