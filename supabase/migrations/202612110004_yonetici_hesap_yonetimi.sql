-- Admin-only account search and permanent removal for the local moderator panel.
-- The removal endpoint mirrors self-deletion cleanup and refuses admin targets.

create table if not exists public.yonetici_hesap_silme_kayitlari (
  id uuid primary key default gen_random_uuid(),
  hedef_kullanici_id uuid not null,
  yonetici_id uuid not null references auth.users(id) on delete restrict,
  neden text not null check (char_length(trim(neden)) between 10 and 500),
  olusturma_tarihi timestamptz not null default now()
);

alter table public.yonetici_hesap_silme_kayitlari enable row level security;
revoke all privileges on public.yonetici_hesap_silme_kayitlari from public, anon, authenticated;

create or replace function public.yonetici_hesaplari(p_sorgu text default null)
returns table (kullanici_id uuid, takma_ad text, kayit_tarihi timestamptz)
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
declare
  q text := nullif(trim(p_sorgu), '');
begin
  if auth.uid() is null or (auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin' then
    raise exception 'YONETICI_GEREKLI' using errcode = '42501';
  end if;
  if q is not null and char_length(q) > 100 then
    raise exception 'ARAMA_COK_UZUN';
  end if;
  if q is not null and char_length(q) < 2 and q !~* '^[0-9a-f-]{36}$' then
    raise exception 'ARAMA_COK_KISA';
  end if;

  return query
  select u.id, coalesce(p.takma_ad, 'isimsiz'), u.created_at
  from auth.users u
  left join public.profiller p on p.kullanici_id = u.id
  where u.raw_app_meta_data ->> 'role' is distinct from 'admin'
    and (q is null or u.id::text = q or strpos(lower(coalesce(p.takma_ad, '')), lower(q)) > 0)
  order by u.created_at desc
  limit 50;
end;
$$;

revoke all on function public.yonetici_hesaplari(text) from public, anon;
grant execute on function public.yonetici_hesaplari(text) to authenticated;

create or replace function public.yonetici_hesap_sil(p_kullanici_id uuid, p_neden text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  yonetici uuid := auth.uid();
  hedef_rol text;
  kolon text;
begin
  if yonetici is null or (auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin' then
    raise exception 'YONETICI_GEREKLI' using errcode = '42501';
  end if;
  if p_kullanici_id is null or p_kullanici_id = yonetici then
    raise exception 'KENDI_HESABINI_BU_PANELDEN_SILEMEZSIN';
  end if;
  if p_neden is null or char_length(trim(p_neden)) not between 10 and 500 then
    raise exception 'SILME_NEDENI_10_500_KARAKTER_OLMALI';
  end if;

  select u.raw_app_meta_data ->> 'role' into hedef_rol
  from auth.users u where u.id = p_kullanici_id for update;
  if not found then raise exception 'KULLANICI_BULUNAMADI'; end if;
  if hedef_rol = 'admin' then raise exception 'YONETICI_HESABI_SILINEMEZ'; end if;

  insert into public.yonetici_hesap_silme_kayitlari
    (hedef_kullanici_id, yonetici_id, neden)
  values (p_kullanici_id, yonetici, trim(p_neden));

  create temporary table if not exists _yonetici_silinecek_sorular (id uuid primary key) on commit drop;
  create temporary table if not exists _yonetici_silinecek_anlatimlar (id uuid primary key) on commit drop;
  truncate _yonetici_silinecek_sorular, _yonetici_silinecek_anlatimlar;

  insert into _yonetici_silinecek_sorular (id)
  select id from public.sorular where kullanici_id = p_kullanici_id;
  insert into _yonetici_silinecek_anlatimlar (id)
  select id from public.anlatimlar
  where kullanici_id = p_kullanici_id
     or soru_id in (select id from _yonetici_silinecek_sorular)
  on conflict do nothing;

  delete from public.oylar
  where kullanici_id = p_kullanici_id
     or anlatim_id in (select id from _yonetici_silinecek_anlatimlar);

  if to_regclass('public.sikayetler') is not null then
    delete from public.sikayetler
    where soru_id in (select id from _yonetici_silinecek_sorular)
       or anlatim_id in (select id from _yonetici_silinecek_anlatimlar);
    foreach kolon in array array['kullanici_id', 'sikayet_eden_id'] loop
      if exists (
        select 1 from information_schema.columns
        where table_schema = 'public' and table_name = 'sikayetler' and column_name = kolon
      ) then
        execute format('delete from public.sikayetler where %I = $1', kolon) using p_kullanici_id;
      end if;
    end loop;
  end if;

  delete from public.anlatimlar where id in (select id from _yonetici_silinecek_anlatimlar);
  delete from public.sorular where id in (select id from _yonetici_silinecek_sorular);
  delete from public.profiller where kullanici_id = p_kullanici_id;

  -- Remaining user-owned rows (DMs, reports, appeals, keys, notifications,
  -- saved items, etc.) are removed by their auth.users ON DELETE CASCADE FKs.
  delete from auth.users where id = p_kullanici_id;
end;
$$;

revoke all on function public.yonetici_hesap_sil(uuid, text) from public, anon;
grant execute on function public.yonetici_hesap_sil(uuid, text) to authenticated;
