// Photos to PDF, entirely on the device. Every photo is drawn onto a canvas and re-encoded as JPEG,
// which applies the camera rotation, flattens transparency and keeps pages small. The JPEG bytes are
// then placed in the PDF as they are, one image per page.
const A4 = [595.28, 841.89] as const;
const KENAR = 24;
const EN_UZUN_KENAR = 2200;
const KALITE = 0.85;

type Sayfa = { jpeg: Uint8Array; w: number; h: number };

async function coz(kaynak: Blob): Promise<ImageBitmap> {
  try { return await createImageBitmap(kaynak, { imageOrientation: "from-image" }); }
  catch { return await createImageBitmap(kaynak); }
}

async function sayfaHazirla(kaynak: Blob): Promise<Sayfa> {
  const resim = await coz(kaynak);
  try {
    const olcek = Math.min(1, EN_UZUN_KENAR / Math.max(resim.width, resim.height));
    const w = Math.max(1, Math.round(resim.width * olcek));
    const h = Math.max(1, Math.round(resim.height * olcek));
    const tuval = document.createElement("canvas");
    tuval.width = w;
    tuval.height = h;
    const cizim = tuval.getContext("2d");
    if (!cizim) throw new Error("Görsel işlenemedi.");
    cizim.fillStyle = "#fff"; // transparent PNGs would turn black in a JPEG
    cizim.fillRect(0, 0, w, h);
    cizim.drawImage(resim, 0, 0, w, h);
    const jpeg = await new Promise<Blob | null>((tamam) => tuval.toBlob(tamam, "image/jpeg", KALITE));
    tuval.width = tuval.height = 0; // free the pixels early, phones run out of memory fast
    if (!jpeg) throw new Error("Görsel işlenemedi.");
    return { jpeg: new Uint8Array(await jpeg.arrayBuffer()), w, h };
  } finally {
    resim.close();
  }
}

function pdfYaz(sayfalar: Sayfa[]) {
  const kodla = new TextEncoder();
  const parcalar: Uint8Array[] = [];
  const konumlar: number[] = [];
  let uzunluk = 0;
  const ekle = (x: string | Uint8Array) => {
    const b = typeof x === "string" ? kodla.encode(x) : x;
    parcalar.push(b);
    uzunluk += b.length;
  };
  const nesne = (no: number, ...icerik: (string | Uint8Array)[]) => {
    konumlar[no] = uzunluk;
    ekle(`${no} 0 obj\n`);
    icerik.forEach(ekle);
    ekle("\nendobj\n");
  };
  const sayi = (n: number) => n.toFixed(2);

  ekle("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  nesne(1, "<< /Type /Catalog /Pages 2 0 R >>");
  nesne(2, `<< /Type /Pages /Count ${sayfalar.length} /Kids [${sayfalar.map((_, i) => `${3 + 3 * i} 0 R`).join(" ")}] >>`);
  sayfalar.forEach((s, i) => {
    const [sayfa, icerik, resim] = [3 + 3 * i, 4 + 3 * i, 5 + 3 * i];
    // Landscape photos get a landscape page; the photo is scaled to fit inside the margin.
    const [gen, yuk] = s.w > s.h ? [A4[1], A4[0]] : A4;
    const olcek = Math.min((gen - 2 * KENAR) / s.w, (yuk - 2 * KENAR) / s.h);
    const [rw, rh] = [s.w * olcek, s.h * olcek];
    const akis = `q ${sayi(rw)} 0 0 ${sayi(rh)} ${sayi((gen - rw) / 2)} ${sayi((yuk - rh) / 2)} cm /Im0 Do Q`;
    nesne(sayfa, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${sayi(gen)} ${sayi(yuk)}] /Resources << /XObject << /Im0 ${resim} 0 R >> >> /Contents ${icerik} 0 R >>`);
    nesne(icerik, `<< /Length ${akis.length} >>\nstream\n${akis}\nendstream`);
    nesne(resim, `<< /Type /XObject /Subtype /Image /Width ${s.w} /Height ${s.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${s.jpeg.length} >>\nstream\n`, s.jpeg, "\nendstream");
  });

  const adet = 3 + 3 * sayfalar.length;
  const xref = uzunluk;
  ekle(`xref\n0 ${adet}\n0000000000 65535 f \n`);
  for (let n = 1; n < adet; n++) ekle(`${String(konumlar[n]).padStart(10, "0")} 00000 n \n`);
  ekle(`trailer\n<< /Size ${adet} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parcalar as BlobPart[], { type: "application/pdf" });
}

// Photos are processed one at a time so only one is ever decoded in memory.
export async function gorselleriPdfYap(kaynaklar: Blob[], ilerleme?: (biten: number) => void) {
  const sayfalar: Sayfa[] = [];
  for (const k of kaynaklar) {
    sayfalar.push(await sayfaHazirla(k));
    ilerleme?.(sayfalar.length);
  }
  return pdfYaz(sayfalar);
}
