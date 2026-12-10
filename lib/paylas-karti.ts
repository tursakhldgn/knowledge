// Draws a 1080x1920 "challenge" image for Instagram stories / WhatsApp status
// in the Optik form style: paper background, ink text, answer-sheet bubbles.

export const MEYDAN_OKUMALAR = [
  "Bunu 60 saniyede çözebilir misin? ⏱️",
  "Arkadaşım çözemedi. Sen?",
  "Bu soru beni bitirdi 😵",
  "YKS’de çıksa yapardın, değil mi?",
  "Çözen ilk 3 kişiye saygılar 🫡",
];

export const ETIKET = "#KnowledgeMeydanOkuma";

type KartSoru = { ders: string; konu: string; baslik: string };

const KAGIT = "#FFFCF9";
const MUREKKEP = "#141212";
const PEMBE = "#C4234F";
const ACIK_PEMBE = "#F3D3DC";

function satirlaraBol(ctx: CanvasRenderingContext2D, metin: string, genislik: number, enFazla: number) {
  const kelimeler = metin.split(/\s+/);
  const satirlar: string[] = [];
  let satir = "";
  for (const kelime of kelimeler) {
    const deneme = satir ? `${satir} ${kelime}` : kelime;
    if (ctx.measureText(deneme).width > genislik && satir) {
      satirlar.push(satir);
      satir = kelime;
    } else satir = deneme;
  }
  if (satir) satirlar.push(satir);
  if (satirlar.length > enFazla) {
    satirlar.length = enFazla;
    satirlar[enFazla - 1] = satirlar[enFazla - 1].replace(/\s*\S*$/, "") + "…";
  }
  return satirlar;
}

function baloncuk(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, harf: string, dolu: boolean) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.lineWidth = 5;
  ctx.strokeStyle = dolu ? MUREKKEP : PEMBE;
  ctx.fillStyle = dolu ? MUREKKEP : KAGIT;
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = dolu ? KAGIT : PEMBE;
  ctx.font = `600 34px ${yaziTipi()}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(harf, x, y + 2);
}

function yaziTipi() {
  if (typeof document === "undefined") return "sans-serif";
  return getComputedStyle(document.body).fontFamily || "sans-serif";
}

export async function paylasimKartiCiz(soru: KartSoru, meydanOkuma: string, link: string): Promise<Blob> {
  if (document.fonts?.ready) await document.fonts.ready;
  const tuval = document.createElement("canvas");
  tuval.width = 1080;
  tuval.height = 1920;
  const ctx = tuval.getContext("2d");
  if (!ctx) throw new Error("Görsel oluşturulamadı.");
  const font = yaziTipi();

  // Paper background with faint answer-sheet guide lines.
  ctx.fillStyle = KAGIT;
  ctx.fillRect(0, 0, 1080, 1920);
  ctx.fillStyle = ACIK_PEMBE;
  for (let y = 0; y < 1920; y += 64) ctx.fillRect(0, y, 1080, 2);
  ctx.fillStyle = PEMBE;
  ctx.fillRect(0, 0, 1080, 18);

  // Brand
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = MUREKKEP;
  ctx.font = `700 52px ${font}`;
  ctx.fillText("Knowledge", 90, 170);

  // Challenge headline
  ctx.font = `700 88px ${font}`;
  const basliklar = satirlaraBol(ctx, meydanOkuma, 900, 3);
  basliklar.forEach((s, i) => ctx.fillText(s, 90, 360 + i * 104));
  const kartUst = 360 + basliklar.length * 104 + 40;

  // Question card
  const kartYuk = 760;
  ctx.fillStyle = "#FFFFFF";
  ctx.strokeStyle = PEMBE;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(70, kartUst, 940, kartYuk, 28);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = PEMBE;
  ctx.font = `600 38px ${font}`;
  ctx.fillText(`${soru.ders} / ${soru.konu}`.slice(0, 48), 120, kartUst + 90);

  ctx.fillStyle = MUREKKEP;
  ctx.font = `600 56px ${font}`;
  satirlaraBol(ctx, soru.baslik, 840, 6).forEach((s, i) => ctx.fillText(s, 120, kartUst + 190 + i * 74));

  // Answer bubbles A–E, none filled: the viewer has to "mark" it themselves.
  ctx.fillStyle = "#6B6466";
  ctx.font = `500 34px ${font}`;
  ctx.fillText("Cevabını kodla:", 120, kartUst + kartYuk - 130);
  ["A", "B", "C", "D", "E"].forEach((h, i) => baloncuk(ctx, 160 + i * 150, kartUst + kartYuk - 60, 40, h, false));

  // Footer
  const alt = kartUst + kartYuk + 150;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = MUREKKEP;
  ctx.font = `700 50px ${font}`;
  ctx.fillText("Cevap ve anlatımlar Knowledge’da 👇", 90, alt);
  ctx.fillStyle = PEMBE;
  ctx.font = `600 40px ${font}`;
  ctx.fillText(link.replace(/^https?:\/\//, ""), 90, alt + 70);
  ctx.fillStyle = "#6B6466";
  ctx.font = `500 38px ${font}`;
  ctx.fillText(ETIKET, 90, alt + 140);

  return new Promise((resolve, reject) =>
    tuval.toBlob((b) => (b ? resolve(b) : reject(new Error("Görsel oluşturulamadı."))), "image/png")
  );
}
