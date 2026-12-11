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
OPENAI_API_KEY=<istege-bagli-kai-koc-anahtari>
# İsteğe bağlı: KAI Koç modelini seçer. Varsayılan model sunucu kodunda belirlenir.
KAI_KOC_MODEL=<model-adi>
```

```bash
npm install
npm run dev
```

Uygulamayı [http://localhost:3000](http://localhost:3000) adresinde aç. KAI Koç için sunucu tarafında `OPENAI_API_KEY` gerekir; bu anahtarı `NEXT_PUBLIC_` önekiyle tanımlama.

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
