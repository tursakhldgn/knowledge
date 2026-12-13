-- KAI Koç abonelikleri. Kullanıcı yalnızca okur; kayıt ödeme sistemi ya da yönetici tarafından yazılır.
create table if not exists public.abonelikler (
  kullanici_id uuid primary key references auth.users(id) on delete cascade,
  paket text not null check (paket in ('standart', 'pro')),
  bitis timestamptz not null
);
alter table public.abonelikler enable row level security;
revoke all on public.abonelikler from public, anon, authenticated;
grant select on public.abonelikler to authenticated;
drop policy if exists abonelik_kendi_oku on public.abonelikler;
create policy abonelik_kendi_oku on public.abonelikler for select to authenticated using (auth.uid() = kullanici_id);

create or replace function public.kai_paketi()
returns text
language sql
stable
security invoker
set search_path = pg_catalog, public
as $$
  select coalesce(
    (select a.paket from public.abonelikler a where a.kullanici_id = auth.uid() and a.bitis > now()),
    'free');
$$;
revoke all on function public.kai_paketi() from public, anon;
grant execute on function public.kai_paketi() to authenticated;
