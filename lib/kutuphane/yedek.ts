import { zipSync, unzipSync, strFromU8, strToU8 } from "fflate";
import { dosyaHazirla, AZAMI_BOYUT } from "./analiz";
import { dosyalariGetir, dosyaYaz, klasorleriGetir, klasorYaz, type Dosya } from "./depo";

const YEDEK_SINIRI = 300 * 1024 * 1024;

export async function disaAktar(uid: string) {
  const dosyalar = await dosyalariGetir(uid);
  if (dosyalar.reduce((t, d) => t + d.boyut, 0) > YEDEK_SINIRI) throw new Error("Kütüphane 300 MB’tan büyük, tek ZIP olarak aktarılamıyor.");
  const icerik: Record<string, Uint8Array> = {};
  const liste = [];
  for (const d of dosyalar) {
    const yol = `dosyalar/${d.id}.${d.uzanti}`;
    icerik[yol] = new Uint8Array(await d.icerik.arrayBuffer());
    const { ad, kategori, klasor, etiketler, anahtar, favori, eklenme } = d;
    liste.push({ yol, ad, kategori, klasor, etiketler, anahtar, favori, eklenme });
  }
  icerik["kutuphane.json"] = strToU8(JSON.stringify({ surum: 1, klasorler: await klasorleriGetir(uid), liste }));
  return new Blob([new Uint8Array(zipSync(icerik, { level: 0 }))], { type: "application/zip" });
}

export async function iceAktar(uid: string, zip: File) {
  if (zip.size > YEDEK_SINIRI * 1.1) throw new Error("Yedek dosyası çok büyük.");
  let toplam = 0;
  const icerik = unzipSync(new Uint8Array(await zip.arrayBuffer()), {
    // Guards against zip bombs.
    filter: (f) => f.originalSize <= AZAMI_BOYUT && (toplam += f.originalSize) <= YEDEK_SINIRI * 1.1,
  });
  if (!icerik["kutuphane.json"]) throw new Error("Bu bir Kütüphanem yedeği değil.");
  const { klasorler = [], liste = [] } = JSON.parse(strFromU8(icerik["kutuphane.json"]));
  const mevcut = await dosyalariGetir(uid);
  const metinler = (x: unknown) => (Array.isArray(x) ? x.filter((y): y is string => typeof y === "string") : []);
  let eklenen = 0, atlanan = 0;
  for (const ad of metinler(klasorler)) await klasorYaz(uid, ad);
  for (const k of liste) {
    try {
      const yeni: Dosya = await dosyaHazirla(String(k.ad), new Blob([new Uint8Array(icerik[k.yol])]));
      if (mevcut.some((d) => d.ozet === yeni.ozet)) { atlanan++; continue; }
      // Same name but different content: keep both.
      if (mevcut.some((d) => d.ad === yeni.ad)) yeni.ad = yeni.ad.replace(/(\.[^.]+)$/, ` (yedek ${eklenen + 1})$1`);
      Object.assign(yeni, {
        kategori: String(k.kategori), klasor: String(k.klasor), etiketler: metinler(k.etiketler),
        anahtar: metinler(k.anahtar), favori: k.favori === true, eklenme: Number(k.eklenme) || Date.now(),
      });
      await dosyaYaz(uid, yeni);
      mevcut.push(yeni);
      eklenen++;
    } catch { atlanan++; }
  }
  return { eklenen, atlanan };
}

// Supporter export: a readable ZIP with folders and the original file names (not a backup format).
export async function klasorluAktar(uid: string) {
  const dosyalar = await dosyalariGetir(uid);
  if (dosyalar.reduce((t, d) => t + d.boyut, 0) > YEDEK_SINIRI) throw new Error("Kütüphane 300 MB’tan büyük, tek ZIP olarak aktarılamıyor.");
  const temiz = (s: string) => s.replace(/[\\/:*?"<>|]+/g, "-").replace(/^\.+/, "").trim() || "Adsız";
  const icerik: Record<string, Uint8Array> = {};
  for (const d of dosyalar) {
    const klasor = temiz(d.klasor || "Klasörsüz");
    const ad = temiz(d.ad);
    let yol = `${klasor}/${ad}`;
    for (let i = 2; yol in icerik; i++) yol = `${klasor}/${ad.replace(/(\.[^.]+)?$/, ` (${i})$1`)}`;
    icerik[yol] = new Uint8Array(await d.icerik.arrayBuffer());
  }
  return new Blob([new Uint8Array(zipSync(icerik, { level: 0 }))], { type: "application/zip" });
}
