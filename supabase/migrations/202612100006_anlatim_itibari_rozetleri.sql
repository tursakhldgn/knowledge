-- Community reputation for explanations, with confidence thresholds and
-- server-enforced answer restrictions. Apply after the existing migrations.

alter table public.oylar
  add column if not exists oy_turu text not null default 'faydali';

alter table public.oylar drop constraint if exists oylar_oy_turu_check;
alter table public.oylar add constraint oylar_oy_turu_check
  check (oy_turu in ('faydali', 'yetersiz', 'yanlis'));

-- A rating is unique per person and explanation even if a client races.
delete from public.oylar o
using (
  select ctid, row_number() over (
    partition by anlatim_id, kullanici_id order by ctid
  ) as sira
  from public.oylar
) tekrar
where o.ctid = tekrar.ctid and tekrar.sira > 1;
create unique index if not exists oylar_anlatim_kullanici_tek_oy_idx
  on public.oylar (anlatim_id, kullanici_id);
create index if not exists oylar_anlatim_tur_idx
  on public.oylar (anlatim_id, oy_turu);

create table if not exists public.anlatim_kisitlari (
  kullanici_id uuid primary key references auth.users(id) on delete cascade,
  seviye smallint not null check (seviye between 1 and 3),
  baslangic timestamptz not null default now(),
  bitis timestamptz not null,
  neden text not null,
  guncelleme_tarihi timestamptz not null default now(),
  check (bitis > baslangic)
);

create table if not exists public.anlatim_itirazlari (
  id uuid primary key default gen_random_uuid(),
  kullanici_id uuid not null references auth.users(id) on delete cascade,
  aciklama text not null check (char_length(trim(aciklama)) between 10 and 2000),
  durum text not null default 'bekliyor' check (durum in ('bekliyor', 'kabul', 'reddedildi')),
  inceleyen_id uuid references auth.users(id) on delete set null,
  inceleme_notu text check (inceleme_notu is null or char_length(inceleme_notu) <= 1000),
  olusturma_tarihi timestamptz not null default now(),
  incelenme_tarihi timestamptz
);
create unique index if not exists anlatim_itirazlari_bekleyen_tek_idx
  on public.anlatim_itirazlari (kullanici_id) where durum = 'bekliyor';

alter table public.anlatim_kisitlari enable row level security;
alter table public.anlatim_itirazlari enable row level security;
revoke all privileges on table public.anlatim_kisitlari, public.anlatim_itirazlari from anon, authenticated;
grant select on table public.anlatim_kisitlari to authenticated;
grant select, insert on table public.anlatim_itirazlari to authenticated;

drop policy if exists "anlatim_kisitini_kendi_gorur" on public.anlatim_kisitlari;
create policy "anlatim_kisitini_kendi_gorur" on public.anlatim_kisitlari
  for select to authenticated using (auth.uid() = kullanici_id);
drop policy if exists "anlatim_itirazini_kendi_gorur" on public.anlatim_itirazlari;
create policy "anlatim_itirazini_kendi_gorur" on public.anlatim_itirazlari
  for select to authenticated using (
    auth.uid() = kullanici_id or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );
drop policy if exists "aktif_kisitli_kullanici_itiraz_eder" on public.anlatim_itirazlari;
create policy "aktif_kisitli_kullanici_itiraz_eder" on public.anlatim_itirazlari
  for insert to authenticated with check (
    auth.uid() = kullanici_id
    and exists (select 1 from public.anlatim_kisitlari k
      where k.kullanici_id = auth.uid() and k.bitis > now())
  );

-- Atomic vote/change/remove endpoint; clients cannot forge the voter id or
-- bypass the no-self-rating rule by writing directly to oylar.
revoke insert, update, delete on public.oylar from authenticated;
grant select on public.oylar to authenticated;

create or replace function public.anlatim_oyu_ver(p_anlatim_id uuid, p_oy_turu text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  uid uuid := auth.uid();
  yazar uuid;
begin
  if uid is null then raise exception 'GIRIS_GEREKLI'; end if;
  if p_oy_turu is not null and p_oy_turu not in ('faydali', 'yetersiz', 'yanlis') then
    raise exception 'GECERSIZ_OY';
  end if;
  select kullanici_id into yazar from public.anlatimlar where id = p_anlatim_id;
  if yazar is null then raise exception 'ANLATIM_BULUNAMADI'; end if;
  if uid = yazar then raise exception 'KENDI_ANLATIMINA_OY_VEREMEZSIN'; end if;
  if p_oy_turu is null then
    delete from public.oylar where anlatim_id = p_anlatim_id and kullanici_id = uid;
  else
    insert into public.oylar (anlatim_id, kullanici_id, oy_turu)
      values (p_anlatim_id, uid, p_oy_turu)
    on conflict (anlatim_id, kullanici_id) do update set oy_turu = excluded.oy_turu;
  end if;
end;
$$;
revoke all on function public.anlatim_oyu_ver(uuid, text) from public, anon;
grant execute on function public.anlatim_oyu_ver(uuid, text) to authenticated;

-- A sustained pattern means at least three independently rated explanations,
-- five distinct raters per explanation, twenty ratings overall, and >= 80%
-- negative ratings. Restrictions are temporary and do not trigger on one pile-on.
create or replace function public.anlatim_kisitini_yenile(p_kullanici_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  kotu_anlatim_sayisi integer;
  toplam_oy integer;
  yeni_seviye smallint;
  sure interval;
begin
  select count(*)::int, coalesce(sum(x.oy_sayisi), 0)::int
    into kotu_anlatim_sayisi, toplam_oy
  from (
    select a.id, count(*)::int as oy_sayisi,
      count(*) filter (where o.oy_turu in ('yetersiz', 'yanlis'))::numeric / count(*) as negatif_oran
    from public.anlatimlar a join public.oylar o on o.anlatim_id = a.id
    where a.kullanici_id = p_kullanici_id
      and a.olusturma_tarihi > now() - interval '30 days'
    group by a.id
    having count(distinct o.kullanici_id) >= 5
       and count(*) filter (where o.oy_turu in ('yetersiz', 'yanlis'))::numeric / count(*) >= 0.80
  ) x;

  if kotu_anlatim_sayisi < 3 or toplam_oy < 20 then return; end if;
  yeni_seviye := case when kotu_anlatim_sayisi >= 8 then 3
                      when kotu_anlatim_sayisi >= 5 then 2 else 1 end;
  sure := case yeni_seviye when 1 then interval '24 hours'
                           when 2 then interval '7 days'
                           else interval '30 days' end;

  insert into public.anlatim_kisitlari (kullanici_id, seviye, baslangic, bitis, neden, guncelleme_tarihi)
    values (p_kullanici_id, yeni_seviye, now(), now() + sure,
      format('Son 30 günde %s anlatımda yeterli örneklemle düşük kalite oyu.', kotu_anlatim_sayisi), now())
  on conflict (kullanici_id) do update set
    seviye = excluded.seviye,
    baslangic = now(),
    bitis = now() + sure,
    neden = excluded.neden,
    guncelleme_tarihi = now()
  where public.anlatim_kisitlari.bitis <= now()
     or excluded.seviye > public.anlatim_kisitlari.seviye;
end;
$$;
revoke all on function public.anlatim_kisitini_yenile(uuid) from public, anon, authenticated;

create or replace function public.anlatim_oyundan_kisit_guncelle()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  hedef uuid;
begin
  if tg_op <> 'INSERT' then
    select kullanici_id into hedef from public.anlatimlar where id = old.anlatim_id;
    if hedef is not null then perform public.anlatim_kisitini_yenile(hedef); end if;
  end if;
  if tg_op <> 'DELETE' and (tg_op = 'INSERT' or new.anlatim_id is distinct from old.anlatim_id) then
    select kullanici_id into hedef from public.anlatimlar where id = new.anlatim_id;
    if hedef is not null then perform public.anlatim_kisitini_yenile(hedef); end if;
  end if;
  return coalesce(new, old);
end;
$$;
revoke all on function public.anlatim_oyundan_kisit_guncelle() from public, anon, authenticated;
drop trigger if exists anlatim_oyundan_kisit_guncelle on public.oylar;
create trigger anlatim_oyundan_kisit_guncelle
after insert or update or delete on public.oylar
for each row execute function public.anlatim_oyundan_kisit_guncelle();

create or replace function public.anlatim_ekleme_kisit_kontrol()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare k public.anlatim_kisitlari%rowtype;
begin
  select * into k from public.anlatim_kisitlari
    where kullanici_id = new.kullanici_id and bitis > now();
  if found then
    raise exception 'ANLATIM_KISITLI: %', k.bitis using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.anlatim_ekleme_kisit_kontrol() from public, anon, authenticated;
drop trigger if exists anlatim_ekleme_kisit_kontrol on public.anlatimlar;
create trigger anlatim_ekleme_kisit_kontrol
before insert on public.anlatimlar
for each row execute function public.anlatim_ekleme_kisit_kontrol();

create or replace function public.anlatim_kisit_durumu()
returns table (seviye smallint, bitis timestamptz, neden text, itiraz_bekliyor boolean)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select k.seviye, k.bitis, k.neden,
    exists (select 1 from public.anlatim_itirazlari i
      where i.kullanici_id = auth.uid() and i.durum = 'bekliyor')
  from public.anlatim_kisitlari k
  where k.kullanici_id = auth.uid() and k.bitis > now();
$$;
revoke all on function public.anlatim_kisit_durumu() from public, anon;
grant execute on function public.anlatim_kisit_durumu() to authenticated;

create or replace function public.anlatim_itirazini_incele(p_itiraz_id uuid, p_kabul boolean, p_not text default null)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare uid uuid := auth.uid(); hedef uuid;
begin
  if uid is null or (auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin' then
    raise exception 'YONETICI_GEREKLI' using errcode = '42501';
  end if;
  update public.anlatim_itirazlari
    set durum = case when p_kabul then 'kabul' else 'reddedildi' end,
        inceleyen_id = uid, inceleme_notu = left(p_not, 1000), incelenme_tarihi = now()
    where id = p_itiraz_id and durum = 'bekliyor'
    returning kullanici_id into hedef;
  if hedef is null then raise exception 'ITIRAZ_BULUNAMADI'; end if;
  if p_kabul then delete from public.anlatim_kisitlari where kullanici_id = hedef; end if;
end;
$$;
revoke all on function public.anlatim_itirazini_incele(uuid, boolean, text) from public, anon;
grant execute on function public.anlatim_itirazini_incele(uuid, boolean, text) to authenticated;

-- Wilson lower confidence bound (95%) over per-answer community ratings keeps
-- tiny or brigaded samples from earning high trust badges. Negative ratings
-- weigh as zero; "not useful" carries a small partial value.
create or replace view public.profil_anlatim_itibari as
with puanlar as (
  select a.kullanici_id,
    count(distinct a.id)::int as anlatim_sayisi,
    count(o.anlatim_id)::int as oy_sayisi,
    count(*) filter (where o.oy_turu = 'faydali')::int as faydali_sayisi,
    count(*) filter (where o.oy_turu = 'yetersiz')::int as yetersiz_sayisi,
    count(*) filter (where o.oy_turu = 'yanlis')::int as yanlis_sayisi,
    coalesce(sum(case o.oy_turu when 'faydali' then 1.0 when 'yetersiz' then 0.25 else 0 end), 0)::numeric as agirlikli
  from public.anlatimlar a left join public.oylar o on o.anlatim_id = a.id
  group by a.kullanici_id
), skor as (
 select *, case when oy_sayisi = 0 then 0 else greatest(0,
   ((agirlikli / oy_sayisi + 3.8416 / (2 * oy_sayisi))
    - 1.96 * sqrt((agirlikli / oy_sayisi * (1 - agirlikli / oy_sayisi) + 3.8416 / (4 * oy_sayisi)) / oy_sayisi))
   / (1 + 3.8416 / oy_sayisi)) end as guven_skoru
 from puanlar
), rozetler as (
 select *, case
   when anlatim_sayisi >= 150 and oy_sayisi >= 1500 and guven_skoru >= .90 then 'Bilge'
   when anlatim_sayisi >= 100 and oy_sayisi >= 800 and guven_skoru >= .86 then 'Üstat'
   when anlatim_sayisi >= 75 and oy_sayisi >= 600 and guven_skoru >= .82 then 'Rehber'
   when anlatim_sayisi >= 50 and oy_sayisi >= 400 and guven_skoru >= .78 then 'Uzman'
   when anlatim_sayisi >= 35 and oy_sayisi >= 250 and guven_skoru >= .74 then 'Usta Anlatıcı'
   when anlatim_sayisi >= 20 and oy_sayisi >= 120 and guven_skoru >= .70 then 'Güvenilir'
   when anlatim_sayisi >= 10 and oy_sayisi >= 50 and guven_skoru >= .65 then 'Öğretici'
   when anlatim_sayisi >= 5 and oy_sayisi >= 25 and guven_skoru >= .60 then 'Açıklayıcı'
   when anlatim_sayisi >= 3 and oy_sayisi >= 10 and guven_skoru >= .55 then 'Katkıcı'
   when anlatim_sayisi >= 1 and oy_sayisi >= 3 and guven_skoru >= .50 then 'Yardımsever'
   else null end as rozet
 from skor
)
select kullanici_id, anlatim_sayisi, oy_sayisi, faydali_sayisi, yetersiz_sayisi,
  yanlis_sayisi, round(guven_skoru * 100)::int as guven_yuzdesi, rozet,
  case when guven_skoru < .35 and oy_sayisi >= 5 then 'Dikkat'
       when guven_skoru < .50 and oy_sayisi >= 5 then 'Gelişiyor'
       when guven_skoru < .60 and oy_sayisi >= 5 then 'Temkinli'
       else null end as olumsuz_rozet
from rozetler;
grant select on public.profil_anlatim_itibari to authenticated;
