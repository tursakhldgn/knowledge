-- Tek ücretli paket: Destekçi. Temel özellikler herkese ücretsiz; paket yalnızca ek yetki açar.
-- Hangi paketin neyi açtığı plan_yetkileri tablosundan değiştirilebilir.
--
-- Ödeme sistemi bağlanana kadar paket elle verilir (SQL Editor):
--   insert into public.abonelikler (kullanici_id, paket, bitis)
--   select id, 'destekci', now() + interval '30 days' from auth.users where email = 'kisi@ornek.com'
--   on conflict (kullanici_id) do update set paket = excluded.paket, bitis = excluded.bitis;

begin;

alter table public.abonelikler drop constraint if exists abonelikler_paket_check;
alter table public.abonelikler add constraint abonelikler_paket_check check (paket in ('destekci', 'standart', 'pro'));

create table if not exists public.plan_yetkileri (
  paket text not null,
  ozellik text not null,
  primary key (paket, ozellik)
);
alter table public.plan_yetkileri enable row level security;
revoke all on table public.plan_yetkileri from public, anon, authenticated;
grant select on table public.plan_yetkileri to authenticated;
drop policy if exists plan_yetkileri_oku on public.plan_yetkileri;
create policy plan_yetkileri_oku on public.plan_yetkileri for select to authenticated using (true);
insert into public.plan_yetkileri (paket, ozellik)
select p, o from unnest(array['destekci', 'standart', 'pro']) p,
  unnest(array['gelisim_analizi', 'destekci_rozeti', 'profil_rengi', 'toplu_aktarim']) o
on conflict do nothing;

create or replace function public.yetkilerim()
returns text[]
language sql
stable
security invoker
set search_path = pg_catalog, public
as $$
  select coalesce(array_agg(y.ozellik), '{}'::text[])
  from public.abonelikler a join public.plan_yetkileri y on y.paket = a.paket
  where a.kullanici_id = auth.uid() and a.bitis > now();
$$;
revoke all on function public.yetkilerim() from public, anon;
grant execute on function public.yetkilerim() to authenticated;

create table if not exists public.profil_susleri (
  kullanici_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  renk text not null check (renk in ('altin', 'mor', 'yesil', 'mavi'))
);
alter table public.profil_susleri enable row level security;
revoke all on table public.profil_susleri from public, anon, authenticated;
grant select, insert, update on table public.profil_susleri to authenticated;
drop policy if exists profil_susu_oku on public.profil_susleri;
create policy profil_susu_oku on public.profil_susleri for select to authenticated using (kullanici_id = auth.uid());
drop policy if exists profil_susu_ekle on public.profil_susleri;
create policy profil_susu_ekle on public.profil_susleri for insert to authenticated
  with check (kullanici_id = auth.uid() and 'profil_rengi' = any (public.yetkilerim()));
drop policy if exists profil_susu_degistir on public.profil_susleri;
create policy profil_susu_degistir on public.profil_susleri for update to authenticated
  using (kullanici_id = auth.uid()) with check (kullanici_id = auth.uid() and 'profil_rengi' = any (public.yetkilerim()));

-- Başkasının profilinde yalnızca görünen kısmı verir: rozet var mı, hangi renk. Bitiş tarihi gizli kalır.
create or replace function public.profil_destegi(p_kullanici uuid)
returns table (rozet boolean, renk text)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    exists (select 1 from public.plan_yetkileri y where y.paket = a.paket and y.ozellik = 'destekci_rozeti'),
    (select s.renk from public.profil_susleri s where s.kullanici_id = a.kullanici_id
       and exists (select 1 from public.plan_yetkileri y where y.paket = a.paket and y.ozellik = 'profil_rengi'))
  from public.abonelikler a
  where a.kullanici_id = p_kullanici and a.bitis > now();
$$;
revoke all on function public.profil_destegi(uuid) from public, anon;
grant execute on function public.profil_destegi(uuid) to authenticated;

commit;
