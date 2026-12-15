"use client";

import { useState } from "react";
import { FiArrowDown, FiArrowUp, FiLoader } from "react-icons/fi";
import type { Dosya } from "@/lib/kutuphane/depo";
import { gorselleriPdfYap } from "@/lib/kutuphane/pdf";
import Panel from "./Panel";
import { birincilDugme, DosyaSimgesi, girdi } from "./ortak";

const tarihAdi = () => new Date().toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
// Characters that break file names on Windows, Android or in ZIP files.
const temizAd = (a: string) => a.replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ").replace(/\s+/g, " ").replace(/\.pdf$/i, "").trim().slice(0, 80);

export default function PdfOlustur({ gorseller, atlanan, onHazir, onKapat }: {
  gorseller: Dosya[]; atlanan: number; onHazir: (ad: string, pdf: Blob) => void; onKapat: () => void;
}) {
  const [sira, setSira] = useState(gorseller);
  const [ad, setAd] = useState(`Fotoğraflar ${tarihAdi()}`);
  const [biten, setBiten] = useState<number | null>(null);
  const [hata, setHata] = useState("");
  const mesgul = biten !== null;

  const tasi = (i: number, yon: -1 | 1) => setSira((o) => {
    const y = [...o];
    [y[i], y[i + yon]] = [y[i + yon], y[i]];
    return y;
  });

  const olustur = async () => {
    const temiz = temizAd(ad);
    if (!temiz) { setHata("Dosyaya bir ad ver."); return; }
    setHata("");
    setBiten(0);
    try {
      const pdf = await gorselleriPdfYap(sira.map((d) => d.icerik), setBiten);
      onHazir(`${temiz}.pdf`, pdf);
    } catch (e) {
      setHata((e as Error).message || "PDF oluşturulamadı.");
      setBiten(null);
    }
  };

  return (
    <Panel baslik={`${sira.length} fotoğraftan PDF`} onKapat={() => { if (!mesgul) onKapat(); }} genis>
      <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-400">Dosya adı
        <input className={girdi} value={ad} disabled={mesgul} onChange={(e) => setAd(e.target.value)} maxLength={80} />
      </label>

      <p className="mb-2 mt-4 text-xs font-semibold text-slate-400">Sayfa sırası</p>
      <ol className="flex max-h-[40vh] flex-col gap-1.5 overflow-y-auto">
        {sira.map((d, i) => (
          <li key={d.id} className="flex items-center gap-2 rounded-2xl bg-white/5 p-2">
            <span className="w-6 shrink-0 text-center text-sm font-bold text-slate-400">{i + 1}</span>
            <DosyaSimgesi dosya={d} />
            <span className="min-w-0 flex-1 truncate text-sm font-medium">{d.ad}</span>
            <button type="button" aria-label={`${d.ad} yukarı taşı`} disabled={mesgul || i === 0} onClick={() => tasi(i, -1)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-white/5 disabled:opacity-30"><FiArrowUp aria-hidden="true" /></button>
            <button type="button" aria-label={`${d.ad} aşağı taşı`} disabled={mesgul || i === sira.length - 1} onClick={() => tasi(i, 1)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-white/5 disabled:opacity-30"><FiArrowDown aria-hidden="true" /></button>
          </li>
        ))}
      </ol>

      {atlanan > 0 && <p className="mt-3 text-xs text-slate-400">Görsel olmayan {atlanan} dosya PDF’e eklenmeyecek.</p>}
      <p className="mt-3 text-xs text-slate-500">Orijinal fotoğraflar silinmez. PDF kütüphaneye yeni dosya olarak eklenir.</p>
      {hata && <p role="alert" className="mt-3 text-sm text-orange-400">{hata}</p>}

      <button type="button" className={`${birincilDugme} mt-4 w-full`} disabled={mesgul} onClick={() => void olustur()}>
        {mesgul ? <><FiLoader aria-hidden="true" className="animate-spin" /> Hazırlanıyor… {biten}/{sira.length}</> : "PDF oluştur"}
      </button>
    </Panel>
  );
}
