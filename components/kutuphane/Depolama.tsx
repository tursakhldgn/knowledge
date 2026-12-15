import type { Dosya } from "@/lib/kutuphane/depo";
import { boyut, TUR_AILELERI, yuzey } from "./ortak";

// Shows what the library is made of, and in plain words whether the device is running out of room.
export default function Depolama({ dosyalar, doluluk }: { dosyalar: Dosya[]; doluluk: number | null }) {
  const toplam = dosyalar.reduce((t, d) => t + d.boyut, 0);
  const paylar = TUR_AILELERI
    .map((t) => ({ ...t, boyut: dosyalar.filter((d) => t.uyar(d.uzanti)).reduce((x, d) => x + d.boyut, 0) }))
    .filter((t) => t.boyut > 0);
  const durum = doluluk === null ? null
    : doluluk >= 0.9 ? { metin: "Depolama dolmak üzere. ZIP yedeği al.", renk: "text-red-400" }
    : doluluk >= 0.7 ? { metin: "Boş yer azalıyor.", renk: "text-amber-400" }
    : { metin: "Cihazında bol yer var.", renk: "text-slate-500" };

  return (
    <section aria-label="Depolama" className={`${yuzey} p-5`}>
      <h2 className="text-sm font-semibold text-slate-400">Depolama</h2>
      <p className="mt-1 text-2xl font-bold tracking-tight">{boyut(toplam)}</p>
      <div aria-hidden="true" className="mt-3 flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-white/5">
        {paylar.map((t) => <span key={t.ad} className={`min-w-1.5 ${t.renk}`} style={{ flexGrow: t.boyut, flexBasis: 0 }} />)}
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
        {paylar.map((t) => (
          <li key={t.ad} className="flex items-center gap-2">
            <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${t.renk}`} />
            <span className="font-medium">{t.ad}</span>
            <span className="ml-auto whitespace-nowrap text-slate-500">{boyut(t.boyut)}</span>
          </li>
        ))}
      </ul>
      {durum && <p className={`mt-3 text-xs ${durum.renk}`}>{durum.metin}</p>}
    </section>
  );
}
