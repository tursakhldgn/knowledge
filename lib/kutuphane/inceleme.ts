// "KAI ile incele": finds the key words of a library file on the device. No AI service is used.
// Only the words the user approves are sent to the community search.
import { pdfKapat, type PDFDocumentProxy, pdfYukle } from "./pdf-okuyucu";

export const AZAMI_SAYFA = 30;
export const AZAMI_KELIME = 12;
const GRUP = 4;
const AZAMI_METIN = 200_000;

// Compared after folding Turkish letters, so "çünkü" is listed as "cunku".
const DOLGU = new Set(("ama ancak artik asagidaki ayni bazi bazen belki ben biri birlikte bile bir biraz bircok " +
  "boyle bunlar buna bunu bunun burada cok cunku daha degil diger diye dolayi eger fakat gibi gore hangi hatta " +
  "hem henuz hep her herhangi icin icinde ile ilgili ise iste kadar karsi kendi kez kim mi nasil neden nedir " +
  "nicin niye olan olarak oldu oldugu olmak olmasi olup olur once onlar onu onun orada oysa pek sadece sanki " +
  "sey siz sonra soru sorular sorusu sunlar sunu sunun tum uzere var veya yada yani yapar yapilir yine yok " +
  "zaten sayfa bolum unite konu ornek cevap cozum asagida yukarida verilen bulunuz hesaplayiniz hangisi " +
  "kactir bulunur bulunan alma olduguna gosterir denir edilir eder yer alan arasinda uzerinde sonucu seklinde the and for with that " +
  "this are from was you your not can has have img image jpg jpeg png pdf txt docx doc whatsapp screenshot " +
  "ekran goruntusu toplami degeri buyuk kucuk farkli alabilecegi asagidakilerden olabilir birer dosya yeni kopya ders notu notlar notlari defter knowledge").split(" "));

const sade = (s: string) => s.replace(/[çğıöşüâîû]/g, (c) => "cgiosuaiu"["çğıöşüâîû".indexOf(c)]);
const kelimelere = (s: string) => s.toLocaleLowerCase("tr").match(/\p{L}{3,}/gu) ?? [];

// Numbers are never picked, so phone or ID numbers in a file are not sent.
export function anahtarKelimeler(ad: string, metin: string): string[] {
  const kokler = new Map<string, { puan: number; bicim: string }>();
  const ekle = (kelime: string, puan: number) => {
    const duz = sade(kelime);
    if (kelime.length > 30 || DOLGU.has(duz) || !/[aeiou]/.test(duz)) return;
    // The first five letters, as in the database search: "türev" and "türevi" count as one word.
    const kok = duz.slice(0, 5);
    const eski = kokler.get(kok);
    if (!eski) kokler.set(kok, { puan, bicim: kelime });
    else {
      eski.puan += puan;
      if (kelime.length < eski.bicim.length) eski.bicim = kelime;
    }
  };
  // Answer choice lines ("A) 10 B) 12 C) 14") say nothing about the topic and are often misread.
  const govde = metin.slice(0, AZAMI_METIN).split("\n").filter((satir) => !/[CD] ?\).*[DE] ?\)/.test(satir)).join("\n");
  for (const k of kelimelere(govde)) ekle(k, 1);
  // Words in the file name say what the file is about.
  for (const k of kelimelere(ad.replace(/\.[a-z0-9]+$/i, ""))) ekle(k, 3);
  return [...kokler.values()].sort((a, b) => b.puan - a.puan).slice(0, AZAMI_KELIME).map((x) => x.bicim);
}

// A short summary without AI: the three sentences of the file that carry the most key words.
export function ozetCumleleri(metin: string, kelimeler: string[]): string[] {
  // The key words come strongest first, so an earlier word weighs more.
  const agirlik = new Map(kelimeler.map((k, i) => [sade(k).slice(0, 5), kelimeler.length - i]));
  const cumleler = metin.slice(0, AZAMI_METIN)
    .split(/\n\s*\n/)
    .flatMap((paragraf) => paragraf.replace(/\s+/g, " ").split(/(?<=[.!?])\s+(?=\p{Lu})/u))
    .map((c) => c.trim());
  const adaylar = cumleler.flatMap((c, sira) => {
    const harf = c.match(/\p{L}/gu)?.length ?? 0;
    // Skip headings, formulas, answer choices and lines that are too long to be one sentence.
    if (c.length < 40 || c.length > 260 || harf < c.length * 0.65 || !/[.!?:]$/.test(c) || /[CD] ?\).*[DE] ?\)/.test(c)) return [];
    const bulunan = new Set(kelimelere(c).map((k) => sade(k).slice(0, 5)).filter((k) => agirlik.has(k)));
    return bulunan.size >= 2 ? [{ c, sira, puan: [...bulunan].reduce((t, k) => t + agirlik.get(k)!, 0) / Math.sqrt(c.length) }] : [];
  });
  const secilen = adaylar.sort((a, b) => b.puan - a.puan).filter((a, i, l) => l.findIndex((x) => x.c === a.c) === i).slice(0, 3);
  return secilen.sort((a, b) => a.sira - b.sira).map((a) => a.c);
}

// The database search wants a good share of the words to match, so they are searched in small groups.
export function aramaGruplari(kelimeler: string[]): string[] {
  const gruplar: string[][] = [];
  for (let i = 0; i < kelimeler.length; i += GRUP) gruplar.push(kelimeler.slice(i, i + GRUP));
  // A single left over word would match almost anything; add it to the group before.
  if (gruplar.length > 1 && gruplar[gruplar.length - 1].length === 1) {
    const tek = gruplar.pop()!;
    gruplar[gruplar.length - 1].push(...tek);
  }
  return gruplar.map((g) => g.join(" "));
}

export async function pdfMetni(kaynak: Blob): Promise<string> {
  let doc: PDFDocumentProxy | null = null;
  try {
    doc = await pdfYukle(kaynak);
    let metin = "";
    for (let no = 1; no <= Math.min(doc.numPages, AZAMI_SAYFA) && metin.length < AZAMI_METIN; no++) {
      // Read with a reader: older Safari cannot loop over a stream, which getTextContent() does.
      const okuyucu = (await doc.getPage(no)).streamTextContent().getReader();
      for (;;) {
        const { done, value } = await okuyucu.read();
        if (done) break;
        for (const p of (value as { items: { str?: string; hasEOL?: boolean }[] }).items) {
          if (p.str !== undefined) metin += p.str + (p.hasEOL ? "\n" : "");
        }
      }
      metin += "\n";
    }
    return metin;
  } finally {
    if (doc) pdfKapat(doc);
  }
}
