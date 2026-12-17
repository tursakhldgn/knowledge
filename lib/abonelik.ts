"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export const AYLIK_UCRET = "49,99 TL";

export type Ozellik = "gelisim_analizi" | "destekci_rozeti" | "profil_rengi" | "toplu_aktarim";

export const PROFIL_RENKLERI = [
  { id: "altin", ad: "Altın", kod: "#d4a017" },
  { id: "mor", ad: "Mor", kod: "#8b5cf6" },
  { id: "yesil", ad: "Yeşil", kod: "#10b981" },
  { id: "mavi", ad: "Mavi", kod: "#3b82f6" },
];

// What the signed in user's plan unlocks; null while loading. Core features never depend on this.
export function useYetkiler(): Ozellik[] | null {
  const [yetkiler, setYetkiler] = useState<Ozellik[] | null>(null);
  useEffect(() => {
    void supabase.rpc("yetkilerim").then(({ data }) => setYetkiler((data as Ozellik[] | null) ?? []));
  }, []);
  return yetkiler;
}
