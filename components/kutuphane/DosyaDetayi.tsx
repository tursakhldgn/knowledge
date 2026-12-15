"use client";

import { useEffect, useState, type ReactNode } from "react";
import { FiDownload, FiMaximize2, FiStar, FiTrash2 } from "react-icons/fi";
import type { Dosya } from "@/lib/kutuphane/depo";
import { pdfKapat, pdfYukle, type PDFDocumentProxy } from "@/lib/kutuphane/pdf-okuyucu";
import Onizleme from "./Onizleme";
import Panel from "./Panel";
import PdfSayfasi from "./PdfSayfasi";
import { boyut, girdi, gorselMi, tarih } from "./ortak";

const eylem = "flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl bg-white/5 px-2 text-xs font-semibold transition hover:bg-white/10";
const etiketSinifi = "flex flex-col gap-1.5 text-xs font-semibold text-slate-400";

export default function DosyaDetayi({ d, url, kategoriler, klasorler, onKapat, onDegistir, onIndir, onSil, children }: {
  d: Dosya; url: string; kategoriler: string[]; klasorler: string[];
  onKapat: () => void; onDegistir: (fark: Partial<Dosya>) => void; onIndir: () => void; onSil: () => void;
  children?: ReactNode;
}) {
  const [tamEkran, setTamEkran] = useState(false);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [pdfHata, setPdfHata] = useState(false);
  const pdfMi = d.uzanti === "pdf";

  // The PDF is read once; the small preview here and the full screen view share it.
  useEffect(() => {
    if (!pdfMi) return;
    let iptal = false;
    let acilan: PDFDocumentProxy | null = null;
    pdfYukle(d.icerik).then((p) => { if (iptal) pdfKapat(p); else { acilan = p; setPdf(p); } }, () => { if (!iptal) setPdfHata(true); });
    return () => { iptal = true; if (acilan) pdfKapat(acilan); };
  }, [pdfMi, d.icerik]);

  const onizlemeSinifi = "group relative block w-full rounded-2xl bg-white/5 text-left";
  const tamEkranRozeti = (
    <span className="pointer-events-none absolute right-2 top-2 flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-xs font-semibold text-white">
      <FiMaximize2 aria-hidden="true" className="h-3.5 w-3.5" />Tam ekran
    </span>
  );

  return (
    <Panel baslik={d.ad} onKapat={onKapat} genis>
      <div className="flex flex-col gap-4">
        <p className="-mt-2 text-xs text-slate-400">{d.uzanti.toUpperCase()} · {boyut(d.boyut)} · {tarih(d.eklenme)}</p>

        {gorselMi(d) && (
          <button type="button" className={onizlemeSinifi} aria-label="Tam ekran önizleme" onClick={() => setTamEkran(true)}>
            {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview */}
            <img src={url} alt={d.ad} draggable={false} className="max-h-[45vh] w-full rounded-2xl object-contain" />
            {tamEkranRozeti}
          </button>
        )}
        {pdfMi && (
          <button type="button" className={`${onizlemeSinifi} flex min-h-40 items-center justify-center overflow-hidden py-4`} aria-label="PDF'i tam ekran aç" onClick={() => setTamEkran(true)}>
            {pdf ? <PdfSayfasi doc={pdf} no={1} genislik={280} cozunurluk={280} oran1={1.414} />
              : <span className="text-sm text-slate-400">{pdfHata ? "PDF önizlenemedi. Açmak için dokun." : "PDF hazırlanıyor…"}</span>}
            {tamEkranRozeti}
            {pdf && pdf.numPages > 1 && <span className="absolute bottom-2 left-2 rounded-full bg-black/60 px-3 py-1 text-xs font-semibold text-white">{pdf.numPages} sayfa</span>}
          </button>
        )}
        {d.metin && !pdfMi && (
          <button type="button" className={onizlemeSinifi} aria-label="Tam ekran önizleme" onClick={() => setTamEkran(true)}>
            <pre className="max-h-[40vh] overflow-hidden whitespace-pre-wrap rounded-2xl bg-slate-950 p-4 text-sm [overflow-wrap:anywhere]">{d.metin.slice(0, 5_000)}</pre>
            {tamEkranRozeti}
          </button>
        )}
        {!gorselMi(d) && !pdfMi && !d.metin && (
          <p className="rounded-2xl bg-slate-950 p-4 text-sm text-slate-400">Bu dosya burada önizlenemiyor. Açmak için indir.</p>
        )}

        <div className="grid grid-cols-3 gap-2">
          <button type="button" className={eylem} aria-pressed={d.favori} onClick={() => onDegistir({ favori: !d.favori })}>
            <FiStar aria-hidden="true" className={`h-5 w-5 ${d.favori ? "fill-current text-amber-500" : ""}`} />
            {d.favori ? "Favoriden çıkar" : "Favorile"}
          </button>
          <button type="button" className={eylem} onClick={onIndir}><FiDownload aria-hidden="true" className="h-5 w-5" />İndir</button>
          <button type="button" className={`${eylem} text-red-400`} onClick={onSil}><FiTrash2 aria-hidden="true" className="h-5 w-5" />Sil</button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className={etiketSinifi}>Kategori (yenisini yazabilirsin)
            <input key={d.kategori} className={girdi} list="kategoriler" defaultValue={d.kategori}
              onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== d.kategori) onDegistir({ kategori: v }); }} />
            <datalist id="kategoriler">{kategoriler.map((k) => <option key={k} value={k} />)}</datalist>
          </label>
          <label className={etiketSinifi}>Klasör
            <select className={girdi} value={d.klasor} onChange={(e) => onDegistir({ klasor: e.target.value })}>
              <option value="">Klasörsüz</option>
              {klasorler.map((k) => <option key={k}>{k}</option>)}
            </select>
          </label>
          <label className={`${etiketSinifi} sm:col-span-2`}>Etiketler (virgülle ayır)
            <input className={girdi} defaultValue={d.etiketler.join(", ")}
              onBlur={(e) => {
                const etiketler = e.target.value.split(",").map((x) => x.trim()).filter(Boolean);
                if (etiketler.join("\n") !== d.etiketler.join("\n")) onDegistir({ etiketler });
              }} />
          </label>
        </div>
        <button type="button" disabled className="min-h-11 rounded-2xl text-sm text-slate-500">KAI ile incele (Yakında)</button>
        {children}
      </div>
      {tamEkran && <Onizleme d={d} url={url} pdf={pdf} pdfHata={pdfHata} onKapat={() => setTamEkran(false)} onIndir={onIndir} />}
    </Panel>
  );
}
