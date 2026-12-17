// The last unfiltered feed, kept in memory so returning to the page is instant.
// It is replaced by fresh data right away and dropped on sign-out.
import type { Soru, Anlatim, Oy, Profil, AnlatimItibari } from "@/components/soru/tipler";
import { supabase } from "@/lib/supabase";

export type AkisOnbellegi = {
  benimId: string;
  sorular: Soru[];
  anlatimlar: Anlatim[];
  anlatimSayilari: Record<string, number>;
  oylar: Oy[];
  profiller: Record<string, Profil>;
  itibarlar: Record<string, AnlatimItibari>;
  kaydedilenler: Set<string>;
};

let onbellek: AkisOnbellegi | null = null;

export const akisOnbellegi = () => onbellek;
export const akisiSakla = (veri: AkisOnbellegi) => { onbellek = veri; };

if (typeof window !== "undefined") {
  supabase.auth.onAuthStateChange((olay, oturum) => {
    if (olay === "SIGNED_OUT" || (onbellek && oturum && oturum.user.id !== onbellek.benimId)) onbellek = null;
  });
}
