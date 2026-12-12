-- Akış ve sıralama: filtreleme, sıralama ve toplamlar veritabanında yapılır.
-- security invoker: çağıran kullanıcının RLS kuralları aynen geçerlidir.

create index if not exists sorular_tarih_idx on public.sorular (olusturma_tarihi desc, id);
create index if not exists anlatimlar_soru_idx on public.anlatimlar (soru_id);
create index if not exists anlatimlar_kullanici_idx on public.anlatimlar (kullanici_id);

create or replace function public.akis_sorulari(
  p_ders text default '',
  p_konu text default '',
  p_gun integer default 0,
  p_durum text default 'hepsi',
  p_arama text default '',
  p_sirala text default 'yeni',
  p_limit integer default 20
)
returns setof public.sorular
language sql
stable
security invoker
set search_path = pg_catalog, public
as $$
  -- translate: Türkçe I/İ harflerini doğru küçültmek için.
  with aranan as (
    select lower(translate(trim(coalesce(p_arama, '')), 'Iİ', 'ıi')) as q
  )
  select s.*
  from public.sorular s
  cross join aranan
  where (coalesce(p_ders, '') = '' or s.ders = p_ders)
    and (coalesce(p_konu, '') = '' or s.konu = p_konu)
    and (coalesce(p_gun, 0) <= 0 or s.olusturma_tarihi >= now() - make_interval(days => p_gun))
    and (p_durum <> 'cevapli' or exists (select 1 from public.anlatimlar a where a.soru_id = s.id))
    and (p_durum <> 'cevapsiz' or not exists (select 1 from public.anlatimlar a where a.soru_id = s.id))
    and (
      aranan.q = ''
      or strpos(lower(translate(concat_ws(' ', s.baslik, s.konu, s.ders, s.aciklama), 'Iİ', 'ıi')), aranan.q) > 0
      or exists (
        select 1 from public.profil_kartlari p
        where p.kullanici_id = s.kullanici_id
          and strpos(lower(translate(p.takma_ad, 'Iİ', 'ıi')), aranan.q) > 0
      )
      or exists (
        select 1 from public.anlatimlar a
        where a.soru_id = s.id
          and strpos(lower(translate(a.icerik, 'Iİ', 'ıi')), aranan.q) > 0
      )
    )
  order by
    case
      when p_sirala = 'oy' then (
        select count(*) from public.anlatimlar a join public.oylar o on o.anlatim_id = a.id
        where a.soru_id = s.id)
      when p_sirala = 'anlatim' then (
        select count(*) from public.anlatimlar a where a.soru_id = s.id)
    end desc nulls last,
    s.olusturma_tarihi desc,
    s.id
  limit least(greatest(coalesce(p_limit, 20), 1), 1000);
$$;

-- İlk 10 ve çağıran kullanıcının kendi satırı.
create or replace function public.topluluk_siralamasi()
returns table (sira bigint, kullanici_id uuid, takma_ad text, avatar_url text, puan bigint, anlatim_sayisi bigint)
language sql
stable
security invoker
set search_path = pg_catalog, public
as $$
  with toplam as (
    select a.kullanici_id, count(distinct a.id) as anlatim_sayisi, count(o.anlatim_id) as puan
    from public.anlatimlar a
    left join public.oylar o on o.anlatim_id = a.id
    group by a.kullanici_id
  ), sirali as (
    select t.*, row_number() over (order by t.puan desc, t.anlatim_sayisi desc, t.kullanici_id) as sira
    from toplam t
  )
  select s.sira, s.kullanici_id, p.takma_ad::text, p.avatar_url::text, s.puan, s.anlatim_sayisi
  from sirali s
  left join public.profil_kartlari p on p.kullanici_id = s.kullanici_id
  where s.sira <= 10 or s.kullanici_id = auth.uid()
  order by s.sira;
$$;

revoke all on function public.akis_sorulari(text, text, integer, text, text, text, integer) from public, anon;
grant execute on function public.akis_sorulari(text, text, integer, text, text, text, integer) to authenticated;
revoke all on function public.topluluk_siralamasi() from public, anon;
grant execute on function public.topluluk_siralamasi() to authenticated;
