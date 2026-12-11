"use client";

import { DERSLER, DERS_LISTESI } from "@/lib/dersler";

const kutu = "w-full rounded-xl border border-slate-700 bg-slate-950/70 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 outline-none transition focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20";

type Props = {
  arama: string;
  setArama: (deger: string) => void;
  filtrelerAcik: boolean;
  setFiltrelerAcik: (deger: boolean | ((onceki: boolean) => boolean)) => void;
  filtreDers: string;
  setFiltreDers: (deger: string) => void;
  filtreKonu: string;
  setFiltreKonu: (deger: string) => void;
  filtreDurum: string;
  setFiltreDurum: (deger: string) => void;
  sirala: string;
  setSirala: (deger: string) => void;
  filtreZaman: string;
  setFiltreZaman: (deger: string) => void;
};

export default function SoruFiltreleri(props: Props) {
  return (
    <section className="col-span-full flex min-w-0 flex-col gap-3 rounded-2xl border border-white/10 bg-slate-900/75 p-4 shadow-lg shadow-black/10 sm:p-5">
      <div className="mb-1">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-cyan-300">Keşfet</p>
        <h2 className="mt-1 text-lg font-semibold">Sorulara göz at</h2>
      </div>
      <input className={kutu} placeholder="Ders, soru veya konu ara" value={props.arama} onChange={(e) => props.setArama(e.target.value)} aria-label="Keşfette ara" />
      <button type="button" onClick={() => props.setFiltrelerAcik((acik) => !acik)} aria-expanded={props.filtrelerAcik} className="self-start rounded-xl border border-white/10 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-white/5">
        Filtrele {props.filtrelerAcik ? "−" : "+"}
      </button>
      {props.filtrelerAcik && <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        <select className={kutu} value={props.filtreDers} onChange={(e) => { props.setFiltreDers(e.target.value); props.setFiltreKonu(""); }} aria-label="Derse göre filtrele">
          <option value="">Tüm dersler</option>
          {DERS_LISTESI.map((ders) => <option key={ders}>{ders}</option>)}
        </select>
        {props.filtreDers && <select className={kutu} value={props.filtreKonu} onChange={(e) => props.setFiltreKonu(e.target.value)} aria-label="Konuya göre filtrele">
          <option value="">Tüm konular</option>
          {DERSLER[props.filtreDers].map((konu) => <option key={konu}>{konu}</option>)}
        </select>}
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          <select className={kutu} value={props.filtreDurum} onChange={(e) => props.setFiltreDurum(e.target.value)} aria-label="Yanıt durumuna göre filtrele">
            <option value="hepsi">Tüm sorular</option><option value="cevapli">Yanıtı olanlar</option><option value="cevapsiz">Yanıtsız sorular</option>
          </select>
          <select className={kutu} value={props.sirala} onChange={(e) => props.setSirala(e.target.value)} aria-label="Soruları sırala">
            <option value="yeni">En yeni</option><option value="oy">En çok faydalı oy</option><option value="anlatim">En çok anlatım</option>
          </select>
        </div>
        <select className={kutu} value={props.filtreZaman} onChange={(e) => props.setFiltreZaman(e.target.value)} aria-label="Yayın zamanına göre filtrele">
          <option value="">Her zaman</option><option value="gun">Son 24 saat</option><option value="hafta">Son 7 gün</option><option value="ay">Son 30 gün</option>
        </select>
      </div>}
    </section>
  );
}
