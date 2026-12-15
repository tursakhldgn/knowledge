// When the last ZIP backup was taken. Only two timestamps per user, kept in localStorage.
const GUN = 86_400_000;
export const HATIRLATMA_GUNU = 14;
const ERTELEME_GUNU = 3;

type Kayit = { son?: number; ertele?: number };
const anahtar = (uid: string) => `knowledge-kutuphane-yedek-${uid}`;

function oku(uid: string): Kayit {
  try { return JSON.parse(localStorage.getItem(anahtar(uid)) ?? "{}") ?? {}; } catch { return {}; }
}
function yaz(uid: string, kayit: Kayit) {
  try { localStorage.setItem(anahtar(uid), JSON.stringify(kayit)); } catch { /* storage unavailable */ }
}

export const yedekAlindi = (uid: string) => yaz(uid, { son: Date.now() });
export const hatirlatmayiErtele = (uid: string) => yaz(uid, { ...oku(uid), ertele: Date.now() + ERTELEME_GUNU * GUN });

// null when there is nothing to remind about. Otherwise, how long the newest work has gone unprotected.
export function yedekUyarisi(uid: string, eklenmeler: number[]) {
  const { son = 0, ertele = 0 } = oku(uid);
  const yedeksiz = eklenmeler.filter((t) => t > son);
  if (!yedeksiz.length || Date.now() < ertele) return null;
  // Never backed up: count from the oldest file.
  const gun = Math.floor((Date.now() - (son || Math.min(...yedeksiz))) / GUN);
  return gun >= HATIRLATMA_GUNU ? { gun, hicAlinmadi: !son } : null;
}
