-- Let a signed-in user permanently delete their own account.
-- Some community tables (profiller, sorular, anlatimlar, oylar, sikayetler)
-- were created outside migrations, so their foreign keys are not guaranteed
-- to cascade. This function removes their rows explicitly, then deletes the
-- auth user; every table that references auth.users with ON DELETE CASCADE
-- (mesajlar, bildirimler, DM keys, takipler, ...) is cleaned up by Postgres.
-- Avatar files live in Storage and are removed by the client first, because
-- Supabase does not allow deleting storage.objects rows from SQL.

create or replace function public.hesabimi_sil()
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  uid uuid := auth.uid();
  kolon text;
begin
  if uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  -- Explanations that will disappear: the user's own, plus every explanation
  -- written under the user's questions (the question itself is deleted).
  create temporary table if not exists _silinecek_anlatimlar (id uuid primary key) on commit drop;
  create temporary table if not exists _silinecek_sorular (id uuid primary key) on commit drop;
  truncate _silinecek_anlatimlar, _silinecek_sorular;

  insert into _silinecek_sorular (id)
  select id from public.sorular where kullanici_id = uid;

  insert into _silinecek_anlatimlar (id)
  select id from public.anlatimlar
  where kullanici_id = uid
     or soru_id in (select id from _silinecek_sorular)
  on conflict do nothing;

  -- Votes cast by the user and votes on explanations being removed.
  delete from public.oylar
  where kullanici_id = uid
     or anlatim_id in (select id from _silinecek_anlatimlar);

  -- Reports about removed content, and reports filed by the user
  -- (the reporter column name differs between setups, so check it).
  if to_regclass('public.sikayetler') is not null then
    delete from public.sikayetler
    where soru_id in (select id from _silinecek_sorular)
       or anlatim_id in (select id from _silinecek_anlatimlar);

    foreach kolon in array array['kullanici_id', 'sikayet_eden_id'] loop
      if exists (
        select 1 from information_schema.columns
        where table_schema = 'public' and table_name = 'sikayetler' and column_name = kolon
      ) then
        execute format('delete from public.sikayetler where %I = $1', kolon) using uid;
      end if;
    end loop;
  end if;

  delete from public.anlatimlar where id in (select id from _silinecek_anlatimlar);
  delete from public.sorular where id in (select id from _silinecek_sorular);
  delete from public.profiller where kullanici_id = uid;

  -- Finally remove the login itself; cascades handle the remaining tables.
  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.hesabimi_sil() from public, anon;
grant execute on function public.hesabimi_sil() to authenticated;
