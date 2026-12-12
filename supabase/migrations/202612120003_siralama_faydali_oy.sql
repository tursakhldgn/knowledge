-- Sıralama puanı yalnızca faydalı oylardan hesaplanır.
-- İlk 10 ve çağıran kullanıcının kendi satırı.
create or replace function public.topluluk_siralamasi()
returns table (sira bigint, kullanici_id uuid, takma_ad text, avatar_url text, puan bigint, anlatim_sayisi bigint)
language sql
stable
security invoker
set search_path = pg_catalog, public
as $$
  with toplam as (
    select a.kullanici_id, count(distinct a.id) as anlatim_sayisi, count(o.anlatim_id) filter (where o.oy_turu = 'faydali') as puan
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

