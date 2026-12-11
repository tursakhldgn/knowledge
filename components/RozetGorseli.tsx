import { useId } from "react";

// Hand-drawn badge artwork for the 10 reputation levels.
// Levels 1–3 are bronze coins, 4–6 silver hexagons, 7–9 gold shields and
// level 10 (Bilge) is a pink-and-gold rosette in the Optik form colours.

type Durum = "kazanildi" | "askida" | "kilitli";

const KADEME = [
  { ust: "#E8A875", alt: "#A8612E", kenar: "#7A4520" }, // bronz
  { ust: "#B8C2D1", alt: "#66728A", kenar: "#46506A" }, // gümüş
  { ust: "#EBB93A", alt: "#A9790C", kenar: "#7A560A" }, // altın
  { ust: "#F06A90", alt: "#B0224B", kenar: "#141212" }, // Bilge
];

function kademe(seviye: number) {
  if (seviye >= 10) return KADEME[3];
  if (seviye >= 7) return KADEME[2];
  if (seviye >= 4) return KADEME[1];
  return KADEME[0];
}

function Govde({ seviye, dolgu, kenar }: { seviye: number; dolgu: string; kenar: string }) {
  const ortak = { fill: dolgu, stroke: kenar, strokeWidth: 2.5, strokeLinejoin: "round" as const };
  if (seviye >= 10) {
    // 12-point rosette
    const noktalar = Array.from({ length: 24 }, (_, i) => {
      const r = i % 2 === 0 ? 30 : 25;
      const a = (Math.PI * 2 * i) / 24 - Math.PI / 2;
      return `${32 + r * Math.cos(a)},${32 + r * Math.sin(a)}`;
    }).join(" ");
    return <polygon points={noktalar} {...ortak} />;
  }
  if (seviye >= 7) return <path d="M32 3 L56 11 V30 C56 45 45 55 32 61 C19 55 8 45 8 30 V11 Z" {...ortak} />;
  if (seviye >= 4) return <polygon points="32,3 57,17.5 57,46.5 32,61 7,46.5 7,17.5" {...ortak} />;
  return <circle cx="32" cy="32" r="28" {...ortak} />;
}

// White line-art symbol in the middle of each badge.
function Simge({ seviye }: { seviye: number }) {
  const cizgi = { fill: "none", stroke: "#FFFFFF", strokeWidth: 3.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (seviye) {
    case 1: // Yardımsever: kalp
      return <path d="M32 44 C22 37 18 32 18 26.5 C18 22.5 21 20 24.5 20 C27.5 20 30 22 32 25 C34 22 36.5 20 39.5 20 C43 20 46 22.5 46 26.5 C46 32 42 37 32 44 Z" {...cizgi} />;
    case 2: // Katkıcı: artı
      return <path d="M32 20 V44 M20 32 H44" {...cizgi} strokeWidth={4.5} />;
    case 3: // Açıklayıcı: ampul
      return <g {...cizgi}><path d="M26 36 C22.5 33.5 21 30 21 27 C21 21 26 17 32 17 C38 17 43 21 43 27 C43 30 41.5 33.5 38 36 V40 H26 Z" /><path d="M27 45 H37" /></g>;
    case 4: // Öğretici: açık kitap
      return <g {...cizgi}><path d="M32 23 C28 20 23 19.5 17 20 V42 C23 41.5 28 42 32 45 C36 42 41 41.5 47 42 V20 C41 19.5 36 20 32 23 Z" /><path d="M32 23 V45" /></g>;
    case 5: // Güvenilir: onay işareti
      return <path d="M20 33 L28.5 41.5 L44.5 24" {...cizgi} strokeWidth={4.5} />;
    case 6: // Usta Anlatıcı: dolma kalem ucu
      return <g {...cizgi}><path d="M32 16 L42 30 L36 46 H28 L22 30 Z" /><path d="M32 16 V31" /><circle cx="32" cy="33" r="2" fill="#FFFFFF" /></g>;
    case 7: // Uzman: hedef
      return <g {...cizgi}><circle cx="32" cy="31" r="12" /><circle cx="32" cy="31" r="5.5" /><circle cx="32" cy="31" r="1" fill="#FFFFFF" /></g>;
    case 8: // Rehber: pusula
      return <g {...cizgi}><circle cx="32" cy="31" r="13" /><path d="M37.5 25.5 L34.5 33.5 L26.5 36.5 L29.5 28.5 Z" fill="#FFFFFF" /></g>;
    case 9: // Üstat: taç
      return <g {...cizgi}><path d="M19 39 L17 23 L25.5 29.5 L32 19 L38.5 29.5 L47 23 L45 39 Z" /><path d="M20 43.5 H44" /></g>;
    default: // Bilge: baykuş
      return (
        <g {...cizgi} strokeWidth={2.8}>
          <path d="M20 22 L24 17 L28 21 M44 22 L40 17 L36 21" />
          <circle cx="26" cy="30" r="5.5" /><circle cx="38" cy="30" r="5.5" />
          <circle cx="26" cy="30" r="1.6" fill="#FFFFFF" /><circle cx="38" cy="30" r="1.6" fill="#FFFFFF" />
          <path d="M30 37 L32 40.5 L34 37" />
          <path d="M21 36 C21 43 26 47 32 47 C38 47 43 43 43 36" />
        </g>
      );
  }
}

export default function RozetGorseli({ seviye, durum = "kazanildi", boyut = 48, baslik }: { seviye: number; durum?: Durum; boyut?: number; baslik?: string }) {
  const kimlik = useId().replace(/:/g, "");
  const renk = kademe(seviye);
  const soluk = durum !== "kazanildi";
  return (
    <svg
      width={boyut}
      height={boyut}
      viewBox="0 0 64 64"
      role={baslik ? "img" : undefined}
      aria-label={baslik}
      aria-hidden={baslik ? undefined : true}
      className={soluk ? (durum === "kilitli" ? "opacity-35 grayscale" : "opacity-70 grayscale") : undefined}
    >
      <defs>
        <linearGradient id={`rg${kimlik}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={renk.ust} />
          <stop offset="1" stopColor={renk.alt} />
        </linearGradient>
      </defs>
      <Govde seviye={seviye} dolgu={`url(#rg${kimlik})`} kenar={renk.kenar} />
      {seviye >= 10 && <circle cx="32" cy="32" r="20" fill="none" stroke="#FFE08A" strokeWidth="2" />}
      <Simge seviye={seviye} />
      {durum === "kilitli" && (
        <g>
          <circle cx="50" cy="50" r="10" fill="#141212" stroke="#FFFFFF" strokeWidth="2" />
          <rect x="45.5" y="49" width="9" height="7" rx="1.5" fill="#FFFFFF" />
          <path d="M47.5 49 V46.5 A2.5 2.5 0 0 1 52.5 46.5 V49" fill="none" stroke="#FFFFFF" strokeWidth="1.8" />
        </g>
      )}
      {durum === "askida" && (
        <g>
          <circle cx="50" cy="50" r="10" fill="#B0224B" stroke="#FFFFFF" strokeWidth="2" />
          <rect x="46" y="45.5" width="2.8" height="9" rx="1" fill="#FFFFFF" />
          <rect x="51.2" y="45.5" width="2.8" height="9" rx="1" fill="#FFFFFF" />
        </g>
      )}
    </svg>
  );
}
