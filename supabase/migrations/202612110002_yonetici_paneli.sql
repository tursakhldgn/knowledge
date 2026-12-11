-- Secure RPCs for the locally hosted Knowledge moderation dashboard.
-- All decisions are audited; the browser never receives service_role access.

create table if not exists public.moderasyon_kararlari (
  id uuid primary key default gen_random_uuid(),
  kaynak text not null check (kaynak in ('icerik', 'dm')),
  tur text not null check (tur in ('soru', 'anlatim', 'mesaj')),
  hedef_id uuid not null,
  karar text not null check (karar in ('kaldirildi', 'reddedildi')),
  yonetici_id uuid not null references auth.users(id) on delete restrict,
  inceleme_notu text check (inceleme_notu is null or char_length(inceleme_notu) <= 1000),
  olusturma_tarihi timestamptz not null default now()
);

create index if not exists moderasyon_kararlari_hedef_tarih_idx
  on public.moderasyon_kararlari (kaynak, tur, hedef_id, olusturma_tarihi desc);

alter table public.moderasyon_kararlari enable row level security;
revoke all privileges on public.moderasyon_kararlari from public, anon, authenticated;

create or replace function public.yonetici_oturumu_mu()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select auth.uid() is not null
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin';
$$;
revoke all on function public.yonetici_oturumu_mu() from public, anon, authenticated;

create or replace function public.yonetici_sikayetleri(p_durum text default 'acik')
returns table (
  kaynak text,
  tur text,
  hedef_id uuid,
  hedef_kullanici_id uuid,
  hedef_takma_ad text,
  baslik text,
  icerik text,
  sebepler text[],
  sikayet_sayisi integer,
  son_tarih timestamptz,
  durum text
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
begin
  if not public.yonetici_oturumu_mu() then
    raise exception 'YONETICI_GEREKLI' using errcode = '42501';
  end if;
  if p_durum not in ('acik', 'sonuclandi', 'kaldirildi', 'reddedildi') then
    raise exception 'GECERSIZ_DURUM';
  end if;

  return query
  with ham_sikayetler as (
    -- The legacy content-report table predates migrations, so JSON extraction
    -- tolerates either supported reporter/timestamp column spelling.
    select
      'icerik'::text as kaynak,
      case when nullif(to_jsonb(s) ->> 'anlatim_id', '') is not null then 'anlatim' else 'soru' end::text as tur,
      case
        when nullif(to_jsonb(s) ->> 'anlatim_id', '') ~* '^[0-9a-f-]{36}$'
          then (to_jsonb(s) ->> 'anlatim_id')::uuid
        when nullif(to_jsonb(s) ->> 'soru_id', '') ~* '^[0-9a-f-]{36}$'
          then (to_jsonb(s) ->> 'soru_id')::uuid
        else null::uuid
      end as hedef_id,
      coalesce(nullif(to_jsonb(s) ->> 'sebep', ''), nullif(to_jsonb(s) ->> 'neden', ''), 'Belirtilmemiş')::text as sebep,
      coalesce(
        nullif(to_jsonb(s) ->> 'olusturma_tarihi', ''),
        nullif(to_jsonb(s) ->> 'created_at', '')
      )::timestamptz as olusturma_tarihi,
      null::text as mesaj_icerigi
    from public.sikayetler s

    union all

    select
      'dm'::text,
      'mesaj'::text,
      d.mesaj_id,
      concat_ws(': ', d.neden, nullif(trim(d.aciklama), '')),
      d.olusturma_tarihi,
      d.mesaj_icerigi
    from public.dm_sikayetleri d
  ),
  gruplar as (
    select h.kaynak, h.tur, h.hedef_id,
      coalesce(array_agg(distinct h.sebep) filter (where h.sebep is not null), array[]::text[]) as sebepler,
      count(*)::integer as sikayet_sayisi,
      max(coalesce(h.olusturma_tarihi, '-infinity'::timestamptz)) as son_tarih,
      max(h.mesaj_icerigi) as mesaj_icerigi
    from ham_sikayetler h
    where h.hedef_id is not null
    group by h.kaynak, h.tur, h.hedef_id
  ),
  son_kararlar as (
    select distinct on (k.kaynak, k.tur, k.hedef_id)
      k.kaynak, k.tur, k.hedef_id, k.karar, k.olusturma_tarihi
    from public.moderasyon_kararlari k
    order by k.kaynak, k.tur, k.hedef_id, k.olusturma_tarihi desc, k.id desc
  ),
  satirlar as (
    select g.kaynak, g.tur, g.hedef_id,
      coalesce(a.kullanici_id, q.kullanici_id, m.gonderen_id) as yazar_id,
      coalesce(py.takma_ad, 'isimsiz') as yazar_adi,
      case when g.tur = 'soru' then q.baslik else aq.baslik end as baslik,
      case
        when g.tur = 'soru' then q.aciklama
        when g.tur = 'anlatim' then a.icerik
        when g.kaynak = 'dm' and g.mesaj_icerigi is not null then g.mesaj_icerigi
        when coalesce(m.icerik like 'e2ee:v1:%', false) then '[Şifreli mesaj — şikâyet kaydında içerik yok]'
        else m.icerik
      end as icerik,
      g.sebepler, g.sikayet_sayisi, g.son_tarih,
      coalesce(k.karar, 'acik') as durum,
      k.olusturma_tarihi as karar_tarihi
    from gruplar g
    left join public.sorular q on g.tur = 'soru' and q.id = g.hedef_id
    left join public.anlatimlar a on g.tur = 'anlatim' and a.id = g.hedef_id
    left join public.sorular aq on aq.id = a.soru_id
    left join public.mesajlar m on g.tur = 'mesaj' and m.id = g.hedef_id
    left join public.profiller py on py.kullanici_id = coalesce(a.kullanici_id, q.kullanici_id, m.gonderen_id)
    left join son_kararlar k on k.kaynak = g.kaynak and k.tur = g.tur and k.hedef_id = g.hedef_id
  ),
  sonuc as (
    -- Open report groups: reports submitted after the last decision reopen the item.
    select s.kaynak, s.tur, s.hedef_id, s.yazar_id, s.yazar_adi, s.baslik,
      s.icerik, s.sebepler, s.sikayet_sayisi, s.son_tarih, 'acik'::text as durum
    from satirlar s
    where p_durum = 'acik'
      and (s.karar_tarihi is null or s.son_tarih > s.karar_tarihi)

    union all

    -- Keep the latest resolved decision visible even if removal cascaded the
    -- original complaint rows (or a DM report disappeared with its message).
    select k.kaynak, k.tur, k.hedef_id,
      coalesce(a.kullanici_id, q.kullanici_id, m.gonderen_id) as yazar_id,
      coalesce(py.takma_ad, 'isimsiz') as yazar_adi,
      case when k.tur = 'soru' then q.baslik else aq.baslik end as baslik,
      case
        when k.tur = 'soru' then q.aciklama
        when k.tur = 'anlatim' then a.icerik
        when k.kaynak = 'dm' and g.mesaj_icerigi is not null then g.mesaj_icerigi
        when coalesce(m.icerik like 'e2ee:v1:%', false) then '[Şifreli mesaj — şikâyet kaydında içerik yok]'
        else m.icerik
      end as icerik,
      coalesce(g.sebepler, array[]::text[]) as sebepler,
      coalesce(g.sikayet_sayisi, 0)::integer,
      coalesce(g.son_tarih, k.olusturma_tarihi),
      k.karar as durum
    from son_kararlar k
    left join gruplar g on g.kaynak = k.kaynak and g.tur = k.tur and g.hedef_id = k.hedef_id
    left join public.sorular q on k.tur = 'soru' and q.id = k.hedef_id
    left join public.anlatimlar a on k.tur = 'anlatim' and a.id = k.hedef_id
    left join public.sorular aq on aq.id = a.soru_id
    left join public.mesajlar m on k.tur = 'mesaj' and m.id = k.hedef_id
    left join public.profiller py on py.kullanici_id = coalesce(a.kullanici_id, q.kullanici_id, m.gonderen_id)
    where p_durum in ('sonuclandi', 'kaldirildi', 'reddedildi')
      and (g.hedef_id is null or g.son_tarih <= k.olusturma_tarihi)
  )
  select s.kaynak, s.tur, s.hedef_id, s.yazar_id, s.yazar_adi, s.baslik,
    s.icerik, s.sebepler, s.sikayet_sayisi, s.son_tarih, s.durum
  from sonuc s
  where p_durum = 'acik' or p_durum in ('sonuclandi', 'kaldirildi', 'reddedildi')
    and (p_durum = 'sonuclandi' or s.durum = p_durum)
  order by s.son_tarih desc;
end;
$$;

revoke all on function public.yonetici_sikayetleri(text) from public, anon;
grant execute on function public.yonetici_sikayetleri(text) to authenticated;

create or replace function public.yonetici_itirazlari(p_durum text default 'bekliyor')
returns table (
  id uuid,
  kullanici_id uuid,
  takma_ad text,
  aciklama text,
  durum text,
  olusturma_tarihi timestamptz,
  kisit_seviyesi smallint,
  kisit_nedeni text,
  kisit_bitis timestamptz,
  guven_yuzdesi integer,
  oy_sayisi integer
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
begin
  if not public.yonetici_oturumu_mu() then
    raise exception 'YONETICI_GEREKLI' using errcode = '42501';
  end if;
  if p_durum not in ('bekliyor', 'sonuclandi', 'reddedildi') then
    raise exception 'GECERSIZ_DURUM';
  end if;

  return query
  select i.id, i.kullanici_id, coalesce(p.takma_ad, 'isimsiz'), i.aciklama,
    i.durum, i.olusturma_tarihi, k.seviye, k.neden, k.bitis,
    r.guven_yuzdesi, r.oy_sayisi
  from public.anlatim_itirazlari i
  left join public.profiller p on p.kullanici_id = i.kullanici_id
  left join public.anlatim_kisitlari k on k.kullanici_id = i.kullanici_id
  left join public.profil_anlatim_itibari r on r.kullanici_id = i.kullanici_id
  where case p_durum
    when 'bekliyor' then i.durum = 'bekliyor'
    when 'reddedildi' then i.durum = 'reddedildi'
    else i.durum in ('kabul', 'reddedildi')
  end
  order by i.olusturma_tarihi desc;
end;
$$;

revoke all on function public.yonetici_itirazlari(text) from public, anon;
grant execute on function public.yonetici_itirazlari(text) to authenticated;

create or replace function public.yonetici_sikayet_karar(
  p_kaynak text,
  p_tur text,
  p_hedef_id uuid,
  p_karar text,
  p_not text default null
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  uid uuid := auth.uid();
  rapor_var boolean := false;
begin
  if uid is null or not public.yonetici_oturumu_mu() then
    raise exception 'YONETICI_GEREKLI' using errcode = '42501';
  end if;
  if p_kaynak not in ('icerik', 'dm')
     or p_tur not in ('soru', 'anlatim', 'mesaj')
     or (p_kaynak = 'dm' and p_tur <> 'mesaj')
     or (p_kaynak = 'icerik' and p_tur = 'mesaj') then
    raise exception 'GECERSIZ_HEDEF';
  end if;
  if p_karar not in ('kaldir', 'reddet') then
    raise exception 'GECERSIZ_KARAR';
  end if;

  if p_kaynak = 'dm' then
    select exists (select 1 from public.dm_sikayetleri d where d.mesaj_id = p_hedef_id)
      into rapor_var;
  else
    select exists (
      select 1 from public.sikayetler s
      where case when p_tur = 'soru' then to_jsonb(s) ->> 'soru_id' else to_jsonb(s) ->> 'anlatim_id' end = p_hedef_id::text
    ) into rapor_var;
  end if;
  if not rapor_var then raise exception 'SIKAYET_BULUNAMADI'; end if;

  insert into public.moderasyon_kararlari
    (kaynak, tur, hedef_id, karar, yonetici_id, inceleme_notu)
  values
    (p_kaynak, p_tur, p_hedef_id,
      case when p_karar = 'kaldir' then 'kaldirildi' else 'reddedildi' end,
      uid, left(nullif(trim(p_not), ''), 1000));

  if p_karar = 'reddet' then return; end if;

  if p_kaynak = 'dm' then
    delete from public.mesajlar where id = p_hedef_id;
    return;
  end if;

  if p_tur = 'soru' then
    delete from public.oylar
    where anlatim_id in (select a.id from public.anlatimlar a where a.soru_id = p_hedef_id);
    delete from public.sikayetler s
    where (to_jsonb(s) ->> 'soru_id') = p_hedef_id::text
       or (to_jsonb(s) ->> 'anlatim_id') in (select a.id::text from public.anlatimlar a where a.soru_id = p_hedef_id);
    delete from public.anlatimlar where soru_id = p_hedef_id;
    delete from public.sorular where id = p_hedef_id;
  else
    delete from public.oylar where anlatim_id = p_hedef_id;
    delete from public.sikayetler s where (to_jsonb(s) ->> 'anlatim_id') = p_hedef_id::text;
    delete from public.anlatimlar where id = p_hedef_id;
  end if;
end;
$$;

revoke all on function public.yonetici_sikayet_karar(text, text, uuid, text, text) from public, anon;
grant execute on function public.yonetici_sikayet_karar(text, text, uuid, text, text) to authenticated;

