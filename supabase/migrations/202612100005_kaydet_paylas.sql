-- Soru kaydetme ve paylaşma.

begin;

-- 1) Kaydedilen sorular: her kullanıcı yalnızca kendi listesini görür ve değiştirir.
create table if not exists public.kaydedilen_sorular (
  kullanici_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  soru_id uuid not null references public.sorular(id) on delete cascade,
  olusturuldu_at timestamptz not null default now(),
  primary key (kullanici_id, soru_id)
);

create index if not exists kaydedilen_sorular_kullanici_tarih
  on public.kaydedilen_sorular (kullanici_id, olusturuldu_at desc);

alter table public.kaydedilen_sorular enable row level security;

drop policy if exists "kaydedilenler_kendi_okur" on public.kaydedilen_sorular;
create policy "kaydedilenler_kendi_okur" on public.kaydedilen_sorular
  for select to authenticated using (kullanici_id = auth.uid());

drop policy if exists "kaydedilenler_kendi_ekler" on public.kaydedilen_sorular;
create policy "kaydedilenler_kendi_ekler" on public.kaydedilen_sorular
  for insert to authenticated with check (kullanici_id = auth.uid());

drop policy if exists "kaydedilenler_kendi_siler" on public.kaydedilen_sorular;
create policy "kaydedilenler_kendi_siler" on public.kaydedilen_sorular
  for delete to authenticated using (kullanici_id = auth.uid());

grant select, insert, delete on public.kaydedilen_sorular to authenticated;

-- 2) Paylaşılan soru linkinin önizlemesi (WhatsApp/Instagram kartı ve /s/... sayfası).
-- Giriş yapmamış biri de linki açabilsin diye yalnızca tek bir sorunun
-- başlığını, dersini, konusunu ve anlatım sayısını döndürür; açıklama,
-- anlatımların içeriği ve yazar bilgisi gösterilmez.
create or replace function public.paylasilan_soru(p_soru_id uuid)
returns table (id uuid, ders text, konu text, baslik text, anlatim_sayisi integer)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select s.id, s.ders::text, s.konu::text, s.baslik::text,
         (select count(*)::int from public.anlatimlar a where a.soru_id = s.id)
  from public.sorular s
  where s.id = p_soru_id;
$$;

revoke all on function public.paylasilan_soru(uuid) from public;
grant execute on function public.paylasilan_soru(uuid) to anon, authenticated;

commit;
