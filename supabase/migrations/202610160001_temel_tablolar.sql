-- Temel topluluk tabloları. Bunlar canlı projede migration'lardan önce elle
-- oluşturulmuştu; tanımlar uygulama kodundan çıkarıldı. Her blok yalnızca
-- tablo HİÇ yoksa çalışır, var olan tabloya ve kurallarına dokunmaz.

do $$
begin
  if to_regclass('public.profiller') is null then
    create table public.profiller (
      kullanici_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
      takma_ad text unique,
      ad text,
      biyografi text,
      avatar_url text,
      dogum_yili integer,
      yas_onayi boolean not null default false
    );
    alter table public.profiller enable row level security;
    -- Yetki ve kurallar sonraki migration'larda tanımlanıyor.
  end if;

  if to_regclass('public.sorular') is null then
    create table public.sorular (
      id uuid primary key default gen_random_uuid(),
      kullanici_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
      ders text not null,
      konu text not null,
      baslik text not null,
      aciklama text,
      olusturma_tarihi timestamptz not null default now()
    );
    alter table public.sorular enable row level security;
    create policy soru_oku on public.sorular for select to authenticated using (true);
    create policy soru_ekle_kendi on public.sorular for insert to authenticated with check (auth.uid() = kullanici_id);
    create policy soru_sil_kendi on public.sorular for delete to authenticated using (auth.uid() = kullanici_id);
  end if;

  if to_regclass('public.anlatimlar') is null then
    create table public.anlatimlar (
      id uuid primary key default gen_random_uuid(),
      soru_id uuid not null references public.sorular(id) on delete cascade,
      kullanici_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
      icerik text not null,
      olusturma_tarihi timestamptz not null default now()
    );
    alter table public.anlatimlar enable row level security;
    create policy anlatim_oku on public.anlatimlar for select to authenticated using (true);
    create policy anlatim_ekle_kendi on public.anlatimlar for insert to authenticated with check (auth.uid() = kullanici_id);
    create policy anlatim_sil_kendi on public.anlatimlar for delete to authenticated using (auth.uid() = kullanici_id);
  end if;

  if to_regclass('public.oylar') is null then
    create table public.oylar (
      anlatim_id uuid not null references public.anlatimlar(id) on delete cascade,
      kullanici_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
      oy_turu text not null default 'faydali',
      primary key (anlatim_id, kullanici_id)
    );
    alter table public.oylar enable row level security;
    create policy oy_oku on public.oylar for select to authenticated using (true);
  end if;

  if to_regclass('public.sikayetler') is null then
    create table public.sikayetler (
      id uuid primary key default gen_random_uuid(),
      kullanici_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
      soru_id uuid references public.sorular(id) on delete cascade,
      anlatim_id uuid references public.anlatimlar(id) on delete cascade,
      sebep text not null,
      olusturma_tarihi timestamptz not null default now()
    );
    alter table public.sikayetler enable row level security;
    create policy sikayet_ekle_kendi on public.sikayetler for insert to authenticated with check (auth.uid() = kullanici_id);
  end if;

  -- Profil fotoğrafları için Storage kovası.
  if to_regclass('storage.buckets') is not null
     and not exists (select 1 from storage.buckets where id = 'avatarlar') then
    insert into storage.buckets (id, name, public) values ('avatarlar', 'avatarlar', true);
    create policy avatar_ekle_kendi on storage.objects for insert to authenticated
      with check (bucket_id = 'avatarlar' and (storage.foldername(name))[1] = auth.uid()::text);
    create policy avatar_oku_kendi on storage.objects for select to authenticated
      using (bucket_id = 'avatarlar' and (storage.foldername(name))[1] = auth.uid()::text);
    create policy avatar_sil_kendi on storage.objects for delete to authenticated
      using (bucket_id = 'avatarlar' and (storage.foldername(name))[1] = auth.uid()::text);
  end if;
end $$;
