import type { Metadata } from "next";
import Link from "next/link";

const ISLETEN = "Ömer Turşak";
const ILETISIM_EPOSTA = "otursak19@gmail.com";
const SON_GUNCELLEME = "18 Aralık 2026";

export const metadata: Metadata = {
  title: "Kullanım Koşulları | Knowledge",
  description: "Knowledge'ı kullanırken geçerli kurallar ve karşılıklı sorumluluklar.",
};

function Bolum({ baslik, children }: { baslik: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold text-white">{baslik}</h2>
      <div className="mt-3 space-y-3 text-sm leading-7 text-slate-300">{children}</div>
    </section>
  );
}

export default function KosullarSayfasi() {
  return (
    <main className="mx-auto min-h-dvh w-full max-w-3xl px-4 py-8 pb-28 text-slate-100 sm:px-6">
      <h1 className="text-2xl font-bold">Kullanım Koşulları</h1>
      <p className="mt-2 text-sm text-slate-400">Son güncelleme: {SON_GUNCELLEME}</p>

      <p className="mt-6 text-sm leading-7 text-slate-300">
        Knowledge, öğrencilerin soru sorduğu ve birbirine anlattığı bir topluluktur. Uygulamayı {ISLETEN} işletir.
        Hesap açarak veya uygulamayı kullanarak bu koşulları kabul etmiş olursun.
      </p>

      <Bolum baslik="1. Kimler kullanabilir?">
        <p>Knowledge 15 yaş ve üzeri kullanıcılara açıktır. 18 yaşından küçüksen uygulamayı velinin bilgisi dahilinde kullanmalısın.</p>
      </Bolum>

      <Bolum baslik="2. Hesabın">
        <p>Kayıtta doğru bilgi vermeli ve şifreni kimseyle paylaşmamalısın. Hesabınla yapılanlardan sen sorumlusun. Başkasının yerine geçen ya da onu taklit eden hesap açamazsın.</p>
      </Bolum>

      <Bolum baslik="3. Topluluk kuralları">
        <p>Şunlar yasaktır:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Hakaret, zorbalık, taciz, tehdit, nefret söylemi ve ayrımcılık,</li>
          <li>Cinsel, şiddet içeren veya yasa dışı içerik,</li>
          <li>Kendinin ya da başkasının telefon numarası, adresi, fotoğrafı gibi kişisel bilgilerini izinsiz paylaşmak,</li>
          <li>Başkasının telif hakkı olan içeriği izinsiz paylaşmak,</li>
          <li>Devam eden bir sınavda kopya istemek veya vermek,</li>
          <li>Spam, reklam, bilerek yanlış bilgi vermek,</li>
          <li>Sahte hesapla ya da anlaşarak oy ve puan toplamak,</li>
          <li>Uygulamanın güvenliğini aşmaya veya işleyişini bozmaya çalışmak.</li>
        </ul>
      </Bolum>

      <Bolum baslik="4. Paylaştığın içerik">
        <p>Soruların ve anlatımların sana aittir. Paylaştığında, içeriğini uygulamada gösterebilmemiz, saklayabilmemiz, arama sonuçlarında (KAI Koç dahil) çıkarabilmemiz için bize ücretsiz bir kullanım izni verirsin. İçeriği veya hesabını sildiğinde bu izin sona erer. Paylaşım bağlantısı oluşturulan sorular, hesabı olmayan kişilerce de görülebilir.</p>
        <p>Anlatımlar öğrenciler tarafından yazılır; doğruluğu garanti edilmez. Önemli konularda ders kitabından veya öğretmeninden kontrol et.</p>
      </Bolum>

      <Bolum baslik="5. Denetim ve itiraz">
        <p>Uygunsuz içeriği şikâyet edebilir, istemediğin kullanıcıyı engelleyebilirsin. Kurallara aykırı içeriği kaldırabilir, anlatım yazmanı kısıtlayabilir, hesabını askıya alabilir veya silebiliriz. Verilen kararlara uygulama içindeki itiraz yoluyla ya da e-postayla itiraz edebilirsin.</p>
      </Bolum>

      <Bolum baslik="6. Ücretler">
        <p>Soru sormak, anlatım yazmak, mesajlaşmak, Kütüphanem ve KAI Koç ücretsizdir. İsteğe bağlı Destekçi paketi ek özellikler sunar. Otomatik ödeme henüz açık değildir; açılmadan önce fiyat, yenileme, iptal ve iade koşulları ayrıca gösterilecektir.</p>
      </Bolum>

      <Bolum baslik="7. Hizmetin durumu ve sorumluluk">
        <p>Uygulamayı kesintisiz ve hatasız sunmaya çalışırız ama bunu garanti edemeyiz; özellikleri değiştirebilir veya kaldırabiliriz. Kütüphanem dosyaların yalnızca cihazında durduğu için yedeğini almak senin sorumluluğundadır. Bu koşullar, yasaların sana tanıdığı tüketici haklarını ve sorumluluğun sınırlanamayacağı halleri etkilemez.</p>
      </Bolum>

      <Bolum baslik="8. Hesabı kapatma">
        <p>Hesabını istediğin zaman <Link href="/ayarlar/hesap-sil" className="text-cyan-300 underline">Hesabı sil</Link> sayfasından kalıcı olarak silebilirsin.</p>
      </Bolum>

      <Bolum baslik="9. Değişiklikler ve uygulanacak hukuk">
        <p>Koşulları güncelleyebiliriz; önemli değişiklikleri uygulama içinde duyururuz. Bu koşullara Türkiye Cumhuriyeti hukuku uygulanır.</p>
      </Bolum>

      <Bolum baslik="10. İletişim">
        <p><a href={`mailto:${ILETISIM_EPOSTA}`} className="text-cyan-300 underline">{ILETISIM_EPOSTA}</a></p>
        <p>Kişisel verilerin için <Link href="/gizlilik" className="text-cyan-300 underline">Gizlilik ve KVKK Aydınlatma Metni</Link>’ne bak.</p>
      </Bolum>
    </main>
  );
}
