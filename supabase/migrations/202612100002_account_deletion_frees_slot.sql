-- When an account is deleted, give its early-access slot back so the
-- 100-account limit counts current accounts, not every account ever made.

create or replace function public.erken_erisim_hesap_silindi()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  update public.erken_erisim_sayaci
  set hesap_sayisi = greatest(hesap_sayisi - 1, 0)
  where tek_kayit = true;
  return old;
end;
$$;

revoke all on function public.erken_erisim_hesap_silindi() from public, anon, authenticated;

drop trigger if exists knowledge_early_access_free_slot on auth.users;
create trigger knowledge_early_access_free_slot
after delete on auth.users
for each row execute function public.erken_erisim_hesap_silindi();

-- Bring the counter in line with accounts that already exist today.
update public.erken_erisim_sayaci
set hesap_sayisi = (select count(*) from auth.users)
where tek_kayit = true;
