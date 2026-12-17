-- The 7-argument feed function from before pagination does not filter blocked users.
-- The app calls the 8-argument version (with p_offset).
drop function if exists public.akis_sorulari(text, text, integer, text, text, text, integer);
