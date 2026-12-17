-- Keep blocked users' questions and answers out of feed filters and ordering.
begin;

create or replace function public.akis_sorulari(
  p_ders text,
  p_konu text,
  p_gun integer,
  p_durum text,
  p_arama text,
  p_sirala text,
  p_limit integer,
  p_offset integer
)
returns setof public.sorular
language sql
stable
security invoker
set search_path = pg_catalog, public
as $$
  with engelli as (
    select e.engellenen_id as id
    from public.dm_engellemeleri e
    where e.engelleyen_id = auth.uid()
  ), gorunen_anlatimlar as (
    select a.*
    from public.anlatimlar a
    where a.kullanici_id not in (select id from engelli)
  ), aranan as (
    select lower(translate(trim(coalesce(p_arama, '')), 'Iİ', 'ıi')) as q
  )
  select s.*
  from public.sorular s
  cross join aranan
  where s.kullanici_id not in (select id from engelli)
    and (coalesce(p_ders, '') = '' or s.ders = p_ders)
    and (coalesce(p_konu, '') = '' or s.konu = p_konu)
    and (coalesce(p_gun, 0) <= 0 or s.olusturma_tarihi >= now() - make_interval(days => p_gun))
    and (p_durum <> 'cevapli' or exists (
      select 1 from gorunen_anlatimlar a where a.soru_id = s.id
    ))
    and (p_durum <> 'cevapsiz' or not exists (
      select 1 from gorunen_anlatimlar a where a.soru_id = s.id
    ))
    and (
      aranan.q = ''
      or strpos(lower(translate(concat_ws(' ', s.baslik, s.konu, s.ders, s.aciklama, public.kai_etiket_metni(s.etiketler)), 'Iİ', 'ıi')), aranan.q) > 0
      or exists (
        select 1 from public.profil_kartlari p
        where p.kullanici_id = s.kullanici_id
          and strpos(lower(translate(p.takma_ad, 'Iİ', 'ıi')), aranan.q) > 0
      )
      or exists (
        select 1 from gorunen_anlatimlar a
        where a.soru_id = s.id
          and strpos(lower(translate(a.icerik, 'Iİ', 'ıi')), aranan.q) > 0
      )
    )
  order by
    case
      when p_sirala = 'oy' then (
        select count(*)
        from gorunen_anlatimlar a
        join public.oylar o on o.anlatim_id = a.id
        where a.soru_id = s.id
          and o.oy_turu = 'faydali'
      )
      when p_sirala = 'anlatim' then (
        select count(*) from gorunen_anlatimlar a where a.soru_id = s.id
      )
    end desc nulls last,
    s.olusturma_tarihi desc,
    s.id
  limit least(greatest(coalesce(p_limit, 20), 1), 1000)
  offset greatest(coalesce(p_offset, 0), 0);
$$;

revoke all on function public.akis_sorulari(text, text, integer, text, text, text, integer, integer) from public, anon;
grant execute on function public.akis_sorulari(text, text, integer, text, text, text, integer, integer) to authenticated;

commit;
