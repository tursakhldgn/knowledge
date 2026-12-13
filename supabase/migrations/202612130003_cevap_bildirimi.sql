-- Soruna anlatım gelince bildirim. Oy bildirimi artık yalnızca "faydalı" oyda.
alter table public.bildirimler drop constraint if exists bildirimler_tur_check;
alter table public.bildirimler add constraint bildirimler_tur_check check (tur in ('oy', 'mesaj', 'cevap'));
alter table public.bildirimler drop constraint if exists bildirimler_tur_hedef_check;
alter table public.bildirimler add constraint bildirimler_tur_hedef_check check (
  (tur in ('oy', 'cevap') and anlatim_id is not null and mesaj_id is null)
  or (tur = 'mesaj' and mesaj_id is not null and anlatim_id is null)
);

create or replace function public.cevap_bildirimi_olustur()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  soran uuid;
begin
  select kullanici_id into soran from public.sorular where id = new.soru_id;
  if soran is not null
    and soran <> new.kullanici_id
    and not exists (
      select 1 from public.dm_engellemeleri e
      where e.engelleyen_id = soran and e.engellenen_id = new.kullanici_id
    ) then
    insert into public.bildirimler (alici_id, gonderen_id, tur, anlatim_id)
    values (soran, new.kullanici_id, 'cevap', new.id);
  end if;
  return new;
end;
$$;
revoke all on function public.cevap_bildirimi_olustur() from public, anon, authenticated;

drop trigger if exists bildirim_cevap_eklendi on public.anlatimlar;
create trigger bildirim_cevap_eklendi
after insert on public.anlatimlar
for each row execute function public.cevap_bildirimi_olustur();

drop trigger if exists bildirim_oy_eklendi on public.oylar;
create trigger bildirim_oy_eklendi
after insert on public.oylar
for each row when (new.oy_turu = 'faydali') execute function public.bildirim_olustur();
