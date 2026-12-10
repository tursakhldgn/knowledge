-- KAI Koç: her kullanıcının yapay zekâ çözüm isteklerini sayar (kötüye kullanımı ve maliyeti sınırlamak için).
-- Run this in Supabase SQL Editor as one migration.

begin;

create table if not exists public.kai_koc_kullanimlari (
  id uuid primary key default gen_random_uuid(),
  kullanici_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  olusturuldu_at timestamptz not null default now()
);

create index if not exists kai_koc_kullanimlari_kullanici_zaman_idx
  on public.kai_koc_kullanimlari (kullanici_id, olusturuldu_at desc);

alter table public.kai_koc_kullanimlari enable row level security;
revoke all on table public.kai_koc_kullanimlari from public, anon, authenticated;
grant select, insert, delete on table public.kai_koc_kullanimlari to authenticated;

drop policy if exists "kai_koc_kendi_kullanimini_gorur" on public.kai_koc_kullanimlari;
create policy "kai_koc_kendi_kullanimini_gorur"
  on public.kai_koc_kullanimlari for select to authenticated
  using (kullanici_id = auth.uid());

drop policy if exists "kai_koc_kendi_kullanimini_ekler" on public.kai_koc_kullanimlari;
create policy "kai_koc_kendi_kullanimini_ekler"
  on public.kai_koc_kullanimlari for insert to authenticated
  with check (kullanici_id = auth.uid());

-- Yapay zekâ hata verirse istek hakkı geri verilebilsin diye kullanıcı kendi kaydını silebilir.
drop policy if exists "kai_koc_kendi_kullanimini_siler" on public.kai_koc_kullanimlari;
create policy "kai_koc_kendi_kullanimini_siler"
  on public.kai_koc_kullanimlari for delete to authenticated
  using (kullanici_id = auth.uid());

commit;
