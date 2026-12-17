-- Everything the "Katkı" page needs, in one call. Reads with the caller's own rights (RLS).
begin;

create or replace function public.katki_ozeti()
returns jsonb
language sql
stable
security invoker
set search_path = pg_catalog, public
as $$
  with hafta as (
    -- Weeks start on Monday, Turkish time.
    select date_trunc('week', now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul' as bas
  ), engelli as (
    select e.engellenen_id as id from public.dm_engellemeleri e where e.engelleyen_id = auth.uid()
  ), oy as (
    -- A vote on one's own answer does not count.
    select a.id as anlatim_id, a.kullanici_id, o.olusturma_tarihi
    from public.oylar o
    join public.anlatimlar a on a.id = o.anlatim_id
    where o.oy_turu = 'faydali' and o.kullanici_id <> a.kullanici_id
  ), satir as (
    select a.kullanici_id, 1 as anlatim, 0 as puan, a.olusturma_tarihi >= h.bas as bu_hafta
    from public.anlatimlar a cross join hafta h
    union all
    select v.kullanici_id, 0, 1, v.olusturma_tarihi >= h.bas
    from oy v cross join hafta h
  ), toplam as (
    select d.donem, s.kullanici_id, sum(s.puan) as puan, sum(s.anlatim) as anlatim
    from satir s
    cross join (values ('hafta'), ('tum')) as d(donem)
    where d.donem = 'tum' or s.bu_hafta
    group by d.donem, s.kullanici_id
  ), sirali as (
    select t.*, row_number() over (partition by t.donem order by t.puan desc, t.anlatim desc, t.kullanici_id) as sira
    from toplam t
  ), gorunen as (
    select s.donem, s.sira, s.kullanici_id, s.puan, s.anlatim,
           p.takma_ad, p.avatar_url, p.avatar_cerceve_yolu
    from sirali s
    left join public.profil_kartlari p on p.kullanici_id = s.kullanici_id
    where (s.sira <= 10 and s.kullanici_id not in (select id from engelli))
      or s.kullanici_id = auth.uid()
      -- The row just above the caller, for the next goal.
      or exists (
        select 1 from sirali ben
        where ben.donem = s.donem and ben.kullanici_id = auth.uid() and s.sira = ben.sira - 1
      )
  ), cevapsiz as (
    select q.id, q.ders, q.konu, q.baslik, q.olusturma_tarihi
    from public.sorular q
    where q.kullanici_id is distinct from auth.uid()
      and q.kullanici_id not in (select id from engelli)
      and not exists (
        select 1 from public.anlatimlar a
        where a.soru_id = q.id and a.kullanici_id not in (select id from engelli)
      )
  )
  select jsonb_build_object(
    'siralama', coalesce((select jsonb_agg(to_jsonb(g) order by g.donem, g.sira) from gorunen g), '[]'::jsonb),
    'topluluk', jsonb_build_object(
      'soru', (select count(*) from public.sorular q cross join hafta h where q.olusturma_tarihi >= h.bas),
      'anlatim', (select count(*) from public.anlatimlar a cross join hafta h where a.olusturma_tarihi >= h.bas),
      'faydali', (select count(*) from oy v cross join hafta h where v.olusturma_tarihi >= h.bas)
    ),
    'bekleyen_sayisi', (select count(*) from cevapsiz),
    'bekleyen', coalesce((
      select jsonb_agg(to_jsonb(b) order by b.olusturma_tarihi desc)
      from (select * from cevapsiz order by olusturma_tarihi desc limit 30) b
    ), '[]'::jsonb)
  );
$$;

revoke all on function public.katki_ozeti() from public, anon;
grant execute on function public.katki_ozeti() to authenticated;

commit;
