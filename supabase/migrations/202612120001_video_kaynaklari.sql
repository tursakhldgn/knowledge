create table if not exists public.video_kaynaklari (
  id uuid primary key default gen_random_uuid(),
  kullanici_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  youtube_video_id text not null check (youtube_video_id ~ '^[A-Za-z0-9_-]{11}$'),
  youtube_url text not null,
  baslik text not null check (char_length(baslik) between 1 and 200),
  ders text check (ders is null or char_length(ders) <= 80),
  hedef_seviye text not null check (hedef_seviye in ('auto','ortaokul','9','10','11','12','tyt','ayt')),
  algilanan_seviye text not null check (char_length(algilanan_seviye) between 1 and 80),
  seviye_aciklamasi text not null check (char_length(seviye_aciklamasi) <= 500),
  ozet text not null check (char_length(ozet) between 1 and 12000),
  notlar jsonb not null default '[]'::jsonb check (jsonb_typeof(notlar) = 'array'),
  quiz jsonb not null default '[]'::jsonb check (jsonb_typeof(quiz) = 'array'),
  olusturma_tarihi timestamptz not null default now()
);

create index if not exists video_kaynaklari_kullanici_tarih_idx
  on public.video_kaynaklari (kullanici_id, olusturma_tarihi desc);

alter table public.video_kaynaklari enable row level security;
revoke all privileges on public.video_kaynaklari from public, anon, authenticated;
grant select, insert, delete on public.video_kaynaklari to authenticated;

drop policy if exists video_kaynaklari_kendi_oku on public.video_kaynaklari;
create policy video_kaynaklari_kendi_oku on public.video_kaynaklari
  for select to authenticated using (auth.uid() = kullanici_id);
drop policy if exists video_kaynaklari_kendi_ekle on public.video_kaynaklari;
create policy video_kaynaklari_kendi_ekle on public.video_kaynaklari
  for insert to authenticated with check (auth.uid() = kullanici_id);
drop policy if exists video_kaynaklari_kendi_sil on public.video_kaynaklari;
create policy video_kaynaklari_kendi_sil on public.video_kaynaklari
  for delete to authenticated using (auth.uid() = kullanici_id);

-- Independent per-account limit: at most two video analyses per hour and
-- three per day. This protects the provider key and the account's quota.
create table if not exists public.video_kaynak_analiz_haklari (
  id bigint generated always as identity primary key,
  kullanici_id uuid not null references auth.users(id) on delete cascade,
  olusturma_tarihi timestamptz not null default now()
);
create index if not exists video_kaynak_analiz_haklari_kullanici_tarih_idx
  on public.video_kaynak_analiz_haklari (kullanici_id, olusturma_tarihi desc);
alter table public.video_kaynak_analiz_haklari enable row level security;
revoke all privileges on public.video_kaynak_analiz_haklari from public, anon, authenticated;

create or replace function public.video_kaynak_analiz_hakki_kullan()
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  uid uuid := auth.uid();
  saatlik integer;
  gunluk integer;
begin
  if uid is null then raise exception 'GIRIS_GEREKLI' using errcode = '42501'; end if;

  perform pg_advisory_xact_lock(hashtextextended(uid::text || ':video-kaynak', 0));
  select count(*) filter (where olusturma_tarihi > now() - interval '1 hour')::integer,
         count(*) filter (where olusturma_tarihi > now() - interval '24 hours')::integer
    into saatlik, gunluk
  from public.video_kaynak_analiz_haklari
  where kullanici_id = uid;

  if saatlik >= 2 then raise exception 'VIDEO_SAATLIK_LIMIT'; end if;
  if gunluk >= 3 then raise exception 'VIDEO_GUNLUK_LIMIT'; end if;

  insert into public.video_kaynak_analiz_haklari (kullanici_id) values (uid);
  return gunluk + 1;
end;
$$;
revoke all on function public.video_kaynak_analiz_hakki_kullan() from public, anon;
grant execute on function public.video_kaynak_analiz_hakki_kullan() to authenticated;
