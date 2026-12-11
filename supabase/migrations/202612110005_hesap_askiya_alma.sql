-- Timed, audited account suspension. Suspended users can still authenticate
-- so the app can show the reason and expiry, while RLS blocks their data access.

create table if not exists public.hesap_askiya_almalar (
  kullanici_id uuid primary key references auth.users(id) on delete cascade,
  neden text not null check (char_length(trim(neden)) between 10 and 500),
  baslangic timestamptz not null default now(),
  bitis timestamptz not null,
  yonetici_id uuid not null references auth.users(id) on delete restrict,
  kaldirildi timestamptz,
  kaldiran_yonetici_id uuid references auth.users(id) on delete restrict,
  kaldirma_nedeni text,
  check (bitis > baslangic),
  check (kaldirma_nedeni is null or char_length(kaldirma_nedeni) <= 500)
);

create table if not exists public.hesap_askiya_alma_kayitlari (
  id uuid primary key default gen_random_uuid(),
  kullanici_id uuid not null,
  yonetici_id uuid not null references auth.users(id) on delete restrict,
  islem text not null check (islem in ('askiya_alindi', 'aski_kaldirildi')),
  neden text not null check (char_length(trim(neden)) between 10 and 500),
  bitis timestamptz,
  olusturma_tarihi timestamptz not null default now()
);

create table if not exists public.hesap_aski_itirazlari (
  id uuid primary key default gen_random_uuid(),
  kullanici_id uuid not null references auth.users(id) on delete cascade,
  aciklama text not null check (char_length(trim(aciklama)) between 20 and 2000),
  durum text not null default 'bekliyor' check (durum in ('bekliyor', 'kabul', 'reddedildi')),
  yonetici_id uuid references auth.users(id) on delete restrict,
  yonetici_notu text check (yonetici_notu is null or char_length(yonetici_notu) <= 500),
  olusturma_tarihi timestamptz not null default now(),
  inceleme_tarihi timestamptz
);
create unique index if not exists hesap_aski_itirazlari_bekleyen_uq
  on public.hesap_aski_itirazlari (kullanici_id) where durum = 'bekliyor';
create index if not exists hesap_aski_itirazlari_durum_tarih_idx
  on public.hesap_aski_itirazlari (durum, olusturma_tarihi desc);

alter table public.hesap_askiya_almalar enable row level security;
alter table public.hesap_askiya_alma_kayitlari enable row level security;
alter table public.hesap_aski_itirazlari enable row level security;
revoke all privileges on public.hesap_askiya_almalar from public, anon, authenticated;
revoke all privileges on public.hesap_askiya_alma_kayitlari from public, anon, authenticated;
revoke all privileges on public.hesap_aski_itirazlari from public, anon, authenticated;

create or replace function public.hesap_askida_mi()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select auth.uid() is not null and exists (
    select 1 from public.hesap_askiya_almalar a
    where a.kullanici_id = auth.uid()
      and a.kaldirildi is null
      and a.bitis > now()
  );
$$;
revoke all on function public.hesap_askida_mi() from public, anon;
grant execute on function public.hesap_askida_mi() to authenticated;

create or replace function public.hesap_askiya_alma_durumu()
returns table (askida boolean, neden text, bitis timestamptz, itiraz_durumu text)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select a.kaldirildi is null and a.bitis > now(),
    case when a.kaldirildi is null and a.bitis > now() then a.neden else null end,
    case when a.kaldirildi is null and a.bitis > now() then a.bitis else null end,
    i.durum
  from (select auth.uid() as uid) u
  left join public.hesap_askiya_almalar a on a.kullanici_id = u.uid
  left join lateral (
    select it.durum from public.hesap_aski_itirazlari it
    where it.kullanici_id = u.uid order by it.olusturma_tarihi desc limit 1
  ) i on true;
$$;
revoke all on function public.hesap_askiya_alma_durumu() from public, anon;
grant execute on function public.hesap_askiya_alma_durumu() to authenticated;

-- Add a restrictive policy to every RLS protected public table. Existing
-- permissive policies keep their behavior for other users and service role.
do $$
declare r record;
begin
  for r in
    select n.nspname as schema_name, c.relname as table_name
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p') and c.relrowsecurity
  loop
    if not exists (
      select 1 from pg_policies p
      where p.schemaname = r.schema_name and p.tablename = r.table_name
        and p.policyname = 'aktif_olmayan_hesaplara_erisim'
    ) then
      execute format(
        'create policy aktif_olmayan_hesaplara_erisim on %I.%I as restrictive for all to authenticated using (not public.hesap_askida_mi()) with check (not public.hesap_askida_mi())',
        r.schema_name, r.table_name
      );
    end if;
  end loop;
end;
$$;

drop function if exists public.yonetici_hesaplari(text);
create function public.yonetici_hesaplari(p_sorgu text default null)
returns table (
  kullanici_id uuid,
  takma_ad text,
  kayit_tarihi timestamptz,
  askida_nedeni text,
  askida_bitis timestamptz
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
declare q text := nullif(trim(p_sorgu), '');
begin
  if auth.uid() is null or (auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin' then
    raise exception 'YONETICI_GEREKLI' using errcode = '42501';
  end if;
  if q is not null and char_length(q) > 100 then raise exception 'ARAMA_COK_UZUN'; end if;
  if q is not null and char_length(q) < 2 and q !~* '^[0-9a-f-]{36}$' then raise exception 'ARAMA_COK_KISA'; end if;

  return query
  select u.id, coalesce(p.takma_ad, 'isimsiz'), u.created_at,
    case when a.kaldirildi is null and a.bitis > now() then a.neden else null end,
    case when a.kaldirildi is null and a.bitis > now() then a.bitis else null end
  from auth.users u
  left join public.profiller p on p.kullanici_id = u.id
  left join public.hesap_askiya_almalar a on a.kullanici_id = u.id
  where u.raw_app_meta_data ->> 'role' is distinct from 'admin'
    and (q is null or u.id::text = q or strpos(lower(coalesce(p.takma_ad, '')), lower(q)) > 0)
  order by u.created_at desc
  limit 50;
end;
$$;
revoke all on function public.yonetici_hesaplari(text) from public, anon;
grant execute on function public.yonetici_hesaplari(text) to authenticated;

create or replace function public.yonetici_hesap_askiya_al(
  p_kullanici_id uuid, p_saat integer, p_neden text
)
returns timestamptz
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare uid uuid := auth.uid(); hedef_rol text; bitis_zamani timestamptz;
begin
  if uid is null or (auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin' then
    raise exception 'YONETICI_GEREKLI' using errcode = '42501';
  end if;
  if p_kullanici_id is null or p_kullanici_id = uid then raise exception 'KENDI_HESABINI_ASKIYA_ALAMAZSIN'; end if;
  if p_saat is null or p_saat not between 1 and 8760 then raise exception 'SURE_1_8760_SAAT_OLMALI'; end if;
  if p_neden is null or char_length(trim(p_neden)) not between 10 and 500 then raise exception 'ASKI_NEDENI_10_500_KARAKTER_OLMALI'; end if;
  select u.raw_app_meta_data ->> 'role' into hedef_rol from auth.users u where u.id = p_kullanici_id for update;
  if not found then raise exception 'KULLANICI_BULUNAMADI'; end if;
  if hedef_rol = 'admin' then raise exception 'YONETICI_HESABI_ASKIYA_ALINAMAZ'; end if;

  bitis_zamani := now() + make_interval(hours => p_saat);
  insert into public.hesap_askiya_almalar (kullanici_id, neden, baslangic, bitis, yonetici_id, kaldirildi, kaldiran_yonetici_id, kaldirma_nedeni)
  values (p_kullanici_id, trim(p_neden), now(), bitis_zamani, uid, null, null, null)
  on conflict (kullanici_id) do update set
    neden = excluded.neden, baslangic = excluded.baslangic, bitis = excluded.bitis,
    yonetici_id = excluded.yonetici_id, kaldirildi = null, kaldiran_yonetici_id = null, kaldirma_nedeni = null;
  insert into public.hesap_askiya_alma_kayitlari (kullanici_id, yonetici_id, islem, neden, bitis)
  values (p_kullanici_id, uid, 'askiya_alindi', trim(p_neden), bitis_zamani);
  return bitis_zamani;
end;
$$;
revoke all on function public.yonetici_hesap_askiya_al(uuid, integer, text) from public, anon;
grant execute on function public.yonetici_hesap_askiya_al(uuid, integer, text) to authenticated;

create or replace function public.yonetici_hesap_askisini_kaldir(p_kullanici_id uuid, p_neden text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare uid uuid := auth.uid(); hedef_rol text; onceki_neden text; onceki_bitis timestamptz;
begin
  if uid is null or (auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin' then
    raise exception 'YONETICI_GEREKLI' using errcode = '42501';
  end if;
  if p_kullanici_id is null or p_kullanici_id = uid then raise exception 'GECERSIZ_HESAP'; end if;
  if p_neden is null or char_length(trim(p_neden)) not between 10 and 500 then raise exception 'KALDIRMA_NEDENI_10_500_KARAKTER_OLMALI'; end if;
  select u.raw_app_meta_data ->> 'role' into hedef_rol from auth.users u where u.id = p_kullanici_id for update;
  if not found then raise exception 'KULLANICI_BULUNAMADI'; end if;
  if hedef_rol = 'admin' then raise exception 'YONETICI_HESABI_DEGISTIRILEMEZ'; end if;
  update public.hesap_askiya_almalar a
    set kaldirildi = now(), kaldiran_yonetici_id = uid, kaldirma_nedeni = trim(p_neden)
    where a.kullanici_id = p_kullanici_id and a.kaldirildi is null and a.bitis > now()
    returning a.neden, a.bitis into onceki_neden, onceki_bitis;
  if not found then raise exception 'AKTIF_ASKI_BULUNAMADI'; end if;
  insert into public.hesap_askiya_alma_kayitlari (kullanici_id, yonetici_id, islem, neden, bitis)
  values (p_kullanici_id, uid, 'aski_kaldirildi', trim(p_neden), onceki_bitis);
end;
$$;
revoke all on function public.yonetici_hesap_askisini_kaldir(uuid, text) from public, anon;
grant execute on function public.yonetici_hesap_askisini_kaldir(uuid, text) to authenticated;

create or replace function public.hesap_aski_itiraz_gonder(p_aciklama text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'GIRIS_GEREKLI' using errcode = '42501'; end if;
  if p_aciklama is null or char_length(trim(p_aciklama)) not between 20 and 2000 then
    raise exception 'ITIRAZ_20_2000_KARAKTER_OLMALI';
  end if;
  if not exists (select 1 from public.hesap_askiya_almalar a where a.kullanici_id = uid and a.kaldirildi is null and a.bitis > now()) then
    raise exception 'AKTIF_ASKI_BULUNAMADI';
  end if;
  insert into public.hesap_aski_itirazlari (kullanici_id, aciklama)
  values (uid, trim(p_aciklama));
exception when unique_violation then
  raise exception 'BEKLEYEN_ITIRAZIN_ZATEN_VAR';
end;
$$;
revoke all on function public.hesap_aski_itiraz_gonder(text) from public, anon;
grant execute on function public.hesap_aski_itiraz_gonder(text) to authenticated;

create or replace function public.yonetici_hesap_aski_itirazlari()
returns table (
  id uuid, kullanici_id uuid, takma_ad text, aciklama text,
  olusturma_tarihi timestamptz, askida_nedeni text, askida_bitis timestamptz
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
begin
  if auth.uid() is null or (auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin' then
    raise exception 'YONETICI_GEREKLI' using errcode = '42501';
  end if;
  return query
  select i.id, i.kullanici_id, coalesce(p.takma_ad, 'isimsiz'), i.aciklama,
    i.olusturma_tarihi, a.neden, a.bitis
  from public.hesap_aski_itirazlari i
  left join public.profiller p on p.kullanici_id = i.kullanici_id
  left join public.hesap_askiya_almalar a on a.kullanici_id = i.kullanici_id
  where i.durum = 'bekliyor'
  order by i.olusturma_tarihi asc;
end;
$$;
revoke all on function public.yonetici_hesap_aski_itirazlari() from public, anon;
grant execute on function public.yonetici_hesap_aski_itirazlari() to authenticated;

create or replace function public.yonetici_hesap_aski_itirazini_incele(
  p_itiraz_id uuid, p_kabul boolean, p_not text
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare uid uuid := auth.uid(); itiraz public.hesap_aski_itirazlari%rowtype; askin_nedeni text; askin_bitis timestamptz;
begin
  if uid is null or (auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin' then
    raise exception 'YONETICI_GEREKLI' using errcode = '42501';
  end if;
  if p_itiraz_id is null or p_kabul is null then raise exception 'GECERSIZ_ITIRAZ_KARARI'; end if;
  if p_not is null or char_length(trim(p_not)) not between 10 and 500 then raise exception 'INCELEME_NOTU_10_500_KARAKTER_OLMALI'; end if;
  select * into itiraz from public.hesap_aski_itirazlari where id = p_itiraz_id for update;
  if not found or itiraz.durum <> 'bekliyor' then raise exception 'BEKLEYEN_ITIRAZ_BULUNAMADI'; end if;
  update public.hesap_aski_itirazlari
    set durum = case when p_kabul then 'kabul' else 'reddedildi' end,
        yonetici_id = uid, yonetici_notu = trim(p_not), inceleme_tarihi = now()
    where id = p_itiraz_id;
  if p_kabul then
    update public.hesap_askiya_almalar
      set kaldirildi = now(), kaldiran_yonetici_id = uid, kaldirma_nedeni = 'Kullanıcı itirazı kabul edildi: ' || left(trim(p_not), 450)
      where kullanici_id = itiraz.kullanici_id and kaldirildi is null and bitis > now()
      returning neden, bitis into askin_nedeni, askin_bitis;
    if askin_nedeni is not null then
      insert into public.hesap_askiya_alma_kayitlari (kullanici_id, yonetici_id, islem, neden, bitis)
      values (itiraz.kullanici_id, uid, 'aski_kaldirildi', 'Kullanıcı itirazı kabul edildi: ' || left(trim(p_not), 450), askin_bitis);
    end if;
  end if;
end;
$$;
revoke all on function public.yonetici_hesap_aski_itirazini_incele(uuid, boolean, text) from public, anon;
grant execute on function public.yonetici_hesap_aski_itirazini_incele(uuid, boolean, text) to authenticated;
