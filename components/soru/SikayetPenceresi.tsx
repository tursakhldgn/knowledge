import type { FormEvent } from "react";
import { KUTU, type SikayetHedef } from "./tipler";

const SIKAYET_SEBEPLERI = ["Yanlış veya yanıltıcı bilgi", "Hakaret ya da taciz", "Spam veya reklam", "Kişisel bilgi paylaşımı", "Diğer"];

export default function SikayetPenceresi({ sikayetHedef, kapat, sikayetGonder, sikayetSebebi, setSikayetSebebi, sikayetAciklamasi, setSikayetAciklamasi, gonderiliyor }: {
  sikayetHedef: SikayetHedef;
  kapat: () => void;
  sikayetGonder: (e: FormEvent<HTMLFormElement>) => unknown;
  sikayetSebebi: string;
  setSikayetSebebi: (v: string) => void;
  sikayetAciklamasi: string;
  setSikayetAciklamasi: (v: string) => void;
  gonderiliyor: boolean;
}) {
  return (
      <div role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) kapat(); }} className="fixed inset-0 z-[90] flex items-end justify-center bg-black/70 p-3 sm:items-center sm:p-5">
        <section role="dialog" aria-modal="true" aria-labelledby="sikayet-baslik" className="w-full max-w-lg rounded-3xl border border-white/10 bg-slate-900 p-5 text-slate-100 shadow-2xl sm:p-7">
          <h2 id="sikayet-baslik" className="text-xl font-bold">{sikayetHedef.tur === "soru" ? "Soruyu bildir" : "Anlatımı bildir"}</h2>
          <p className="mt-2 text-sm leading-6 text-slate-400">Bildirim yalnızca yönetici incelemesinde kullanılır. İçerik otomatik olarak kaldırılmaz.</p>
          <form className="mt-5 grid gap-4" onSubmit={(e) => void sikayetGonder(e)}>
            <label className="grid gap-2 text-sm font-semibold">Bildirim nedeni
              <select value={sikayetSebebi} onChange={(e) => setSikayetSebebi(e.target.value)} className={KUTU}>{SIKAYET_SEBEPLERI.map((sebep) => <option key={sebep}>{sebep}</option>)}</select>
            </label>
            <label className="grid gap-2 text-sm font-semibold">Açıklama (isteğe bağlı)
              <textarea value={sikayetAciklamasi} onChange={(e) => setSikayetAciklamasi(e.target.value)} rows={3} maxLength={500} placeholder="Yöneticiye yardımcı olacak kısa bilgi" className={KUTU} />
            </label>
            <div className="flex flex-wrap justify-end gap-3">
              <button type="button" onClick={() => kapat()} className="min-h-11 rounded-xl border border-white/15 px-4 text-sm font-semibold text-slate-300">Vazgeç</button>
              <button type="submit" disabled={gonderiliyor} className="min-h-11 rounded-xl bg-rose-500 px-4 text-sm font-bold text-white disabled:opacity-50">{gonderiliyor ? "Gönderiliyor…" : "Yöneticiye gönder"}</button>
            </div>
          </form>
        </section>
      </div>
  );
}
