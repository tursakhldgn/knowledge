-- Ön kayıt: herkese açık sayaç + lansman sonrası hatırlatma e-postaları için alanlar.
alter table public.onkayit
  add column if not exists abonelik_iptal boolean not null default false,
  add column if not exists son_hatirlatma timestamptz,
  add column if not exists hatirlatma_sayisi integer not null default 0;

-- Yalnızca sayıyı verir; e-postalar görünmez.
create or replace function public.onkayit_sayisi()
returns bigint
language sql
stable
security definer
set search_path = public
as $$ select count(*) from public.onkayit $$;
revoke all on function public.onkayit_sayisi() from public;
grant execute on function public.onkayit_sayisi() to anon, authenticated;

-- Hâlâ üye olmamış, aboneliği iptal etmemiş ve son 3 günde mail almamış adresler. Yalnızca sunucu (service_role) çağırabilir.
create or replace function public.onkayit_hatirlatma_adaylari(p_limit integer default 200)
returns table (id uuid, eposta text)
language sql
stable
security definer
set search_path = public, auth
as $$
  select o.id, o.eposta
  from public.onkayit o
  where not o.abonelik_iptal
    and o.hatirlatma_sayisi < 5
    and (o.son_hatirlatma is null or o.son_hatirlatma < now() - interval '3 days')
    and not exists (select 1 from auth.users u where lower(u.email) = lower(o.eposta))
  order by o.olusturma_tarihi
  limit greatest(1, least(p_limit, 500))
$$;
revoke all on function public.onkayit_hatirlatma_adaylari(integer) from public, anon, authenticated;
grant execute on function public.onkayit_hatirlatma_adaylari(integer) to service_role;
