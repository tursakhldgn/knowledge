-- Ön kayıt (bekleme listesi). Anonim ziyaretçiler yalnızca e-posta EKLEYEBİLİR; kimse listeyi API'den okuyamaz.
create table if not exists public.onkayit (
  id uuid primary key default gen_random_uuid(),
  eposta text not null check (length(eposta) <= 254 and eposta ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  olusturma_tarihi timestamptz not null default now()
);
create unique index if not exists onkayit_eposta_benzersiz on public.onkayit (lower(eposta));
alter table public.onkayit enable row level security;
drop policy if exists "onkayit_ekle" on public.onkayit;
create policy "onkayit_ekle" on public.onkayit for insert to anon, authenticated with check (true);
revoke all on public.onkayit from anon, authenticated;
grant insert on public.onkayit to anon, authenticated;
