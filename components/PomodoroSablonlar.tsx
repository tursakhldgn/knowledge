// Hazır şablonlar: halkanın üstünde uyuyan hayvanlar. Çizimler bu proje için özgün yapılmıştır.

export type Sablon = "yok" | "kedi" | "kurt";

export const SABLONLAR: { id: Sablon; ad: string }[] = [
  { id: "yok", ad: "Yok" },
  { id: "kedi", ad: "Uyuyan kedi" },
  { id: "kurt", ad: "Uyuyan kurt" },
];

function Kedi() {
  return (
    <svg viewBox="0 0 200 100" aria-hidden="true" className="h-auto w-full">
      <path d="M170 80 C198 76 200 50 176 50" fill="none" stroke="#f59e0b" strokeWidth="13" strokeLinecap="round" />
      <ellipse cx="108" cy="72" rx="70" ry="24" fill="#fff7ed" stroke="#7c3f12" strokeWidth="2.5" />
      <path d="M120 49 C128 58 142 58 148 52 C150 62 140 70 128 68 Z" fill="#fdba74" />
      <path d="M150 54 C160 56 170 62 172 72 C164 72 154 68 148 60 Z" fill="#fdba74" />
      <path d="M92 50 C96 58 104 58 110 52 C112 60 104 66 96 64 Z" fill="#fdba74" />
      <path d="M26 56 L28 34 L44 48 Z" fill="#fff7ed" stroke="#7c3f12" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M31 50 L32 41 L38 47 Z" fill="#f9a8b8" />
      <path d="M50 47 L66 34 L70 57 Z" fill="#fff7ed" stroke="#7c3f12" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M56 48 L63 41 L65 52 Z" fill="#f9a8b8" />
      <ellipse cx="48" cy="68" rx="27" ry="22" fill="#fff7ed" stroke="#7c3f12" strokeWidth="2.5" />
      <path d="M34 50 C38 56 42 56 46 50 C46 58 40 62 34 58 Z" fill="#fdba74" />
      <path d="M32 67 q6 5 12 0 M52 67 q6 5 12 0" fill="none" stroke="#7c3f12" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M45 74 l6 0 l-3 4 Z" fill="#f48fa8" />
      <path d="M42 80 q6 4 12 0" fill="none" stroke="#7c3f12" strokeWidth="2" strokeLinecap="round" />
      <ellipse cx="62" cy="90" rx="13" ry="6" fill="#fff7ed" stroke="#7c3f12" strokeWidth="2.2" />
      <text x="84" y="36" fontSize="13" fontWeight="700" fill="#94a3b8">z z</text>
    </svg>
  );
}

function Kurt() {
  return (
    <svg viewBox="0 0 200 100" aria-hidden="true" className="h-auto w-full">
      <path d="M166 82 C198 80 202 46 172 44 C182 56 176 68 160 70 Z" fill="#475569" stroke="#1e293b" strokeWidth="2.5" strokeLinejoin="round" />
      <ellipse cx="108" cy="72" rx="70" ry="24" fill="#64748b" stroke="#1e293b" strokeWidth="2.5" />
      <path d="M52 84 C80 94 140 94 170 82 C150 92 80 94 52 84 Z" fill="#cbd5e1" />
      <path d="M96 50 C106 44 124 44 134 52 C122 52 108 54 96 50 Z" fill="#475569" />
      <path d="M26 56 L24 30 L44 46 Z" fill="#475569" stroke="#1e293b" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M50 46 L68 30 L70 56 Z" fill="#475569" stroke="#1e293b" strokeWidth="2.5" strokeLinejoin="round" />
      <ellipse cx="50" cy="68" rx="26" ry="21" fill="#64748b" stroke="#1e293b" strokeWidth="2.5" />
      <ellipse cx="30" cy="76" rx="18" ry="11" fill="#cbd5e1" stroke="#1e293b" strokeWidth="2.5" />
      <circle cx="15" cy="73" r="4" fill="#0f172a" />
      <path d="M38 64 q6 4 12 0 M54 64 q6 4 12 0" fill="none" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" />
      <ellipse cx="66" cy="90" rx="14" ry="6" fill="#64748b" stroke="#1e293b" strokeWidth="2.2" />
      <text x="84" y="36" fontSize="13" fontWeight="700" fill="#94a3b8">z z</text>
    </svg>
  );
}

export function SablonCizim({ sablon }: { sablon: Sablon }) {
  if (sablon === "kedi") return <Kedi />;
  if (sablon === "kurt") return <Kurt />;
  return null;
}
