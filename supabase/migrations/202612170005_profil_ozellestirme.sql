-- Destekçi görsel özelleştirmeleri: profil çerçevesi ve soru başına arka plan.
begin;

insert into public.plan_yetkileri (paket, ozellik)
values ('destekci', 'profil_cercevesi'), ('destekci', 'soru_sablonlari')
on conflict do nothing;

alter table public.profil_susleri
  add column if not exists cerceve_yolu text;

alter table public.profil_susleri
  drop constraint if exists profil_susleri_cerceve_yolu_check;
alter table public.profil_susleri
  add constraint profil_susleri_cerceve_yolu_check
  check (cerceve_yolu is null or split_part(cerceve_yolu, '/', 1) = kullanici_id::text);

drop policy if exists profil_susu_ekle on public.profil_susleri;
create policy profil_susu_ekle on public.profil_susleri for insert to authenticated
  with check (
    kullanici_id = auth.uid()
    and (cerceve_yolu is null or split_part(cerceve_yolu, '/', 1) = auth.uid()::text)
    and (
      'profil_rengi' = any (public.yetkilerim())
      or 'profil_cercevesi' = any (public.yetkilerim())
    )
  );

drop policy if exists profil_susu_degistir on public.profil_susleri;
create policy profil_susu_degistir on public.profil_susleri for update to authenticated
  using (kullanici_id = auth.uid())
  with check (
    kullanici_id = auth.uid()
    and (cerceve_yolu is null or split_part(cerceve_yolu, '/', 1) = auth.uid()::text)
    and (
      'profil_rengi' = any (public.yetkilerim())
      or 'profil_cercevesi' = any (public.yetkilerim())
    )
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profil-cerceveleri', 'profil-cerceveleri', true, 1048576, array['image/png', 'image/webp'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists profil_cercevesi_oku_kendi on storage.objects;
create policy profil_cercevesi_oku_kendi on storage.objects for select to authenticated
  using (
    bucket_id = 'profil-cerceveleri'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists profil_cercevesi_yukle_destekci on storage.objects;
create policy profil_cercevesi_yukle_destekci on storage.objects for insert to authenticated
  with check (
    bucket_id = 'profil-cerceveleri'
    and (storage.foldername(name))[1] = auth.uid()::text
    and 'profil_cercevesi' = any (public.yetkilerim())
  );

drop policy if exists profil_cercevesi_degistir_destekci on storage.objects;
create policy profil_cercevesi_degistir_destekci on storage.objects for update to authenticated
  using (
    bucket_id = 'profil-cerceveleri'
    and (storage.foldername(name))[1] = auth.uid()::text
    and 'profil_cercevesi' = any (public.yetkilerim())
  )
  with check (
    bucket_id = 'profil-cerceveleri'
    and (storage.foldername(name))[1] = auth.uid()::text
    and 'profil_cercevesi' = any (public.yetkilerim())
  );

drop policy if exists profil_cercevesi_sil_destekci on storage.objects;
drop policy if exists profil_cercevesi_sil_kendi on storage.objects;
create policy profil_cercevesi_sil_kendi on storage.objects for delete to authenticated
  using (
    bucket_id = 'profil-cerceveleri'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

alter table public.sorular add column if not exists soru_sablonu text;
alter table public.sorular drop constraint if exists sorular_soru_sablonu_check;
alter table public.sorular add constraint sorular_soru_sablonu_check
  check (soru_sablonu is null or soru_sablonu in (
    'gece-mavisi', 'orman', 'beton', 'pembe-botanik', 'kozmik', 'tropik'
  ));

create or replace function public.soru_sablonu_destekci_kontrol()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if new.soru_sablonu is not null
    and auth.uid() is not null
    and not ('soru_sablonlari' = any (public.yetkilerim())) then
    raise exception 'DESTEKCI_GEREKLI' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists soru_sablonu_destekci_kontrol on public.sorular;
create trigger soru_sablonu_destekci_kontrol
  before insert or update of soru_sablonu on public.sorular
  for each row execute function public.soru_sablonu_destekci_kontrol();

create or replace view public.profil_kartlari as
select
  p.kullanici_id,
  p.takma_ad,
  p.avatar_url,
  p.biyografi,
  p.ad,
  case
    when exists (
      select 1
      from public.abonelikler a
      join public.plan_yetkileri y on y.paket = a.paket and y.ozellik = 'profil_cercevesi'
      where a.kullanici_id = p.kullanici_id and a.bitis > now()
    ) then s.cerceve_yolu
    else null
  end as avatar_cerceve_yolu
from public.profiller p
left join public.profil_susleri s on s.kullanici_id = p.kullanici_id;

alter view public.profil_kartlari owner to postgres;
revoke all on table public.profil_kartlari from public, anon, authenticated;
grant select on table public.profil_kartlari to authenticated;

commit;
