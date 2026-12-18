-- Titreşim özelliği kaldırıldı (tablolar boş, koddan çağrılmıyor).
drop function if exists public.dm_titretme_gonder(uuid);
drop table if exists public.dm_titretmeler cascade;
drop table if exists public.dm_titretme_izinleri cascade;

-- Katkı sayfası artık kullanmıyor.
drop function if exists public.katki_ozeti();

-- Tetikleyici / olay tetikleyici fonksiyonları API üzerinden çağrılmamalı. Tetikleyiciler çalışmaya devam eder.
revoke execute on function public.bildirim_olustur() from public, anon, authenticated;
revoke execute on function public.mesaj_okundu_bildirimi_guncelle() from public, anon, authenticated;
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

-- wilson_alt_sinir: arama yolunu sabitle.
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as imza from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname = 'wilson_alt_sinir' loop
    execute format('alter function %s set search_path = public', f.imza);
  end loop;
end $$;
