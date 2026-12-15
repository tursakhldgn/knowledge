// Reads PDFs on the device with pdf.js. The browser's own PDF viewer is not reliable inside a page
// (phones show one page or nothing), so pages are drawn onto canvases instead. pdf.js is only
// downloaded when a PDF is opened. The legacy build is used so older phones keep working.
import type { PDFDocumentProxy } from "pdfjs-dist";

export type { PDFDocumentProxy };

export async function pdfYukle(kaynak: Blob): Promise<PDFDocumentProxy> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
  }
  return pdfjs.getDocument({ data: new Uint8Array(await kaynak.arrayBuffer()) }).promise;
}

// Frees the worker and the memory of a document that is no longer shown.
export const pdfKapat = (doc: PDFDocumentProxy) => { void doc.loadingTask.destroy(); };
