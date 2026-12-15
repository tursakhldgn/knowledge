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
# KAI Koç için (cevap üretimi ve güvenlik denetimi):
OPENAI_API_KEY=<openai-api-anahtari>
# İsteğe bağlı: KAI Koç modelini seçer.
OPENAI_KAI_KOC_MODEL=gpt-6.1-terra
# YouTube video analizi için:
GEMINI_API_KEY=<gemini-api-anahtari>
# İsteğe bağlı: Video analizi modelini seçer.
GEMINI_VIDEO_MODEL=gemini-3.8-flash
```

```bash
npm install
npm run dev
```

Uygulamayı [http://localhost:3000](http://localhost:3000) adresinde aç. KAI Koç sunucu tarafındaki `OPENAI_API_KEY`, YouTube video analizi `GEMINI_API_KEY` anahtarını kullanır. Bu anahtarları `NEXT_PUBLIC_` önekiyle tanımlama.

KAI Koç kullanım kotası için `supabase/migrations/202612100003_kai_koc_kullanim.sql` ve ardından `supabase/migrations/202612100004_kai_koc_limit_guvenligi.sql` migration'larını Supabase SQL Editor'de sırayla çalıştır.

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
