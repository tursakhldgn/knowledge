// Reads the text in photos and scanned PDFs on the device with Tesseract. The program and the
// Turkish language data come from our own site (public/ocr); the file is never uploaded.
import { pdfKapat, pdfYukle } from "./pdf-okuyucu";

export const AZAMI_OCR_SAYFASI = 8;
const KENAR = 2000; // long side in pixels: enough for book print, small enough for phones

export type Ilerleme = (sayfa: number, toplam: number) => void;

function tuvalAc(genislik: number, yukseklik: number) {
  const tuval = document.createElement("canvas");
  tuval.width = Math.round(genislik);
  tuval.height = Math.round(yukseklik);
  return tuval;
}

export async function ocrMetni(kaynak: Blob, pdfMi: boolean, ilerleme: Ilerleme, iptal: AbortSignal): Promise<string> {
  const { createWorker } = await import("tesseract.js");
  const kok = `${location.origin}/ocr`;
  // Language 1 = LSTM only, the smallest set of files.
  const isci = await createWorker("tur", 1, { workerPath: `${kok}/worker.min.js`, corePath: kok, langPath: kok, errorHandler: () => {} });
  const durdur = () => { void isci.terminate(); };
  iptal.addEventListener("abort", durdur);
  let metin = "";
  try {
    // Stopping the worker leaves a pending recognize() unanswered, so race it against the abort.
    const oku = async (tuval: HTMLCanvasElement) => {
      const sonuc = await Promise.race([
        isci.recognize(tuval),
        new Promise<never>((_, reddet) => iptal.addEventListener("abort", () => reddet(new Error("iptal")), { once: true })),
      ]);
      metin += sonuc.data.text + "\n";
      tuval.width = tuval.height = 0; // gives the memory back at once on iOS
    };
    iptal.throwIfAborted();
    if (pdfMi) {
      const doc = await pdfYukle(kaynak);
      try {
        const toplam = Math.min(doc.numPages, AZAMI_OCR_SAYFASI);
        for (let no = 1; no <= toplam; no++) {
          iptal.throwIfAborted();
          ilerleme(no, toplam);
          const sayfa = await doc.getPage(no);
          const asil = sayfa.getViewport({ scale: 1 });
          const gorunum = sayfa.getViewport({ scale: KENAR / Math.max(asil.width, asil.height) });
          const tuval = tuvalAc(gorunum.width, gorunum.height);
          await sayfa.render({ canvas: tuval, viewport: gorunum }).promise;
          await oku(tuval);
        }
      } finally {
        pdfKapat(doc);
      }
    } else {
      ilerleme(1, 1);
      const resim = await createImageBitmap(kaynak);
      const oran = Math.min(1, KENAR / Math.max(resim.width, resim.height));
      const tuval = tuvalAc(resim.width * oran, resim.height * oran);
      const cizim = tuval.getContext("2d")!;
      cizim.fillStyle = "#fff"; // transparent images would turn black
      cizim.fillRect(0, 0, tuval.width, tuval.height);
      cizim.drawImage(resim, 0, 0, tuval.width, tuval.height);
      resim.close();
      await oku(tuval);
    }
    return metin;
  } finally {
    iptal.removeEventListener("abort", durdur);
    if (!iptal.aborted) await isci.terminate();
  }
}
