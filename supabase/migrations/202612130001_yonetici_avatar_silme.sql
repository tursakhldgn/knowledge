-- Yönetici, sildiği hesabın profil fotoğraflarını da Storage'dan kaldırabilsin.
drop policy if exists avatar_yonetici_oku on storage.objects;
create policy avatar_yonetici_oku on storage.objects for select to authenticated
  using (bucket_id = 'avatarlar' and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists avatar_yonetici_sil on storage.objects;
create policy avatar_yonetici_sil on storage.objects for delete to authenticated
  using (bucket_id = 'avatarlar' and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
