-- Rozetler kalıcı değil: son dönemde kötü anlatım yapan kullanıcının rozeti
-- düşer ve itibarı azalır.
--
-- 1) İtibar (güven) artık zamanla ağırlıklandırılır: anlatımın aldığı oylar,
--    anlatım ne kadar eskiyse o kadar az etki eder (yarı ömür 180 gün).
--    Böylece eski iyi anlatımlar sonsuza kadar kalkan olmaz; yeni kötü
--    anlatımlar itibarı hissedilir şekilde düşürür. Hiç anlatım yazmayan
--    birinin itibarı ise sırf zaman geçti diye düşmez (oranı değişmez).
-- 2) Son 60 gün ayrıca kontrol edilir. O dönemde en az 15 değerlendirme
--    varsa, her rozet için son dönem güveninin de rozet eşiğinin en fazla
--    10 puan altında olması gerekir; değilse rozet bir alt seviyeye iner.
--    Son dönem güveni %40'ın altına düşerse tüm rozetler askıya alınır.
-- 3) Askıya alınan rozet "askidaki_rozet" olarak gösterilir; kullanıcı
--    yeniden iyi anlatımlar yaptıkça kendiliğinden geri gelir.

begin;

create or replace function public.wilson_alt_sinir(p numeric, n numeric)
returns numeric
language sql
immutable
as $$
  select case when n is null or n <= 0 then 0 else greatest(0,
    ((p + 3.8416 / (2 * n)) - 1.96 * sqrt(greatest(0, p * (1 - p) + 3.8416 / (4 * n)) / n))
    / (1 + 3.8416 / n)) end;
$$;

create or replace view public.profil_anlatim_itibari as
with rozet_tablosu (seviye, ad, en_az_anlatim, en_az_oy, esik) as (
  values
    (1, 'Yardımsever', 1, 3, .50), (2, 'Katkıcı', 3, 10, .55), (3, 'Açıklayıcı', 5, 25, .60),
    (4, 'Öğretici', 10, 50, .65), (5, 'Güvenilir', 20, 120, .70), (6, 'Usta Anlatıcı', 35, 250, .74),
    (7, 'Uzman', 50, 400, .78), (8, 'Rehber', 75, 600, .82), (9, 'Üstat', 100, 800, .86),
    (10, 'Bilge', 150, 1500, .90)
), oy_detay as (
  select o.anlatim_id, o.oy_turu,
    case o.oy_turu when 'faydali' then 1.0 when 'yetersiz' then 0.25 else 0 end as deger,
    power(0.5::numeric, (greatest(0, extract(epoch from (now() - a.olusturma_tarihi)) / 86400.0) / 180.0)::numeric) as agirlik,
    a.olusturma_tarihi > now() - interval '60 days' as yeni
  from public.oylar o join public.anlatimlar a on a.id = o.anlatim_id
), puanlar as (
  select a.kullanici_id,
    count(distinct a.id)::int as anlatim_sayisi,
    count(d.anlatim_id)::int as oy_sayisi,
    count(*) filter (where d.oy_turu = 'faydali')::int as faydali_sayisi,
    count(*) filter (where d.oy_turu = 'yetersiz')::int as yetersiz_sayisi,
    count(*) filter (where d.oy_turu = 'yanlis')::int as yanlis_sayisi,
    coalesce(sum(d.deger * d.agirlik), 0) as agirlikli_toplam,
    coalesce(sum(d.agirlik), 0) as agirlik_toplami,
    count(*) filter (where d.yeni)::int as son_donem_oy,
    coalesce(sum(d.deger) filter (where d.yeni), 0) as son_donem_toplam
  from public.anlatimlar a left join oy_detay d on d.anlatim_id = a.id
  group by a.kullanici_id
), skor as (
  select *,
    -- Weighted share of useful ratings, but the confidence interval uses the
    -- real number of ratings so inactivity alone doesn't lower the score.
    public.wilson_alt_sinir(case when agirlik_toplami > 0 then agirlikli_toplam / agirlik_toplami else 0 end, oy_sayisi) as guven,
    public.wilson_alt_sinir(case when son_donem_oy > 0 then son_donem_toplam / son_donem_oy else 0 end, son_donem_oy) as son_donem_guven
  from puanlar
), seviyeler as (
  select s.*,
    coalesce((select max(r.seviye) from rozet_tablosu r
      where s.anlatim_sayisi >= r.en_az_anlatim and s.oy_sayisi >= r.en_az_oy and s.guven >= r.esik), 0) as hak_edilen,
    case
      when s.son_donem_oy < 15 then null
      when s.son_donem_guven < .40 then 0
      else coalesce((select max(r.seviye) from rozet_tablosu r
        where s.anlatim_sayisi >= r.en_az_anlatim and s.oy_sayisi >= r.en_az_oy
          and s.guven >= r.esik and s.son_donem_guven >= r.esik - .10), 0)
    end as son_donem_siniri
  from skor s
), sonuc as (
  select *, case when son_donem_siniri is null then hak_edilen else least(hak_edilen, son_donem_siniri) end as seviye
  from seviyeler
)
select x.kullanici_id, x.anlatim_sayisi, x.oy_sayisi, x.faydali_sayisi, x.yetersiz_sayisi,
  x.yanlis_sayisi,
  round(case when x.son_donem_oy >= 15 then least(x.guven, x.son_donem_guven) else x.guven end * 100)::int as guven_yuzdesi,
  (select ad from rozet_tablosu where seviye = x.seviye) as rozet,
  case
    when x.son_donem_oy >= 15 and x.son_donem_guven < .40 then 'Dikkat'
    when x.guven < .35 and x.oy_sayisi >= 5 then 'Dikkat'
    when x.guven < .50 and x.oy_sayisi >= 5 then 'Gelişiyor'
    when x.guven < .60 and x.oy_sayisi >= 5 then 'Temkinli'
    else null end as olumsuz_rozet,
  x.seviye::int as rozet_seviyesi,
  case when x.hak_edilen > x.seviye then (select ad from rozet_tablosu where seviye = x.hak_edilen) end as askidaki_rozet,
  x.son_donem_oy,
  round(x.son_donem_guven * 100)::int as son_donem_guven_yuzdesi
from sonuc x;

grant select on public.profil_anlatim_itibari to authenticated;

commit;
