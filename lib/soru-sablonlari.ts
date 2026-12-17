import type { CSSProperties } from "react";

export const SORU_SABLONLARI = [
  { id: "gece-mavisi", ad: "Gece mavisi", gorsel: "/soru-sablonlari/gece-mavisi.jpg", vurgu: "#2563eb" },
  { id: "orman", ad: "Orman", gorsel: "/soru-sablonlari/orman.jpg", vurgu: "#15803d" },
  { id: "beton", ad: "Beton", gorsel: "/soru-sablonlari/beton.jpg", vurgu: "#475569" },
  { id: "pembe-botanik", ad: "Pembe botanik", gorsel: "/soru-sablonlari/pembe-botanik.jpg", vurgu: "#be185d" },
  { id: "kozmik", ad: "Kozmik", gorsel: "/soru-sablonlari/kozmik.jpg", vurgu: "#7c3aed" },
  { id: "tropik", ad: "Tropik", gorsel: "/soru-sablonlari/tropik.jpg", vurgu: "#0f766e" },
] as const;

export type SoruSablonu = (typeof SORU_SABLONLARI)[number]["id"];
type SoruArkaPlanCSS = CSSProperties & { "--soru-vurgu": string };

export function soruSablonuBul(id: string | null | undefined) {
  return SORU_SABLONLARI.find((sablon) => sablon.id === id);
}

export function soruArkaPlanStili(id: string | null | undefined): SoruArkaPlanCSS | undefined {
  const sablon = soruSablonuBul(id);
  if (!sablon) return undefined;
  return {
    backgroundImage: `linear-gradient(var(--soru-resim-filtresi), var(--soru-resim-filtresi)), url("${sablon.gorsel}")`,
    backgroundPosition: "center",
    backgroundSize: "cover",
    "--soru-vurgu": sablon.vurgu,
  };
}
