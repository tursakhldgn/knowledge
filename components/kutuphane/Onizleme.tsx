"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { FiDownload, FiExternalLink, FiLoader, FiX, FiZoomIn, FiZoomOut } from "react-icons/fi";
import type { Dosya } from "@/lib/kutuphane/depo";
import type { PDFDocumentProxy } from "@/lib/kutuphane/pdf-okuyucu";
import PdfSayfasi from "./PdfSayfasi";
import { gorselMi } from "./ortak";

const EN_AZ = 1;
const EN_COK = 4;
const sinirla = (z: number) => Math.min(EN_COK, Math.max(EN_AZ, z));
const dugme = "flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-200 hover:bg-white/10 disabled:opacity-30";

// Full screen preview of a file: images and PDFs can be zoomed with the buttons or by pinching.
export default function Onizleme({ d, url, pdf, pdfHata, onKapat, onIndir }: {
  d: Dosya; url: string; pdf: PDFDocumentProxy | null; pdfHata: boolean; onKapat: () => void; onIndir: () => void;
}) {
  const kutu = useRef<HTMLDialogElement>(null);
  const kaydirma = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [oturdu, setOturdu] = useState(1); // zoom once it stops changing; bitmaps are redrawn at this size
  const [alan, setAlan] = useState({ g: 0, y: 0 });
  const [dogal, setDogal] = useState<{ w: number; h: number } | null>(null);
  const [oran1, setOran1] = useState(1.414);
  const oncekiZoom = useRef(1);
  const zoomRef = useRef(1);
  useEffect(() => { zoomRef.current = zoom; }, [zoom]);

  const resim = gorselMi(d);
  const pdfMi = d.uzanti === "pdf";
  const yakinlasabilir = resim || pdfMi;

  useEffect(() => {
    const el = kutu.current!;
    if (!el.open) el.showModal();
    return () => el.close();
  }, []);

  useEffect(() => {
    const el = kaydirma.current!;
    const olc = () => setAlan({ g: el.clientWidth, y: el.clientHeight });
    olc();
    const g = new ResizeObserver(olc);
    g.observe(el);
    return () => g.disconnect();
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setOturdu(zoom), 200);
    return () => clearTimeout(t);
  }, [zoom]);

  useEffect(() => {
    if (!pdf) return;
    void pdf.getPage(1).then((s) => { const v = s.getViewport({ scale: 1 }); setOran1(v.height / v.width); });
  }, [pdf]);

  // Pinch with two fingers. The page's own pinch zoom is switched off, so this is the only one.
  useEffect(() => {
    const el = kaydirma.current!;
    if (!yakinlasabilir) return;
    let baslangic: { mesafe: number; zoom: number } | null = null;
    const mesafe = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const basla = (e: TouchEvent) => { if (e.touches.length === 2) baslangic = { mesafe: mesafe(e.touches), zoom: zoomRef.current }; };
    const hareket = (e: TouchEvent) => { if (baslangic && e.touches.length === 2) setZoom(sinirla((baslangic.zoom * mesafe(e.touches)) / baslangic.mesafe)); };
    const bitir = (e: TouchEvent) => { if (e.touches.length < 2) baslangic = null; };
    el.addEventListener("touchstart", basla, { passive: true });
    el.addEventListener("touchmove", hareket, { passive: true });
    el.addEventListener("touchend", bitir, { passive: true });
    el.addEventListener("touchcancel", bitir, { passive: true });
    return () => {
      el.removeEventListener("touchstart", basla);
      el.removeEventListener("touchmove", hareket);
      el.removeEventListener("touchend", bitir);
      el.removeEventListener("touchcancel", bitir);
    };
  }, [yakinlasabilir]);

  // Keep whatever is in the middle of the screen in the middle while zooming.
  useLayoutEffect(() => {
    const el = kaydirma.current!;
    const oran = zoom / oncekiZoom.current;
    oncekiZoom.current = zoom;
    if (oran === 1) return;
    el.scrollLeft = (el.scrollLeft + el.clientWidth / 2) * oran - el.clientWidth / 2;
    el.scrollTop = (el.scrollTop + el.clientHeight / 2) * oran - el.clientHeight / 2;
  }, [zoom]);

  const genislikAlan = Math.min(900, Math.max(0, alan.g - 24)); // pages do not grow past 900px on wide screens
  // An image fits the screen at 100%; a PDF page fits the width.
  const resimGenisligi = dogal && alan.g ? Math.min(alan.g / dogal.w, alan.y / dogal.h) * dogal.w * zoom : 0;
  const sayfaGenisligi = genislikAlan * zoom;

  return (
    <dialog ref={kutu} aria-label={`${d.ad} önizleme`}
      onCancel={(e) => { e.preventDefault(); onKapat(); }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-dvw max-w-none overflow-hidden bg-slate-950 p-0 text-slate-100 backdrop:bg-black">
      <div className="flex h-full flex-col">
        <div className="flex items-center gap-1 border-b border-white/10 bg-slate-900 pb-1.5 pl-4 pr-2 pt-[calc(env(safe-area-inset-top)+0.375rem)]">
          <h2 className="min-w-0 flex-1 truncate text-sm font-semibold">{d.ad}</h2>
          {yakinlasabilir && (
            <>
              <button type="button" aria-label="Uzaklaştır" className={dugme} disabled={zoom <= EN_AZ} onClick={() => setZoom((z) => sinirla(z / 1.25))}><FiZoomOut aria-hidden="true" className="h-5 w-5" /></button>
              <button type="button" aria-label="Boyutu sıfırla" className="min-w-12 rounded-full px-1 text-xs font-semibold tabular-nums text-slate-300 hover:bg-white/10" onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
              <button type="button" aria-label="Yakınlaştır" className={dugme} disabled={zoom >= EN_COK} onClick={() => setZoom((z) => sinirla(z * 1.25))}><FiZoomIn aria-hidden="true" className="h-5 w-5" /></button>
            </>
          )}
          <button type="button" aria-label="İndir" className={dugme} onClick={onIndir}><FiDownload aria-hidden="true" className="h-5 w-5" /></button>
          <button type="button" aria-label="Kapat" className={dugme} onClick={onKapat}><FiX aria-hidden="true" className="h-5 w-5" /></button>
        </div>

        <div ref={kaydirma} className="min-h-0 flex-1 touch-pan-x touch-pan-y overflow-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">
          {resim && (
            <div className="flex min-h-full w-max min-w-full items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview */}
              <img src={url} alt={d.ad} draggable={false}
                onLoad={(e) => setDogal({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
                className="block max-w-none" style={resimGenisligi ? { width: resimGenisligi, height: "auto" } : { maxWidth: "100%", maxHeight: "100%" }} />
            </div>
          )}

          {pdfMi && pdf && alan.g > 0 && (
            <div className="flex w-max min-w-full flex-col items-center gap-3 p-3">
              {Array.from({ length: pdf.numPages }, (_, i) => (
                <PdfSayfasi key={i} doc={pdf} no={i + 1} genislik={sayfaGenisligi} cozunurluk={genislikAlan * oturdu} oran1={oran1} />
              ))}
            </div>
          )}
          {pdfMi && !pdf && !pdfHata && (
            <p className="flex h-full items-center justify-center gap-2 text-sm text-slate-400"><FiLoader aria-hidden="true" className="animate-spin" />PDF açılıyor…</p>
          )}
          {pdfMi && pdfHata && (
            <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center text-sm text-slate-300">
              <p>Bu PDF burada gösterilemedi. Yeni sekmede açmayı ya da indirmeyi dene.</p>
              <a href={url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-2xl bg-white/10 px-4 font-semibold"><FiExternalLink aria-hidden="true" />Yeni sekmede aç</a>
            </div>
          )}

          {!resim && !pdfMi && d.metin && (
            <pre className="mx-auto max-w-3xl whitespace-pre-wrap p-4 text-sm leading-6 [overflow-wrap:anywhere]">{d.metin.slice(0, 200_000)}</pre>
          )}
          {!resim && !pdfMi && !d.metin && (
            <p className="flex h-full items-center justify-center px-6 text-center text-sm text-slate-400">Bu dosya burada önizlenemiyor. Açmak için indir.</p>
          )}
        </div>
      </div>
    </dialog>
  );
}
