begin;

create or replace function public.akis_one_cikan_anlatimlar(p_soru_idler uuid[])
returns table (
  id uuid,
  soru_id uuid,
  kullanici_id uuid,
  icerik text,
  olusturma_tarihi timestamptz,
  anlatim_sayisi bigint
)
language sql
stable
security invoker
set search_path = pg_catalog, public
as $$
  with oylar as (
    select
      a.id,
      a.soru_id,
      a.kullanici_id,
      a.icerik,
      a.olusturma_tarihi,
      count(o.anlatim_id)::numeric as toplam,
      count(*) filter (where o.oy_turu = 'faydali')::numeric as faydali,
      count(*) filter (where o.oy_turu = 'yanlis')::numeric as yanlis
    from public.anlatimlar a
    left join public.oylar o on o.anlatim_id = a.id
    where a.soru_id = any(coalesce(p_soru_idler, '{}'::uuid[]))
      and not exists (
        select 1
        from public.dm_engellemeleri e
        where e.engelleyen_id = auth.uid()
          and e.engellenen_id = a.kullanici_id
      )
    group by a.id
  ), puanlar as (
    select
      x.*,
      count(*) over (partition by x.soru_id) as anlatim_sayisi,
      case when x.toplam = 0 then 0::numeric else
        greatest(0::numeric, public.wilson_alt_sinir(x.faydali / x.toplam, x.toplam) - .25 * x.yanlis / x.toplam)
      end as puan
    from oylar x
  ), sirali as (
    select
      p.*,
      row_number() over (partition by p.soru_id order by p.puan desc, p.olusturma_tarihi desc, p.id desc) as sira
    from puanlar p
  )
  select x.id, x.soru_id, x.kullanici_id, x.icerik, x.olusturma_tarihi, x.anlatim_sayisi
  from sirali x
  where x.sira = 1;
$$;

revoke all on function public.akis_one_cikan_anlatimlar(uuid[]) from public, anon;
grant execute on function public.akis_one_cikan_anlatimlar(uuid[]) to authenticated;

commit;
