create table if not exists public.profil_takipleri (
  takip_eden_id uuid not null references auth.users(id) on delete cascade,
  takip_edilen_id uuid not null references auth.users(id) on delete cascade,
  olusturma_zamani timestamptz not null default now(),
  primary key (takip_eden_id, takip_edilen_id),
  constraint profil_takip_kendini_takip_edemez check (takip_eden_id <> takip_edilen_id)
);

alter table public.profil_takipleri enable row level security;
revoke all on table public.profil_takipleri from public, anon, authenticated;
grant select, insert, delete on table public.profil_takipleri to authenticated;

drop policy if exists profil_takiplerini_gor on public.profil_takipleri;
create policy profil_takiplerini_gor on public.profil_takipleri
for select to authenticated using (true);

drop policy if exists kendi_takibini_ekle on public.profil_takipleri;
create policy kendi_takibini_ekle on public.profil_takipleri
for insert to authenticated with check (auth.uid() = takip_eden_id and takip_eden_id <> takip_edilen_id);

drop policy if exists kendi_takibini_kaldir on public.profil_takipleri;
create policy kendi_takibini_kaldir on public.profil_takipleri
for delete to authenticated using (auth.uid() = takip_eden_id);

create or replace view public.profil_kartlari as
select kullanici_id, takma_ad, avatar_url, biyografi, ad
from public.profiller;

alter view public.profil_kartlari owner to postgres;
revoke all on table public.profil_kartlari from public, anon, authenticated;
grant select on public.profil_kartlari to authenticated;
