import { unzipSync, strFromU8 } from "fflate";
import { BOS_KATEGORI, type Dosya } from "./depo";

export const AZAMI_BOYUT = 50 * 1024 * 1024;
export const TURLER: Record<string, string> = {
  pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp",
  txt: "text/plain", doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};
const IMZA: Record<string, number[]> = {
  pdf: [37, 80, 68, 70], png: [137, 80, 78, 71], jpg: [255, 216, 255], jpeg: [255, 216, 255],
  webp: [82, 73, 70, 70], docx: [80, 75], doc: [208, 207, 17, 224],
};
const SOZLUK: Record<string, string[]> = {
  Matematik: ["matematik", "türev", "integral", "limit", "polinom", "denklem", "fonksiyon", "geometri", "üçgen", "olasılık"],
  Fizik: ["fizik", "kuvvet", "hız", "ivme", "enerji", "elektrik", "manyetik", "optik", "newton"],
  Kimya: ["kimya", "mol", "atom", "asit", "tepkime", "element", "periyodik", "bileşik"],
  Biyoloji: ["biyoloji", "hücre", "dna", "protein", "enzim", "fotosentez", "mitoz", "ekosistem"],
  Tarih: ["tarih", "osmanlı", "savaş", "inkılap", "antlaşma", "cumhuriyet", "padişah"],
  Coğrafya: ["coğrafya", "iklim", "nüfus", "harita", "yeryüzü", "enlem", "boylam"],
  Türkçe: ["türkçe", "paragraf", "sözcük", "cümle", "yazım", "noktalama"],
  Edebiyat: ["edebiyat", "şiir", "roman", "divan", "tanzimat", "hikaye"],
  İngilizce: ["ingilizce", "english", "grammar", "vocabulary", "tense"],
  Yazılım: ["yazılım", "javascript", "python", "algoritma", "programlama", "function"],
};
export const HAZIR_KATEGORILER = [...Object.keys(SOZLUK), "Diğer", BOS_KATEGORI];

// Runs entirely on the device; nothing is sent anywhere.
export function kategorile(ad: string, metin: string) {
  const kelimeler = `${ad} ${metin}`.toLocaleLowerCase("tr").match(/\p{L}{3,}/gu) ?? [];
  const adKucuk = ad.toLocaleLowerCase("tr");
  let kategori = BOS_KATEGORI;
  let enIyi = 1;
  for (const [aday, liste] of Object.entries(SOZLUK)) {
    // Prefix match, because Turkish words take suffixes.
    const puan = kelimeler.filter((k) => liste.some((s) => k.startsWith(s))).length + (liste.some((s) => adKucuk.includes(s)) ? 2 : 0);
    if (puan > enIyi) { kategori = aday; enIyi = puan; }
  }
  const sayim = new Map<string, number>();
  for (const k of kelimeler) if (k.length > 4) sayim.set(k, (sayim.get(k) ?? 0) + 1);
  return { kategori, anahtar: [...sayim].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k]) => k) };
}

export async function dosyaHazirla(ad: string, kaynak: Blob): Promise<Dosya> {
  const uzanti = ad.split(".").pop()?.toLowerCase() ?? "";
  if (!TURLER[uzanti]) throw new Error("Desteklenmeyen dosya türü.");
  if (!kaynak.size || kaynak.size > AZAMI_BOYUT) throw new Error("Dosya boş ya da 50 MB’tan büyük.");
  const veri = new Uint8Array(await kaynak.arrayBuffer());
  if (IMZA[uzanti]?.some((b, i) => veri[i] !== b)) throw new Error("Dosyanın içeriği uzantısıyla uyuşmuyor.");
  const ozet = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", veri)), (b) => b.toString(16).padStart(2, "0")).join("");
  let metin = "";
  try {
    if (uzanti === "txt") metin = new TextDecoder().decode(veri.subarray(0, 400_000));
    if (uzanti === "docx") {
      const paket = unzipSync(veri, { filter: (f) => f.name === "word/document.xml" && f.originalSize < 10_000_000 });
      const xml = paket["word/document.xml"];
      if (xml) metin = strFromU8(xml).replace(/<\/w:p>/g, "\n").replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").slice(0, 200_000);
    }
  } catch { metin = ""; }
  const { kategori, anahtar } = kategorile(ad, metin);
  return {
    id: crypto.randomUUID(), ad, uzanti, boyut: kaynak.size, ozet, metin, kategori, anahtar,
    // The MIME type comes from the checked extension, never from the file itself.
    icerik: new Blob([veri], { type: TURLER[uzanti] }),
    klasor: kategori === BOS_KATEGORI ? "" : kategori, etiketler: [], favori: false, eklenme: Date.now(),
  };
}
