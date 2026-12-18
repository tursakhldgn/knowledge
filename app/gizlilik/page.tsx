import type { Metadata } from "next";
import Link from "next/link";

const VERI_SORUMLUSU = "Ömer Turşak";
const ILETISIM_EPOSTA = "otursak19@gmail.com";
const SON_GUNCELLEME = "18 Aralık 2026";

export const metadata: Metadata = {
  title: "Gizlilik ve KVKK Aydınlatma Metni | Knowledge",
  description: "Knowledge'ın hangi kişisel verileri, hangi amaçla ve nasıl işlediğini açıklar.",
};

function Bolum({ baslik, children }: { baslik: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold text-white">{baslik}</h2>
      <div className="mt-3 space-y-3 text-sm leading-7 text-slate-300">{children}</div>
    </section>
  );
}

export default function GizlilikSayfasi() {
  return (
    <main className="mx-auto min-h-dvh w-full max-w-3xl px-4 py-8 pb-28 text-slate-100 sm:px-6">
      <h1 className="text-2xl font-bold">Gizlilik ve KVKK Aydınlatma Metni</h1>
      <p className="mt-2 text-sm text-slate-400">Son güncelleme: {SON_GUNCELLEME}</p>

      <p className="mt-6 text-sm leading-7 text-slate-300">
        Bu metin, 6698 sayılı Kişisel Verilerin Korunması Kanunu’nun (“KVKK”) 10. maddesi uyarınca,
        Knowledge uygulamasını kullanırken kişisel verilerinin nasıl işlendiğini açıklamak için hazırlanmıştır.
      </p>

      <Bolum baslik="1. Veri sorumlusu">
        <p>Kişisel verilerin, veri sorumlusu sıfatıyla {VERI_SORUMLUSU} tarafından işlenir. Bize {ILETISIM_EPOSTA} adresinden ulaşabilirsin.</p>
      </Bolum>

      <Bolum baslik="2. Hangi verileri işliyoruz?">
        <ul className="list-disc space-y-2 pl-5">
          <li><strong>Hesap bilgileri:</strong> e-posta adresin, şifren (yalnızca şifrelenmiş/özetlenmiş hâliyle saklanır, biz göremeyiz), doğum yılın ve 15 yaşından büyük olduğuna dair onayın. Google veya Apple ile giriş yaparsan bu hizmetten e-posta adresin, hesap kimliğin ve paylaştığı ölçüde adın ile profil fotoğrafı bağlantın alınır; Google ya da Apple şifreni görmeyiz.</li>
          <li><strong>Profil bilgileri:</strong> adın, kullanıcı adın, biyografin ve profil fotoğrafın (eklediysen). Destekçiysen yüklediğin profil çerçevesi görseli de saklanır.</li>
          <li><strong>Paylaştığın içerikler:</strong> soruların, anlatımların, sorularına seçtiğin arka plan şablonu, verdiğin oylar, kaydettiğin sorular (yalnızca sen görürsün), takip ettiğin kişiler, gönderdiğin şikâyetler, itirazlar ve geri bildirimler ile engellediğin kullanıcılar.</li>
          <li><strong>Özel mesajlar:</strong> mesajlarının içeriği uçtan uca şifrelenir; sunucularımızda yalnızca okunamaz (şifreli) hâli tutulur ve biz içeriğini göremeyiz. Tek istisna, bir mesajı şikâyet etmendir: o mesajın okunabilir metni incelenmek üzere yöneticiye iletilir ve şikâyet kaydında saklanır. Mesajın kime ve ne zaman gönderildiği, okunma zamanı, engelleme kayıtları ile şifreleme için gereken açık anahtarın ve kurtarma parolanla kilitlenmiş anahtar yedeğin saklanır.</li>
          <li><strong>Ön kayıt:</strong> lansman öncesi ön kayıt sayfasına bıraktığın e-posta adresi, yalnızca site açıldığında seni haberdar etmek için saklanır. Silinmesini istersen {ILETISIM_EPOSTA} adresine yazabilirsin.</li>
          <li><strong>KAI Koç:</strong> yazdığın soru metni, Knowledge’daki soru ve anlatımlar içinde aranır; yapay zekâ hizmetine gönderilmez ve kendi sunucularımızda saklanmaz. Aramada sonuç çıkmazsa ve bu özellik açıksa “İnternette ara”yı seçtiğinde soru metnin bir arama hizmetine (Brave Search) gönderilir; adın, e-postan ya da hesap bilgilerin gönderilmez. Günlük hak sınırını uygulamak için yalnızca bu internet aramasının zamanını kaydederiz.</li>
          <li><strong>Abonelik:</strong> paketin ve bitiş tarihi. Destekçiysen seçtiğin profil rengi ve profil çerçevesi görselinin dosya yolu saklanır; rozetin, rengin ve çerçeven profilini açan diğer kullanıcılara görünür. Soru şablonu seçimin soruyla birlikte saklanır. Gelişim analizi kendi paylaşımlarından cihazında hesaplanır.</li>
          <li><strong>“İşine yaradı mı?” cevapların:</strong> hangi anlatıma evet ya da hayır dediğin hesabınla birlikte saklanır ve sonuçların sıralamasını iyileştirmek için kullanılır. Diğer kullanıcılar cevabını görmez; hesabını silersen cevapların da silinir.</li>
          <li><strong>Kütüphanem:</strong> eklediğin dosyalar yalnızca cihazındaki tarayıcıda saklanır; sunucularımıza ya da yapay zekâ hizmetine gönderilmez. “KAI ile incele” özelliğinde dosyanın yazısı cihazında okunur ve anahtar kelimeler çıkarılır. Fotoğraf ve taranmış PDF’lerdeki yazı da cihazında tanınır; bunun için gereken program dosyaları sitemizden cihazına indirilir. Kelimeler sana gösterilir; yalnızca “Toplulukta ara”ya bastığında, onayladığın kelimeler eşleşen soru ve anlatımları bulmak için sunucumuza ve veritabanımıza gönderilir. Uygulama bu kelimeleri kaydetmez; dosyanın kendisi gönderilmez.</li>
          <li><strong>Kullanım bilgileri:</strong> bildirimlerin, çevrimiçi ve “yazıyor” durumu (yalnızca anlık gösterilir, kaydedilmez) ve oturumunu açık tutmak için gereken zorunlu çerezler.</li>
          <li><strong>Cihazında tutulan bilgiler:</strong> oturum bilgin, görünüm tercihlerin ve mesaj şifreleme anahtarın tarayıcında saklanır; görünüm tercihlerin ve şifreleme anahtarın sunucularımıza gönderilmez.</li>
        </ul>
      </Bolum>

      <Bolum baslik="3. Hangi amaçlarla ve hangi hukuki sebeplerle?">
        <ul className="list-disc space-y-2 pl-5">
          <li>Hesabını oluşturmak, giriş yapmanı sağlamak ve uygulamanın özelliklerini (soru-cevap, oylama, sıralama, mesajlaşma, bildirimler, KAI Koç ile soru çözümü) sunmak: <em>bir sözleşmenin kurulması veya ifasıyla doğrudan ilgili olması</em> (KVKK m. 5/2-c).</li>
          <li>Uygulamanın 15 yaş ve üzeri kullanıcılara açık olmasını sağlamak, KAI Koç kullanımını sınırlamak, erken erişim kullanıcı sınırını uygulamak, şikâyetleri incelemek ve topluluğu kötüye kullanıma karşı korumak: <em>meşru menfaatimiz</em> (KVKK m. 5/2-f).</li>
          <li>Hukuki bir uyuşmazlıkta hakkımızı kullanmak veya korumak: <em>bir hakkın tesisi, kullanılması veya korunması</em> (KVKK m. 5/2-e).</li>
          <li>Yasal bir talep ya da yükümlülük olduğunda yetkili kurumlara bilgi vermek: <em>hukuki yükümlülüğün yerine getirilmesi</em> (KVKK m. 5/2-ç).</li>
        </ul>
        <p>Özel nitelikli kişisel veri (sağlık, din, etnik köken vb.) istemiyoruz. Lütfen soru, anlatım, profilinde ve KAI Koç’ta arattığın metinde bu tür bilgileri ya da telefon numarası gibi iletişim bilgilerini paylaşma.</p>
      </Bolum>

      <Bolum baslik="4. Verilerin nasıl toplanıyor?">
        <p>Verilerin; kayıt formu, profil düzenleme ekranı ve uygulamayı kullanırken paylaştığın içerikler aracılığıyla, elektronik ortamda ve otomatik yollarla toplanır.</p>
      </Bolum>

      <Bolum baslik="5. Verilerini kimlerle paylaşıyoruz?">
        <p>Verilerini satmıyoruz ve reklam amacıyla kimseyle paylaşmıyoruz.</p>
        <p><strong>Diğer kullanıcılar:</strong> kullanıcı adın, adın, profil fotoğrafın, destekçiysen profil çerçeven, biyografin, soruların (seçtiğin arka planla birlikte), anlatımların ve aldığın oylar uygulamadaki diğer kullanıcılara görünür. E-posta adresin ve doğum yılın kimseye gösterilmez.</p>
        <p><strong>Yönetici:</strong> topluluğu korumak için şikâyet edilen içerikleri ve itirazları inceler; içeriği kaldırabilir, hesabı askıya alabilir veya silebilir.</p>
        <p><strong>Hizmet sağlayıcılar:</strong> Supabase (veritabanı, giriş sistemi, dosya depolama ve hesap e-postaları), Vercel (uygulamanın yayınlanması), KAI Koç’ta “İnternette ara”yı seçersen Brave Search ve tercih edersen Google ile giriş için Google. Apple ile girişi tercih edersen Apple. Bu şirketlerin sunucuları yurt dışında bulunabilir.</p>
        <p><strong>İnternet araması:</strong> “İnternette ara” sonuçları dış sitelerdir; bu sitelerin içeriğini Knowledge denetlemez. KAI Koç’ta arattığın metne kişisel, özel veya gizli bilgi yazma.</p>
        <p><strong>Yurt dışına aktarım:</strong> bu nedenle verilerin yurt dışına aktarılmaktadır. Bu aktarım KVKK m. 9 kapsamında, Kişisel Verileri Koruma Kurulu tarafından ilan edilen standart sözleşmeler yoluyla sağlanan uygun güvencelere dayanılarak yapılır.</p>
        <p><strong>Yetkili kurumlar:</strong> yalnızca kanunen zorunlu olduğunda, yetkili kamu kurum ve kuruluşlarıyla paylaşılır.</p>
      </Bolum>

      <Bolum baslik="6. Ne kadar süre saklıyoruz?">
        <p>Verilerin hesabın açık olduğu sürece saklanır. Bir içeriği sildiğinde o içerik hemen kaldırılır. Hesabını <Link href="/ayarlar/hesap-sil" className="text-cyan-300 underline">Hesabı sil</Link> sayfasından sildiğinde profilin, içeriklerin, mesajların ve diğer tüm hesap verilerin kalıcı olarak silinir. Yönetici bir hesabı silerse, silme nedeni ve hesabın teknik kimlik numarası denetim kaydında tutulmaya devam eder. Altyapı sağlayıcısının teknik yedeklerinde bulunan kopyalar, yedekleme döngüsü sonunda kendiliğinden silinir.</p>
      </Bolum>

      <Bolum baslik="7. Verilerini nasıl koruyoruz?">
        <p>Bağlantılar şifrelidir (HTTPS), şifreler açık hâlde saklanmaz, özel mesajlar uçtan uca şifrelenir ve veritabanı erişimi, her kullanıcının yalnızca kendi verisine erişebileceği kurallarla sınırlandırılmıştır.</p>
      </Bolum>

      <Bolum baslik="8. 18 yaşından küçük kullanıcılar">
        <p>Knowledge 15 yaş ve üzeri kullanıcılara açıktır. 18 yaşından küçüksen uygulamayı velinin bilgisi dahilinde kullanmanı öneririz. Velin de aşağıdaki haklar için bizimle iletişime geçebilir.</p>
      </Bolum>

      <Bolum baslik="9. Hakların (KVKK m. 11)">
        <p>Bize başvurarak şunları talep edebilirsin:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Kişisel verilerinin işlenip işlenmediğini öğrenmek ve işlenmişse bilgi istemek,</li>
          <li>İşlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenmek,</li>
          <li>Yurt içinde veya yurt dışında aktarıldığı üçüncü kişileri bilmek,</li>
          <li>Eksik veya yanlış işlenmişse düzeltilmesini istemek,</li>
          <li>KVKK m. 7’deki şartlar çerçevesinde silinmesini veya yok edilmesini istemek,</li>
          <li>Düzeltme ve silme işlemlerinin, verilerin aktarıldığı üçüncü kişilere bildirilmesini istemek,</li>
          <li>Yalnızca otomatik sistemlerle analiz edilmesi sonucu aleyhine bir sonuç çıkmasına itiraz etmek,</li>
          <li>Kanuna aykırı işleme nedeniyle zarara uğradıysan zararın giderilmesini talep etmek.</li>
        </ul>
        <p>Başvurunu, kimliğini doğrulayabilmemiz için hesabına kayıtlı e-posta adresinden {ILETISIM_EPOSTA} adresine gönderebilirsin. Başvurunu en geç 30 gün içinde ücretsiz olarak yanıtlarız. Yanıtımızdan memnun kalmazsan Kişisel Verileri Koruma Kurulu’na şikâyette bulunabilirsin.</p>
      </Bolum>

      <Bolum baslik="10. Değişiklikler">
        <p>Bu metni zaman zaman güncelleyebiliriz. Önemli bir değişiklik olduğunda uygulama içinde duyururuz. Güncel hâli her zaman bu sayfadadır.</p>
      </Bolum>
    </main>
  );
}
