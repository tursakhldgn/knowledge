"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export const AYLIK_UCRET = "49,99 TL";

export type Ozellik = "gelisim_analizi" | "destekci_rozeti" | "profil_rengi" | "toplu_aktarim" | "profil_cercevesi" | "soru_sablonlari" | "pomodoro_ozel";

export const PROFIL_RENKLERI = [
  { id: "altin", ad: "Altın", kod: "#d4a017" },
  { id: "mor", ad: "Mor", kod: "#8b5cf6" },
  { id: "yesil", ad: "Yeşil", kod: "#10b981" },
  { id: "mavi", ad: "Mavi", kod: "#3b82f6" },
];

// What the signed in user's plan unlocks; null while loading. Core features never depend on this.
export function useYetkiler(): Ozellik[] | null {
  return useYetkilerDurumu().yetkiler;
}

export function useYetkilerDurumu(): { yetkiler: Ozellik[] | null; hata: string | null } {
  const [yetkiler, setYetkiler] = useState<Ozellik[] | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  useEffect(() => {
    let etkin = true;
    void (async () => {
      const { data: oturum, error: oturumHatasi } = await supabase.auth.getUser();
      if (!etkin) return;
      if (oturumHatasi) {
        setHata("Oturum bilgisi alınamadı. Sayfayı yenileyip tekrar dene.");
        return;
      }
      if (!oturum.user) {
        setYetkiler([]);
        return;
      }
      const { data, error } = await supabase.rpc("yetkilerim");
      if (!etkin) return;
      if (error) {
        setHata("Abonelik yetkileri yüklenemedi. Sayfayı yenileyip tekrar dene.");
        return;
      }
      setYetkiler((data as Ozellik[] | null) ?? []);
    })();
    return () => { etkin = false; };
  }, []);
  return { yetkiler, hata };
}
