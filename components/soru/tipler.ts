import type { SoruSablonu } from "@/lib/soru-sablonlari";

export type Soru = {
  id: string;
  ders: string;
  konu: string;
  baslik: string;
  aciklama: string | null;
  soru_sablonu?: SoruSablonu | null;
  etiketler?: string[];
  olusturma_tarihi: string;
  kullanici_id: string;
};

export type Anlatim = {
  id: string;
  soru_id: string;
  kullanici_id: string;
  icerik: string;
  olusturma_tarihi: string;
};

export type Oy = {
  anlatim_id: string;
  kullanici_id: string;
  oy_turu: "faydali" | "yetersiz" | "yanlis";
};


export type AnlatimItibari = {
  kullanici_id: string;
  anlatim_sayisi?: number;
  oy_sayisi?: number;
  faydali_sayisi?: number;
  yetersiz_sayisi?: number;
  yanlis_sayisi?: number;
  guven_yuzdesi?: number;
  rozet: string | null;
  olumsuz_rozet: string | null;
};
export type Kisit = { seviye: number; bitis: string; neden: string; itiraz_bekliyor: boolean };

export type Profil = {
  kullanici_id: string;
  takma_ad: string | null;
  avatar_url: string | null;
  avatar_cerceve_yolu?: string | null;
};

export type SikayetHedef = { tur: "soru" | "anlatim"; id: string };

export const KUTU =
  "w-full rounded-xl border border-slate-700 bg-slate-950/70 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 outline-none transition focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20";
