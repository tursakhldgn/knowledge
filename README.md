# Knowledge

Knowledge, öğrencilerin anlamadıkları konuları sormasına ve bildiklerini anlatmasına yardımcı olan bir Next.js uygulamasıdır. Sorular, anlatımlar, topluluk değerlendirmeleri, profil rozetleri, mesajlaşma ve KAI Koç özellikleri Supabase ile çalışır.

## Geliştirme ortamı

Gerekenler: Node.js, npm ve bir Supabase projesi.

1. Depoyu klonlayıp proje klasörüne gir.
2. `.env.local` dosyasını oluştur ve aşağıdaki değerleri ekle.
3. Bağımlılıkları kurup geliştirme sunucusunu başlat.

```env
NEXT_PUBLIC_SUPABASE_URL=https://<proje-id>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-anahtari>
# İsteğe bağlı: KAI Koç'ta topluluktan sonuç çıkmazsa "İnternette ara" yedeğini açar.
# Anahtar yoksa yedek kapalı kalır; KAI Koç yine topluluktan çalışır.
BRAVE_SEARCH_API_KEY=<brave-search-anahtari>
# İsteğe bağlı: tüm kullanıcılar için günlük internet araması üst sınırı (varsayılan 300).
KAI_WEB_GUNLUK_GENEL=300
# YouTube video analizi için:
GEMINI_API_KEY=<gemini-api-anahtari>
# İsteğe bağlı: Video analizi modelini seçer.
GEMINI_VIDEO_MODEL=gemini-3.8-flash
```

```bash
npm install
npm run dev
```

Uygulamayı [http://localhost:3000](http://localhost:3000) adresinde aç. YouTube video analizi sunucu tarafındaki `GEMINI_API_KEY` anahtarını kullanır. KAI Koç yapay zekâ kullanmaz. Bu anahtarları `NEXT_PUBLIC_` önekiyle tanımlama.

KAI Koç topluluk araması için `supabase/migrations/202612160001_kai_topluluk_arama.sql` migration'ını Supabase SQL Editor'de çalıştır. Soru ve anlatım tablolarına arama sütunu ekler; satır sayısı çoksa birkaç saniye sürebilir. Eski yapay zekâ kotası migration'ları (`202612100003`, `202612100004`) artık kullanılmaz ama silinmesi gerekmez.

`/video-notlari` sayfası herkese açık YouTube videolarını analiz eder, seviyeye göre özet ve not çıkarır, istenirse quiz üretir ve kişisel kaynak kitaplığına kaydeder. Özelliği açmadan önce `supabase/migrations/202612120001_video_kaynaklari.sql` migration'ını uygula. Hesap başına saatte 2, günde 3 analiz sınırı vardır.

## Supabase veritabanı

Şema değişiklikleri `supabase/migrations/` altında zaman damgasına göre sıralanır. Yeni bir yerel Supabase ortamı için Supabase CLI ve Docker kurup:

```bash
supabase start
supabase db reset
```

komutlarını çalıştır. `db reset`, yerel veritabanını migration’lardan yeniden kurar ve mevcut yerel verileri siler. Uzak projede migration çalıştırmadan önce SQL’i ve hedef projeyi kontrol et.

## Kontroller

```bash
npm run lint
npm run build
npm run test:db
```

Veritabanı testleri `supabase/tests/` içindedir. İtibar testi, Wilson güven alt sınırını, küçük örneklem korumasını, olumlu/olumsuz rozet eşiklerini ve Bilge rozetinin üç ayrı şartını sınar. Test komutu için Supabase CLI ve çalışan yerel Supabase veritabanı gerekir.
