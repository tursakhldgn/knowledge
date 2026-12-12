import type { FormEvent } from "react";
import type { Kisi } from "./tipler";

export default function SikayetPenceresi({ secilenKisi, kapat, dmSikayetGonder, sikayetNedeni, setSikayetNedeni, sikayetAciklama, setSikayetAciklama, sikayetBilgisi, sikayetGonderiliyor }: {
  secilenKisi: Kisi;
  kapat: () => void;
  dmSikayetGonder: (e: FormEvent<HTMLFormElement>) => unknown;
  sikayetNedeni: string;
  setSikayetNedeni: (v: string) => void;
  sikayetAciklama: string;
  setSikayetAciklama: (v: string) => void;
  sikayetBilgisi: string;
  sikayetGonderiliyor: boolean;
}) {
  return (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/75 p-4"
          onMouseDown={(e) => { if (e.target === e.currentTarget) kapat(); }}
        >
          <section role="dialog" aria-modal="true" aria-labelledby="dm-sikayet-baslik" className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl sm:p-6">
            <h2 id="dm-sikayet-baslik" className="text-xl font-semibold text-white">Mesajı şikâyet et</h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">@{secilenKisi.takma_ad} tarafından gönderilen mesajı neden bildirdiğini seç. Şikâyet edince seçtiğin mesajın içeriği inceleme için moderasyon ekibiyle paylaşılır.</p>
            <form onSubmit={dmSikayetGonder} className="mt-5 space-y-4">
              <label className="block text-sm font-medium text-slate-200">
                Şikâyet nedeni
                <select value={sikayetNedeni} onChange={(e) => setSikayetNedeni(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-600 bg-slate-950 px-3 py-3 text-sm text-white outline-none focus:border-cyan-400">
                  <option value="spam">Spam veya istenmeyen içerik</option>
                  <option value="taciz">Taciz veya zorbalık</option>
                  <option value="tehdit">Tehdit</option>
                  <option value="uygunsuz">Uygunsuz içerik</option>
                  <option value="diger">Diğer</option>
                </select>
              </label>
              <label className="block text-sm font-medium text-slate-200">
                Açıklama <span className="font-normal text-slate-500">(isteğe bağlı)</span>
                <textarea value={sikayetAciklama} onChange={(e) => setSikayetAciklama(e.target.value)} maxLength={500} rows={3} className="mt-2 w-full rounded-xl border border-slate-600 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-400" placeholder="Kısaca açıklayabilirsin…" />
              </label>
              {sikayetBilgisi && <p role="status" className="text-sm text-cyan-200">{sikayetBilgisi}</p>}
              <div className="flex justify-end gap-2 pt-1">
                {sikayetBilgisi === "Şikâyetin moderasyon için iletildi." ? (
                  <button type="button" onClick={() => kapat()} className="min-h-10 rounded-full bg-blue-600 px-4 text-sm font-semibold text-on-accent hover:bg-cyan-600">Kapat</button>
                ) : <>
                  <button type="button" onClick={() => kapat()} className="min-h-10 rounded-full px-4 text-sm text-slate-300 hover:bg-white/5">Vazgeç</button>
                  <button type="submit" disabled={sikayetGonderiliyor} className="min-h-10 rounded-full bg-rose-600 px-4 text-sm font-semibold text-on-accent hover:bg-rose-500 disabled:opacity-50">{sikayetGonderiliyor ? "Gönderiliyor…" : "Şikâyeti gönder"}</button>
                </>}
              </div>
            </form>
          </section>
        </div>
  );
}
