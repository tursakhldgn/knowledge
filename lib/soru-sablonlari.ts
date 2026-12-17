import type { CSSProperties } from "react";

export const SORU_SABLONLARI = [
  { id: "gece-mavisi", ad: "Gece mavisi", gorsel: "/soru-sablonlari/gece-mavisi.jpg" },
  { id: "orman", ad: "Orman", gorsel: "/soru-sablonlari/orman.jpg" },
  { id: "beton", ad: "Beton", gorsel: "/soru-sablonlari/beton.jpg" },
  { id: "pembe-botanik", ad: "Pembe botanik", gorsel: "/soru-sablonlari/pembe-botanik.jpg" },
  { id: "kozmik", ad: "Kozmik", gorsel: "/soru-sablonlari/kozmik.jpg" },
  { id: "tropik", ad: "Tropik", gorsel: "/soru-sablonlari/tropik.jpg" },
] as const;

export type SoruSablonu = (typeof SORU_SABLONLARI)[number]["id"];

export function soruSablonuBul(id: string | null | undefined) {
  return SORU_SABLONLARI.find((sablon) => sablon.id === id);
}

export function soruArkaPlanStili(id: string | null | undefined): CSSProperties | undefined {
  const sablon = soruSablonuBul(id);
  if (!sablon) return undefined;
  return {
    backgroundImage: `linear-gradient(115deg, rgba(255, 255, 255, 0.64), rgba(255, 255, 255, 0.54)), url("${sablon.gorsel}")`,
    backgroundPosition: "center",
    backgroundSize: "cover",
  };
}
