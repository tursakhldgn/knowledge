// Photos to PDF, entirely on the device. Every photo is drawn onto a canvas and re-encoded as JPEG,
// which applies the camera rotation, flattens transparency and keeps pages small. The JPEG bytes are
// then placed in the PDF as they are, one image per page, on a notebook-paper sheet.
const A4 = [595.28, 841.89] as const;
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

// Every page looks like a sheet of ruled notebook paper: warm cream background, faint blue lines, a pink
// margin line, the photo inside a patterned frame with a soft shadow, and the Knowledge mark in the
// bottom corner. All of it is vector drawing in the page content stream, so the file stays small and
// sharp; only the photo itself is an image.
const KAGIT = "0.992 0.961 0.835";
const CIZGI = "0.74 0.81 0.88";
const KENAR_CIZGISI = "0.93 0.62 0.62";
const CERCEVE_ZEMIN = "0.965 0.905 0.725";
const CERCEVE_CIZGI = "0.69 0.55 0.28";
const CERCEVE_DESEN = "0.80 0.64 0.30";
const GOLGE = "0.87 0.80 0.64";
const YAZI = "0.45 0.36 0.20";
const SATIR_ARALIGI = 22;
const DIS_BOSLUK = 26; // sheet edge to frame
const CERCEVE = 14; // frame width
const ALT_YAZI = 28; // room under the frame for the mark
const MARKA = "Knowledge";
const MARKA_PUNTO = 11;
const MARKA_GENISLIK = 5.334 * MARKA_PUNTO; // Helvetica-Bold advance widths of "Knowledge"

function sayfaCiz(gen: number, yuk: number, s: Sayfa) {
  const n = (x: number) => x.toFixed(2);
  const dikdortgen = (x: number, y: number, w: number, h: number) => `${n(x)} ${n(y)} ${n(w)} ${n(h)} re`;
  const o: string[] = [];

  o.push(`${KAGIT} rg ${dikdortgen(0, 0, gen, yuk)} f`);

  // Ruled lines and the margin line.
  const cizgiler: string[] = [];
  for (let y = yuk - 64; y > 18; y -= SATIR_ARALIGI) cizgiler.push(`0 ${n(y)} m ${n(gen)} ${n(y)} l`);
  o.push(`${CIZGI} RG 0.6 w ${cizgiler.join(" ")} S`);
  o.push(`${KENAR_CIZGISI} RG 0.8 w 46 0 m 46 ${n(yuk)} l S`);

  // The photo is scaled to fit between the frames, above the mark.
  const alanGen = gen - 2 * (DIS_BOSLUK + CERCEVE);
  const alanYuk = yuk - 2 * (DIS_BOSLUK + CERCEVE) - ALT_YAZI;
  const olcek = Math.min(alanGen / s.w, alanYuk / s.h);
  const [rw, rh] = [s.w * olcek, s.h * olcek];
  const px = (gen - rw) / 2;
  const py = DIS_BOSLUK + ALT_YAZI + CERCEVE + (alanYuk - rh) / 2;
  const [fx, fy, fw, fh] = [px - CERCEVE, py - CERCEVE, rw + 2 * CERCEVE, rh + 2 * CERCEVE];

  o.push(`${GOLGE} rg ${dikdortgen(fx + 3, fy - 3, fw, fh)} f`);
  o.push(`${CERCEVE_ZEMIN} rg ${CERCEVE_CIZGI} RG 0.8 w ${dikdortgen(fx, fy, fw, fh)} B`);
  o.push(`${CERCEVE_CIZGI} RG 0.4 w ${dikdortgen(fx + 3, fy + 3, fw - 6, fh - 6)} S ${dikdortgen(fx + CERCEVE - 3, fy + CERCEVE - 3, fw - 2 * CERCEVE + 6, fh - 2 * CERCEVE + 6)} S`);

  // A row of small diamonds runs along the middle of the frame band.
  const [cx, cy, cw, ch] = [fx + CERCEVE / 2, fy + CERCEVE / 2, fw - CERCEVE, fh - CERCEVE];
  const elmaslar: string[] = [];
  const elmas = (x: number, y: number) => {
    const r = 2.1;
    elmaslar.push(`${n(x - r)} ${n(y)} m ${n(x)} ${n(y + r)} l ${n(x + r)} ${n(y)} l ${n(x)} ${n(y - r)} l h`);
  };
  const dizi = (uzunluk: number, noktayiYaz: (t: number) => void, uclariDahil: boolean) => {
    const adet = Math.max(1, Math.round(uzunluk / 9));
    for (let i = uclariDahil ? 0 : 1; i <= (uclariDahil ? adet : adet - 1); i++) noktayiYaz((i / adet) * uzunluk);
  };
  dizi(cw, (t) => { elmas(cx + t, cy); elmas(cx + t, cy + ch); }, true);
  dizi(ch, (t) => { elmas(cx, cy + t); elmas(cx + cw, cy + t); }, false);
  o.push(`${CERCEVE_DESEN} rg ${elmaslar.join(" ")} f`);

  // The photo, with a hairline edge.
  o.push(`q ${n(rw)} 0 0 ${n(rh)} ${n(px)} ${n(py)} cm /Im0 Do Q`);
  o.push(`${CERCEVE_CIZGI} RG 0.6 w ${dikdortgen(px, py, rw, rh)} S`);

  // The mark, in the bottom right corner.
  o.push(`BT /F1 ${MARKA_PUNTO} Tf ${YAZI} rg ${n(gen - DIS_BOSLUK - MARKA_GENISLIK)} ${n(DIS_BOSLUK)} Td (${MARKA}) Tj ET`);
  return o.join("\n");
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
  nesne(2, `<< /Type /Pages /Count ${sayfalar.length} /Kids [${sayfalar.map((_, i) => `${4 + 3 * i} 0 R`).join(" ")}] >>`);
  nesne(3, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  sayfalar.forEach((s, i) => {
    const [sayfa, icerik, resim] = [4 + 3 * i, 5 + 3 * i, 6 + 3 * i];
    // Landscape photos get a landscape page.
    const [gen, yuk] = s.w > s.h ? [A4[1], A4[0]] : A4;
    const akis = sayfaCiz(gen, yuk, s);
    nesne(sayfa, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${sayi(gen)} ${sayi(yuk)}] /Resources << /Font << /F1 3 0 R >> /XObject << /Im0 ${resim} 0 R >> >> /Contents ${icerik} 0 R >>`);
    nesne(icerik, `<< /Length ${akis.length} >>\nstream\n${akis}\nendstream`);
    nesne(resim, `<< /Type /XObject /Subtype /Image /Width ${s.w} /Height ${s.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${s.jpeg.length} >>\nstream\n`, s.jpeg, "\nendstream");
  });

  const adet = 4 + 3 * sayfalar.length;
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
