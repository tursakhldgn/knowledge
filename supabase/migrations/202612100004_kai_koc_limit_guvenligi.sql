-- KAI Koç: kullanım sınırını kullanıcıların atlatamayacağı hâle getir.
-- Önceki sürümde kullanıcılar kendi kullanım kayıtlarını doğrudan silebiliyordu;
-- tarayıcı konsolundan kayıtlarını silen biri sınırsız yapay zekâ isteği atabilirdi.
-- Artık sayım ve kayıt tek bir sunucu fonksiyonunda, aynı anda gelen isteklere
-- karşı kilitlenerek yapılır; kullanıcı kayıt ekleyemez ya da silemez.

begin;

drop policy if exists "kai_koc_kendi_kullanimini_ekler" on public.kai_koc_kullanimlari;
drop policy if exists "kai_koc_kendi_kullanimini_siler" on public.kai_koc_kullanimlari;
revoke insert, delete on table public.kai_koc_kullanimlari from authenticated;

create or replace function public.kai_koc_hak_kullan(saatlik_limit int, gunluk_limit int)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  uid uuid := auth.uid();
  saatlik int;
  gunluk int;
  yeni_id uuid;
begin
  if uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  -- Limits can be lowered by the server but never raised above these caps.
  saatlik_limit := least(greatest(saatlik_limit, 0), 10);
  gunluk_limit := least(greatest(gunluk_limit, 0), 30);

  -- One user's requests are counted one at a time, so parallel requests
  -- can't all slip past the check together.
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));

  select count(*) filter (where olusturuldu_at > now() - interval '1 hour'),
         count(*)
    into saatlik, gunluk
  from public.kai_koc_kullanimlari
  where kullanici_id = uid and olusturuldu_at > now() - interval '1 day';

  if saatlik >= saatlik_limit then raise exception 'KAI_SAATLIK_LIMIT'; end if;
  if gunluk >= gunluk_limit then raise exception 'KAI_GUNLUK_LIMIT'; end if;

  insert into public.kai_koc_kullanimlari (kullanici_id) values (uid) returning id into yeni_id;
  return yeni_id;
end;
$$;


revoke all on function public.kai_koc_hak_kullan(int, int) from public, anon;
grant execute on function public.kai_koc_hak_kullan(int, int) to authenticated;

commit;
