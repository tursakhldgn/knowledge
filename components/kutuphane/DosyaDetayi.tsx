"use client";

import type { ReactNode } from "react";
import { FiDownload, FiStar, FiTrash2 } from "react-icons/fi";
import type { Dosya } from "@/lib/kutuphane/depo";
import Panel from "./Panel";
import { boyut, girdi, gorselMi, tarih } from "./ortak";

const eylem = "flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl bg-white/5 px-2 text-xs font-semibold transition hover:bg-white/10";
const etiketSinifi = "flex flex-col gap-1.5 text-xs font-semibold text-slate-400";

export default function DosyaDetayi({ d, url, kategoriler, klasorler, onKapat, onDegistir, onIndir, onSil, children }: {
  d: Dosya; url: string; kategoriler: string[]; klasorler: string[];
  onKapat: () => void; onDegistir: (fark: Partial<Dosya>) => void; onIndir: () => void; onSil: () => void;
  children?: ReactNode;
}) {
  return (
    <Panel baslik={d.ad} onKapat={onKapat} genis>
      <div className="flex flex-col gap-4">
        <p className="-mt-2 text-xs text-slate-400">{d.uzanti.toUpperCase()} · {boyut(d.boyut)} · {tarih(d.eklenme)}</p>

        {gorselMi(d) && (
          // eslint-disable-next-line @next/next/no-img-element -- local blob preview
          <img src={url} alt={d.ad} className="max-h-[45vh] w-full rounded-2xl bg-white/5 object-contain" />
        )}
        {d.uzanti === "pdf" && <iframe src={url} title={d.ad} className="h-[45vh] w-full rounded-2xl bg-[#fff]" />}
        {d.metin && <pre className="max-h-[40vh] overflow-auto whitespace-pre-wrap rounded-2xl bg-slate-950 p-4 text-sm [overflow-wrap:anywhere]">{d.metin.slice(0, 20_000)}</pre>}
        {!gorselMi(d) && d.uzanti !== "pdf" && !d.metin && (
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
    </Panel>
  );
}
