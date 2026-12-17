-- Sorulara en fazla 3 konu etiketi. Etiketler KAI eşleştirmesinde ve akış aramasında da aranır.
-- 202612170002_kai_dort_soru_geri_bildirim.sql dosyasından sonra uygulanır.

begin;

create or replace function public.kai_etiket_metni(p_etiketler text[])
returns text
language sql
immutable
parallel safe
set search_path = pg_catalog
as $$ select coalesce(array_to_string(p_etiketler, ' '), '') $$;
revoke all on function public.kai_etiket_metni(text[]) from public, anon;
grant execute on function public.kai_etiket_metni(text[]) to authenticated;

alter table public.sorular add column if not exists etiketler text[] not null default '{}';
alter table public.sorular drop constraint if exists sorular_etiketler_sinir;
alter table public.sorular add constraint sorular_etiketler_sinir
  check (cardinality(etiketler) <= 3 and char_length(public.kai_etiket_metni(etiketler)) <= 92);

-- Arama sütununu etiketleri de kapsayacak şekilde yeniden kur.
alter table public.sorular drop column if exists govde;
alter table public.sorular add column govde text[]
  generated always as (public.kai_govde(baslik || ' ' || konu || ' ' || coalesce(aciklama, '') || ' ' || public.kai_etiket_metni(etiketler))) stored;
create index if not exists sorular_govde_idx on public.sorular using gin (govde);

create or replace function public.akis_sorulari(
  p_ders text default '',
  p_konu text default '',
  p_gun integer default 0,
  p_durum text default 'hepsi',
  p_arama text default '',
  p_sirala text default 'yeni',
  p_limit integer default 20
)
returns setof public.sorular
language sql
stable
security invoker
set search_path = pg_catalog, public
as $$
  -- translate: Türkçe I/İ harflerini doğru küçültmek için.
  with aranan as (
    select lower(translate(trim(coalesce(p_arama, '')), 'Iİ', 'ıi')) as q
  )
  select s.*
  from public.sorular s
  cross join aranan
  where (coalesce(p_ders, '') = '' or s.ders = p_ders)
    and (coalesce(p_konu, '') = '' or s.konu = p_konu)
    and (coalesce(p_gun, 0) <= 0 or s.olusturma_tarihi >= now() - make_interval(days => p_gun))
    and (p_durum <> 'cevapli' or exists (select 1 from public.anlatimlar a where a.soru_id = s.id))
    and (p_durum <> 'cevapsiz' or not exists (select 1 from public.anlatimlar a where a.soru_id = s.id))
    and (
      aranan.q = ''
      or strpos(lower(translate(concat_ws(' ', s.baslik, s.konu, s.ders, s.aciklama, public.kai_etiket_metni(s.etiketler)), 'Iİ', 'ıi')), aranan.q) > 0
      or exists (
        select 1 from public.profil_kartlari p
        where p.kullanici_id = s.kullanici_id
          and strpos(lower(translate(p.takma_ad, 'Iİ', 'ıi')), aranan.q) > 0
      )
      or exists (
        select 1 from public.anlatimlar a
        where a.soru_id = s.id
          and strpos(lower(translate(a.icerik, 'Iİ', 'ıi')), aranan.q) > 0
      )
    )
  order by
    case
      when p_sirala = 'oy' then (
        select count(*) from public.anlatimlar a join public.oylar o on o.anlatim_id = a.id
        where a.soru_id = s.id)
      when p_sirala = 'anlatim' then (
        select count(*) from public.anlatimlar a where a.soru_id = s.id)
    end desc nulls last,
    s.olusturma_tarihi desc,
    s.id
  limit least(greatest(coalesce(p_limit, 20), 1), 1000);
$$;

revoke all on function public.akis_sorulari(text, text, integer, text, text, text, integer) from public, anon;
grant execute on function public.akis_sorulari(text, text, integer, text, text, text, integer) to authenticated;

commit;
