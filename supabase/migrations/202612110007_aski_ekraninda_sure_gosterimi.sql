-- The suspension gate needs the original start time to display the total duration.
drop function if exists public.hesap_askiya_alma_durumu();

create function public.hesap_askiya_alma_durumu()
returns table (
  askida boolean,
  neden text,
  baslangic timestamptz,
  bitis timestamptz,
  itiraz_durumu text
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    a.kaldirildi is null and a.bitis > now(),
    case when a.kaldirildi is null and a.bitis > now() then a.neden else null end,
    case when a.kaldirildi is null and a.bitis > now() then a.baslangic else null end,
    case when a.kaldirildi is null and a.bitis > now() then a.bitis else null end,
    i.durum
  from (select auth.uid() as uid) u
  left join public.hesap_askiya_almalar a on a.kullanici_id = u.uid
  left join lateral (
    select it.durum
    from public.hesap_aski_itirazlari it
    where it.kullanici_id = u.uid
    order by it.olusturma_tarihi desc
    limit 1
  ) i on true;
$$;

revoke all on function public.hesap_askiya_alma_durumu() from public, anon;
grant execute on function public.hesap_askiya_alma_durumu() to authenticated;
