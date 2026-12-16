-- Akışın üstündeki reklam hikâyeleri. Herkes (girişli) yayındaki hikâyeyi görür;
-- ekleme ve silme yalnızca app_metadata.role = 'admin' olan hesaba açıktır.

begin;

create table if not exists public.hikayeler (
  id uuid primary key default gen_random_uuid(),
  reklamveren text not null check (char_length(btrim(reklamveren)) between 1 and 40),
  gorsel_yolu text not null check (char_length(gorsel_yolu) <= 200),
  baglanti text check (baglanti is null or (baglanti ~ '^https://' and char_length(baglanti) <= 500)),
  bitis timestamptz not null,
  olusturma_tarihi timestamptz not null default now()
);
create index if not exists hikayeler_bitis_idx on public.hikayeler (bitis);

alter table public.hikayeler enable row level security;
revoke all on table public.hikayeler from public, anon, authenticated;
grant select, insert, delete on table public.hikayeler to authenticated;

drop policy if exists hikaye_oku on public.hikayeler;
create policy hikaye_oku on public.hikayeler for select to authenticated
  using (bitis > now() or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists hikaye_ekle_yonetici on public.hikayeler;
create policy hikaye_ekle_yonetici on public.hikayeler for insert to authenticated
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists hikaye_sil_yonetici on public.hikayeler;
create policy hikaye_sil_yonetici on public.hikayeler for delete to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- Afişler: herkese açık okunur, yalnızca yönetici yükler ve siler. En fazla 2 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('hikayeler', 'hikayeler', true, 2097152, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

drop policy if exists hikaye_dosya_ekle on storage.objects;
create policy hikaye_dosya_ekle on storage.objects for insert to authenticated
  with check (bucket_id = 'hikayeler' and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists hikaye_dosya_oku on storage.objects;
create policy hikaye_dosya_oku on storage.objects for select to authenticated
  using (bucket_id = 'hikayeler' and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists hikaye_dosya_sil on storage.objects;
create policy hikaye_dosya_sil on storage.objects for delete to authenticated
  using (bucket_id = 'hikayeler' and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

commit;
