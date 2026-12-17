import Link from "next/link";
import { FiCheck, FiLock } from "react-icons/fi";
import { SORU_SABLONLARI, type SoruSablonu } from "@/lib/soru-sablonlari";

export default function SoruSablonuSecici({
  value,
  onChange,
  destekci,
  baslik = "Sorunun arka planı",
}: {
  value: SoruSablonu | "";
  onChange: (value: SoruSablonu | "") => void;
  destekci: boolean;
  baslik?: string;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="text-sm font-semibold text-slate-100">{baslik}</legend>
      <p className="mt-1 text-xs leading-5 text-slate-400">Her soruna ayrı görünüm seçebilirsin. Şablonlar yalnızca Destekçi üyeliğinde kullanılabilir.</p>
      {!destekci ? (
        <div className="mt-3 grid grid-cols-3 gap-2">
          {SORU_SABLONLARI.map((sablon) => (
            <div key={sablon.id} className="relative aspect-[4/3] overflow-hidden rounded-xl border border-white/10 bg-slate-900">
              <span className="absolute inset-0 bg-cover bg-center opacity-60" style={{ backgroundImage: `url("${sablon.gorsel}")` }} />
              <span className="absolute inset-0 flex items-center justify-center bg-slate-950/45 text-white"><FiLock aria-hidden="true" /></span>
              <span className="absolute inset-x-1 bottom-1 truncate text-center text-[10px] font-semibold text-white">{sablon.ad}</span>
            </div>
          ))}
          <Link href="/abonelik" className="col-span-3 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-amber-200/30 bg-amber-200/10 px-4 text-sm font-semibold text-amber-100 hover:bg-amber-200/15">
            <FiLock aria-hidden="true" /> Altı şablonun kilidini aç
          </Link>
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-3 gap-2">
          <button type="button" aria-pressed={!value} onClick={() => onChange("")} className={`relative flex aspect-[4/3] items-center justify-center rounded-xl border bg-slate-900 text-xs font-medium text-slate-300 ${!value ? "border-cyan-200 ring-2 ring-cyan-200/30" : "border-white/10 hover:border-white/30"}`}>
            Sade
            {!value && <FiCheck aria-hidden="true" className="absolute right-2 top-2 text-cyan-200" />}
          </button>
          {SORU_SABLONLARI.map((sablon) => {
            const secili = value === sablon.id;
            return (
              <button key={sablon.id} type="button" aria-pressed={secili} onClick={() => onChange(sablon.id)} className={`relative aspect-[4/3] overflow-hidden rounded-xl border bg-slate-900 text-left ${secili ? "border-cyan-200 ring-2 ring-cyan-200/30" : "border-white/10 hover:border-white/30"}`}>
                <span className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url("${sablon.gorsel}")` }} />
                <span className="absolute inset-x-0 bottom-0 truncate bg-slate-950/70 px-1.5 py-1 text-center text-[10px] font-semibold text-white">{sablon.ad}</span>
                {secili && <FiCheck aria-hidden="true" className="absolute right-1.5 top-1.5 rounded-full bg-cyan-200 p-0.5 text-slate-950" />}
              </button>
            );
          })}
        </div>
      )}
    </fieldset>
  );
}
