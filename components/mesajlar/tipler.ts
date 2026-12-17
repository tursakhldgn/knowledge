export type Kisi = {
  kullanici_id: string;
  takma_ad: string;
  avatar_url: string | null;
  avatar_cerceve_yolu: string | null;
};

export type Mesaj = {
  id: string;
  gonderen_id: string;
  alici_id: string;
  icerik: string;
  olusturma_tarihi: string;
  okundu_at: string | null;
  sifreli?: boolean;
};

export type EngelDurumu = "yok" | "ben_engelledim" | "beni_engelledi";

export const zamanYaz = (tarih: string) =>
  new Intl.DateTimeFormat("tr-TR", { hour: "2-digit", minute: "2-digit" }).format(new Date(tarih));
