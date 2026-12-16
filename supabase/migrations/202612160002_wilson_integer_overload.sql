-- Ensure the Wilson function exists, then allow integer vote-count callers.
begin;

create or replace function public.wilson_alt_sinir(p numeric, n numeric)
returns numeric
language sql
immutable
as $$
  select case when n is null or n <= 0 then 0 else greatest(0,
    ((p + 3.8416 / (2 * n)) - 1.96 * sqrt(greatest(0, p * (1 - p) + 3.8416 / (4 * n)) / n))
    / (1 + 3.8416 / n)) end;
$$;

create or replace function public.wilson_alt_sinir(p numeric, n integer)
returns numeric
language sql
immutable
as $$
  select public.wilson_alt_sinir(p, n::numeric);
$$;

commit;
