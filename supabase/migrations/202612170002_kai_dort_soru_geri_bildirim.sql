-- KAI: en iyi 4 soru (her sorudan tek, en iyi anlatım) ve "İşine yaradı mı?" geri bildirimi.
-- 202612160001_kai_topluluk_arama.sql çalıştırıldıktan sonra uygulanır.

begin;

create table if not exists public.kai_geri_bildirimleri (
  kullanici_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  anlatim_id uuid not null references public.anlatimlar (id) on delete cascade,
  yaradi boolean not null,
  olusturma_tarihi timestamptz not null default now(),
  primary key (kullanici_id, anlatim_id)
);
create index if not exists kai_geri_bildirimleri_anlatim_idx on public.kai_geri_bildirimleri (anlatim_id);

alter table public.kai_geri_bildirimleri enable row level security;
revoke all on table public.kai_geri_bildirimleri from public, anon, authenticated;
grant select, insert, update on table public.kai_geri_bildirimleri to authenticated;

-- Herkes yalnızca kendi cevabını görür ve değiştirir.
drop policy if exists kai_geri_bildirim_kendi on public.kai_geri_bildirimleri;
create policy kai_geri_bildirim_kendi on public.kai_geri_bildirimleri for all to authenticated
  using (kullanici_id = auth.uid()) with check (kullanici_id = auth.uid());

-- Sıralamaya küçük etki (en fazla ±0,1). Yalnızca toplam sonucu verir, kimin ne dediğini değil.
-- Anlatımı yazanın kendi cevabı sayılmaz; az cevapta etki küçük kalır.
create or replace function public.kai_yararlilik(p_anlatim uuid)
returns numeric
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select coalesce(sum(case when g.yaradi then 1 else -1 end)::numeric / (count(*) + 5), 0) * 0.1
  from public.kai_geri_bildirimleri g
  join public.anlatimlar a on a.id = g.anlatim_id
  where g.anlatim_id = p_anlatim and g.kullanici_id <> a.kullanici_id;
$$;
revoke all on function public.kai_yararlilik(uuid) from public, anon;
grant execute on function public.kai_yararlilik(uuid) to authenticated;

create or replace function public.kai_topluluk_ara(
  p_metin text,
  p_ders text default '',
  p_limit integer default 4
)
returns table (
  tur text,
  soru_id uuid,
  soru_baslik text,
  soru_ders text,
  soru_konu text,
  soru_aciklama text,
  anlatim_id uuid,
  anlatim_icerik text,
  yazar text,
  rozet text,
  faydali integer,
  yetersiz integer,
  yanlis integer,
  eslesme integer,
  puan numeric
)
language sql
stable
security invoker
set search_path = pg_catalog, public
as $$
  with q as (
    select public.kai_govde(left(coalesce(p_metin, ''), 600)) as g
  ), esik as (
    -- En fazla 3 anahtarlı aramada 1, daha uzunda en az 2 anahtar eşleşmeli; ayrıca anahtarların en az %30'u.
    select q.g, cardinality(q.g) as toplam,
      case when cardinality(q.g) <= 3 then 1 else 2 end as en_az
    from q
  ), engelli as (
    select e.engellenen_id as id from public.dm_engellemeleri e where e.engelleyen_id = auth.uid()
  ), oy as (
    select o.anlatim_id,
      count(*) filter (where o.oy_turu = 'faydali')::int as faydali,
      count(*) filter (where o.oy_turu = 'yetersiz')::int as yetersiz,
      count(*) filter (where o.oy_turu = 'yanlis')::int as yanlis
    from public.oylar o
    where o.anlatim_id in (
      select a.id from public.anlatimlar a join public.sorular s on s.id = a.soru_id, esik
      where s.govde && esik.g)
    group by o.anlatim_id
  ), cevapli as (
    select s.id as soru_id, s.baslik, s.ders, s.konu, s.aciklama,
      a.id as anlatim_id, a.icerik, a.kullanici_id as yazar_id,
      coalesce(oy.faydali, 0) as faydali, coalesce(oy.yetersiz, 0) as yetersiz, coalesce(oy.yanlis, 0) as yanlis,
      cardinality(array(select unnest(esik.g) intersect select unnest(s.govde || a.govde))) as ortak,
      esik.toplam, esik.en_az
    from esik
    join public.sorular s on s.govde && esik.g
    join public.anlatimlar a on a.soru_id = s.id
    left join oy on oy.anlatim_id = a.id
    where (coalesce(p_ders, '') = '' or s.ders = p_ders)
      and s.kullanici_id not in (select id from engelli)
      and a.kullanici_id not in (select id from engelli)
  ), puanli as (
    select c.*,
      (c.faydali + c.yetersiz + c.yanlis) as oy_sayisi,
      public.wilson_alt_sinir(
        case when (c.faydali + c.yetersiz + c.yanlis) > 0
          then (c.faydali + 0.25 * c.yetersiz) / (c.faydali + c.yetersiz + c.yanlis) else 0 end,
        (c.faydali + c.yetersiz + c.yanlis)::numeric) as kalite,
      case i.rozet
        when 'Yardımsever' then 1
        when 'Katkıcı' then 2
        when 'Açıklayıcı' then 3
        when 'Öğretici' then 4
        when 'Güvenilir' then 5
        when 'Usta Anlatıcı' then 6
        when 'Uzman' then 7
        when 'Rehber' then 8
        when 'Üstat' then 9
        when 'Bilge' then 10
        else 0
      end as yazar_seviyesi,
      i.rozet as yazar_rozeti
    from cevapli c
    left join public.profil_anlatim_itibari i on i.kullanici_id = c.yazar_id
    where c.ortak >= c.en_az and c.ortak::numeric / c.toplam >= 0.3
  ), elenmis as (
    select p.*,
      round((p.ortak::numeric / p.toplam) * 0.6 + p.kalite * 0.3 + (p.yazar_seviyesi / 10.0) * 0.1 + public.kai_yararlilik(p.anlatim_id), 4) as skor,
      row_number() over (
        partition by p.soru_id
        order by (p.ortak::numeric / p.toplam) * 0.6 + p.kalite * 0.3 + (p.yazar_seviyesi / 10.0) * 0.1 + public.kai_yararlilik(p.anlatim_id) desc, p.anlatim_id
      ) as soru_sirasi
    from puanli p
    -- Çoğunlukla "yanlış bilgi" işaretlenen ya da açıkça yetersiz bulunan anlatımlar gösterilmez.
    where not (p.oy_sayisi >= 3 and p.yanlis::numeric / p.oy_sayisi >= 0.34)
      and not (p.oy_sayisi >= 5 and p.kalite < 0.15)
  ), anlatimlar_sonuc as (
    select 'anlatim'::text as tur, e.soru_id, e.baslik, e.ders, e.konu, e.aciklama,
      e.anlatim_id, e.icerik, k.takma_ad::text as yazar, e.yazar_rozeti::text as rozet,
      e.faydali, e.yetersiz, e.yanlis,
      round(e.ortak::numeric / e.toplam * 100)::int as eslesme, e.skor
    from elenmis e
    left join public.profil_kartlari k on k.kullanici_id = (
      select a.kullanici_id from public.anlatimlar a where a.id = e.anlatim_id)
    where e.soru_sirasi <= 1
    order by e.skor desc, e.anlatim_id
    limit least(greatest(coalesce(p_limit, 4), 1), 10)
  ), cevapsiz_sonuc as (
    select 'cevapsiz_soru'::text as tur, s.id, s.baslik, s.ders, s.konu, s.aciklama,
      null::uuid, null::text, null::text, null::text, 0, 0, 0,
      round(cardinality(array(select unnest(esik.g) intersect select unnest(s.govde)))::numeric / esik.toplam * 100)::int,
      0::numeric
    from esik
    join public.sorular s on s.govde && esik.g
    where not exists (select 1 from public.anlatimlar a where a.soru_id = s.id)
      and (coalesce(p_ders, '') = '' or s.ders = p_ders)
      and s.kullanici_id not in (select id from engelli)
      and cardinality(array(select unnest(esik.g) intersect select unnest(s.govde))) >= esik.en_az
      and cardinality(array(select unnest(esik.g) intersect select unnest(s.govde)))::numeric / esik.toplam >= 0.3
    order by 14 desc, s.olusturma_tarihi desc
    limit 3
  )
  select * from anlatimlar_sonuc
  union all
  select * from cevapsiz_sonuc;
$$;

revoke all on function public.kai_topluluk_ara(text, text, integer) from public, anon;
grant execute on function public.kai_topluluk_ara(text, text, integer) to authenticated;

commit;
