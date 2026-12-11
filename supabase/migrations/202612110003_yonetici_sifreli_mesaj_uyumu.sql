-- Update the moderation RPC for encrypted DM storage; show the reporter-provided snapshot.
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

