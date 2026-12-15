"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "@/lib/kutuphane/pdf-okuyucu";

const EN_BUYUK_PIKSEL = 2600; // a phone runs out of memory on larger canvases

// One PDF page on a canvas. It is drawn only while it is near the screen and released when it is far
// away, so a long PDF never holds every page in memory at once.
export default function PdfSayfasi({ doc, no, genislik, cozunurluk, oran1 }: {
  doc: PDFDocumentProxy; no: number;
  genislik: number; // width on screen, in CSS pixels (follows pinch live)
  cozunurluk: number; // width the bitmap is drawn at (settles after zooming stops)
  oran1: number; // height / width guess until the page itself is read
}) {
  const kutu = useRef<HTMLDivElement>(null);
  const tuval = useRef<HTMLCanvasElement>(null);
  const [yakin, setYakin] = useState(false);
  const [oran, setOran] = useState(oran1);

  useEffect(() => {
    const el = kutu.current!;
    const g = new IntersectionObserver(([e]) => setYakin(e.isIntersecting), { rootMargin: "120% 0px" });
    g.observe(el);
    return () => g.disconnect();
  }, []);

  useEffect(() => {
    const c = tuval.current!;
    if (!yakin) { c.width = c.height = 0; return; }
    let bitti = false;
    let gorev: { cancel: () => void; promise: Promise<unknown> } | null = null;
    void (async () => {
      try {
        const sayfa = await doc.getPage(no);
        const w1 = sayfa.getViewport({ scale: 1 });
        if (bitti) return;
        setOran(w1.height / w1.width);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const olcek = Math.min((cozunurluk * dpr) / w1.width, EN_BUYUK_PIKSEL / Math.max(w1.width, w1.height));
        const vp = sayfa.getViewport({ scale: olcek });
        // Draw on a spare canvas and copy it over, so the old bitmap stays until the new one is ready.
        const yedek = document.createElement("canvas");
        yedek.width = Math.floor(vp.width);
        yedek.height = Math.floor(vp.height);
        gorev = sayfa.render({ canvas: yedek, canvasContext: yedek.getContext("2d")!, viewport: vp });
        await gorev.promise;
        if (bitti) return;
        c.width = yedek.width;
        c.height = yedek.height;
        c.getContext("2d")!.drawImage(yedek, 0, 0);
      } catch { /* cancelled, or the page could not be drawn */ }
    })();
    return () => { bitti = true; gorev?.cancel(); };
  }, [doc, no, yakin, cozunurluk]);

  return (
    <div ref={kutu} className="relative shrink-0 overflow-hidden rounded-md bg-white shadow-md" style={{ width: genislik, aspectRatio: `1 / ${oran}` }}>
      <canvas ref={tuval} aria-label={`Sayfa ${no}`} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
