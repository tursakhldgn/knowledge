import { FiCheck, FiMoreHorizontal, FiStar } from "react-icons/fi";
import type { Dosya } from "@/lib/kutuphane/depo";
import { boyut, dersRengi, DosyaSimgesi, tarih, turAilesi } from "./ortak";

// Desktop column template, shared by the header and the rows.
const sutunlar = "xl:grid-cols-[minmax(0,1fr)_minmax(0,11rem)_6rem_5rem_6rem]";
const simgeDugme = "relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition hover:bg-white/5";

export default function DosyaListesi({ dosyalar, onAc, onMenu, onFavori, secim }: {
  dosyalar: Dosya[]; onAc: (d: Dosya) => void; onMenu: (d: Dosya) => void; onFavori: (d: Dosya) => void;
  secim?: Set<string> | null; // not null = selection mode
}) {
  return (
    <div className="xl:overflow-hidden xl:rounded-3xl xl:border xl:border-white/5 xl:bg-slate-900 xl:shadow-sm">
      <div aria-hidden="true" className={`hidden gap-4 border-b border-white/5 px-5 py-3 text-xs font-semibold text-slate-500 xl:grid ${sutunlar}`}>
        <span>Dosya adı</span><span>Ders</span><span>Eklenme</span><span>Boyut</span><span />
      </div>
      <ul className="flex flex-col gap-2.5 xl:gap-0 xl:divide-y xl:divide-white/5">
        {dosyalar.map((d) => {
          const renk = dersRengi(d.kategori);
          const secili = secim?.has(d.id) ?? false;
          const bos = d.kategori === "Kategorilendirilmemiş" || d.kategori === "Diğer";
          return (
            // The name button stretches over the whole row, so any empty spot opens the file.
            <li key={d.id} className={`relative flex items-center gap-1 p-3 hover:bg-white/5 ${secili ? "ring-2 ring-cyan-300 ring-inset" : ""} max-xl:rounded-3xl max-xl:border max-xl:border-white/5 max-xl:bg-slate-900 max-xl:shadow-sm xl:grid xl:gap-4 xl:px-5 ${sutunlar}`}>
              <div className="flex min-w-0 flex-1 items-center gap-3.5">
                {secim && (
                  <span aria-hidden="true" className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${secili ? "border-cyan-300 bg-cyan-300 text-slate-950" : "border-slate-500"}`}>
                    {secili && <FiCheck className="h-4 w-4" strokeWidth={3} />}
                  </span>
                )}
                <DosyaSimgesi dosya={d} />
                <div className="min-w-0 flex-1">
                  <button type="button" aria-pressed={secim ? secili : undefined} onClick={() => onAc(d)} className="block w-full text-left after:absolute after:inset-0">
                    <span className="line-clamp-2 text-[15px] font-semibold leading-snug [overflow-wrap:anywhere]">{d.ad}</span>
                  </button>
                  <p className="mt-1 hidden truncate text-xs text-slate-500 xl:block">
                    {turAilesi(d.uzanti).ad}{d.etiketler.length > 0 && ` · ${d.etiketler.map((e) => `#${e}`).join(" ")}`}
                  </p>
                  <p className="mt-1.5 flex min-w-0 items-center gap-2 text-xs text-slate-500 xl:hidden">
                    {!bos && <span className={`min-w-0 truncate rounded-full px-2 py-0.5 font-semibold ${renk.zemin} ${renk.yazi}`}>{d.kategori}</span>}
                    <span className="shrink-0">{tarih(d.eklenme)} · {boyut(d.boyut)}</span>
                    {d.favori && <FiStar role="img" aria-label="Favori" className="shrink-0 fill-current text-amber-500" />}
                  </p>
                </div>
              </div>
              <span className="hidden min-w-0 xl:block">
                {bos ? <span className="text-sm text-slate-500">—</span>
                  : <span className={`inline-block max-w-full truncate rounded-full px-3 py-1 text-xs font-semibold ${renk.zemin} ${renk.yazi}`}>{d.kategori}</span>}
              </span>
              <span className="hidden text-sm text-slate-400 xl:block">{tarih(d.eklenme)}</span>
              <span className="hidden text-sm tabular-nums text-slate-400 xl:block">{boyut(d.boyut)}</span>
              <span className={`flex justify-end ${secim ? "invisible" : ""}`} aria-hidden={secim ? true : undefined}>
                <button type="button" aria-pressed={d.favori} aria-label={`${d.ad} favori`} onClick={() => onFavori(d)}
                  className={`${simgeDugme} max-xl:hidden ${d.favori ? "text-amber-500" : "text-slate-500"}`}>
                  <FiStar aria-hidden="true" className={`h-4 w-4 ${d.favori ? "fill-current" : ""}`} />
                </button>
                <button type="button" aria-label={`${d.ad} için işlemler`} aria-haspopup="dialog" onClick={() => onMenu(d)} className={`${simgeDugme} text-slate-400`}>
                  <FiMoreHorizontal aria-hidden="true" className="h-5 w-5" />
                </button>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
