# Anlatım itibarı ve moderasyon

Uygulama, anlatımları üç ayrı sinyalle değerlendirir: **Faydalı**, **Yeterince faydalı değil** ve **Yanlış bilgi**. Kullanıcı başına anlatım başına tek kayıt tutulur; kullanıcı oyunu değiştirebilir ya da kaldırabilir. Yazar kendi anlatımını puanlayamaz. Bu sinyaller doğruluk kararının yerine geçmez.

Rozet puanı, faydalı oyu 1, yeterince faydalı değil oyunu 0,25 ve yanlış bilgi oyunu 0 ağırlıkla ele alır; ardından %95 Wilson alt güven sınırı hesaplar. Bu alt sınır az sayıda oydan yüksek rozet çıkmasını önler. Olumsuz rozetler en az 5 değerlendirme gerektirir.

| Rozet | En az anlatım | En az değerlendirme | Güven alt sınırı |
| --- | ---: | ---: | ---: |
| Yardımsever | 1 | 3 | %50 |
| Katkıcı | 3 | 10 | %55 |
| Açıklayıcı | 5 | 25 | %60 |
| Öğretici | 10 | 50 | %65 |
| Güvenilir | 20 | 120 | %70 |
| Usta Anlatıcı | 35 | 250 | %74 |
| Uzman | 50 | 400 | %78 |
| Rehber | 75 | 600 | %82 |
| Üstat | 100 | 800 | %86 |
| Bilge | 150 | 1.500 | %90 |

## Rozetlerin askıya alınması

Rozetler kalıcı değildir (`202612110001_rozet_askiya_alma.sql`):

- İtibar zamanla ağırlıklandırılır: bir anlatımın aldığı oyların etkisi, anlatım eskidikçe yarılanır (yarı ömür 180 gün). Güven aralığı yine gerçek oy sayısıyla hesaplandığı için yalnızca hareketsiz kalmak itibarı düşürmez.
- Son 60 günde yazılan anlatımlar en az 15 değerlendirme aldıysa, her rozet için son dönem güveninin rozet eşiğinin en fazla 10 puan altında olması gerekir. Değilse rozet uygun seviyeye iner; son dönem güveni %40'ın altındaysa tüm rozetler askıya alınır ve “Dikkat” rozeti gösterilir.
- Askıya alınan rozet `askidaki_rozet` alanında görünür ve yeni anlatımlar faydalı bulundukça kendiliğinden geri gelir.

## Geçici anlatım kısıtları

Son 30 günde, her biri en az 5 farklı kişiden oy alan en az 3 anlatımın %80 veya fazlası “Yeterince faydalı değil” ya da “Yanlış bilgi” olarak işaretlenmeli; toplam değerlendirme sayısı da en az 20 olmalıdır. Kısıt seviyeleri:

- 3–4 düşük kaliteli anlatım: 24 saat
- 5–7 anlatım: 7 gün
- 8 veya daha fazla anlatım: 30 gün

Kısıt yalnızca yeni anlatım paylaşımını engeller; mevcut içerik, oy verme ve diğer özellikler etkilenmez. Kullanıcı aktif kısıt sırasında tek bir itiraz gönderebilir. Yönetici, `app_metadata.role = 'admin'` yetkili oturumuyla bekleyen `public.anlatim_itirazlari` kayıtlarını görür ve `public.anlatim_itirazini_incele(itiraz_id, kabul, not)` RPC işleviyle sonucu kaydeder. Kabul edilen itiraz kısıtı kaldırır.

## Uygulama

Patch'i depo kökünde `git apply knowledge-reputation.patch` ile uygula. Ardından Supabase SQL migration'larını normal sırasıyla çalıştır; bu değişiklik `supabase/migrations/202612100006_anlatim_itibari_rozetleri.sql` migration'ını gerektirir. Uygulamayı yeniden derlemeden önce veritabanı migration'ını uygula.
