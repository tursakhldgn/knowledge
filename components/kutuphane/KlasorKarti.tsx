import { FiFolder, FiFolderPlus, FiMoreHorizontal } from "react-icons/fi";
import type { Dosya } from "@/lib/kutuphane/depo";
import { dersRengi, TUR_AILELERI } from "./ortak";

export default function KlasorKarti({ ad, dosyalar, onAc, onMenu }: {
  ad: string; dosyalar: Dosya[]; onAc: () => void; onMenu: () => void;
}) {
  const renk = dersRengi(ad);
  const turler = TUR_AILELERI.filter((t) => dosyalar.some((d) => t.uyar(d.uzanti)));
  return (
    <li className="relative min-w-0">
      <button type="button" onClick={onAc} className="group flex h-full w-full flex-col text-left">
        {/* Folder tab */}
        <span aria-hidden="true" className={`ml-4 h-2.5 w-14 rounded-t-xl ${renk.zemin}`} />
        <span className={`flex min-h-28 w-full flex-1 flex-col justify-between gap-2 rounded-3xl p-3.5 sm:min-h-32 sm:gap-3 sm:p-4 transition group-hover:-translate-y-0.5 group-hover:shadow-lg motion-reduce:transform-none ${renk.zemin}`}>
          <span aria-hidden="true" className={`flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-900 shadow-sm ${renk.yazi}`}>
            <FiFolder className="h-5 w-5" />
          </span>
          <span className="block">
            <span className="line-clamp-2 text-base font-semibold leading-snug [overflow-wrap:anywhere]">{ad}</span>
            <span className="mt-0.5 flex items-center justify-between gap-2 text-sm text-slate-400">
              <span><strong className={`font-bold ${renk.yazi}`}>{dosyalar.length}</strong> dosya</span>
              <span aria-hidden="true" className="flex gap-1">
                {turler.map((t) => <span key={t.ad} className={`h-2 w-2 rounded-full ${t.renk}`} />)}
              </span>
            </span>
          </span>
        </span>
      </button>
      <button type="button" aria-label={`${ad} klasörü için işlemler`} aria-haspopup="dialog" onClick={onMenu}
        className="absolute right-2 top-4 flex h-11 w-11 items-center justify-center rounded-full text-slate-400 hover:bg-white/10 hover:text-slate-100">
        <FiMoreHorizontal aria-hidden="true" className="h-5 w-5" />
      </button>
    </li>
  );
}

export function YeniKlasorKarti({ onClick }: { onClick: () => void }) {
  return (
    <li className="flex min-w-0 flex-col pt-2.5">
      <button type="button" onClick={onClick} className="flex min-h-28 w-full flex-1 flex-col items-center sm:min-h-32 justify-center gap-2 rounded-3xl border-2 border-dashed border-white/10 text-sm font-semibold text-slate-400 transition hover:border-cyan-300 hover:text-cyan-300">
        <FiFolderPlus aria-hidden="true" className="h-6 w-6" /> Yeni klasör
      </button>
    </li>
  );
}
