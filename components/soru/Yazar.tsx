import Link from "next/link";
import RozetGorseli from "@/components/RozetGorseli";
import type { AnlatimItibari, Profil } from "./tipler";

const ROZET_SIRASI = ["Yardımsever", "Katkıcı", "Açıklayıcı", "Öğretici", "Güvenilir", "Usta Anlatıcı", "Uzman", "Rehber", "Üstat", "Bilge"];

export default function Yazar({ p, itibarlar }: { p?: Profil; itibarlar: Record<string, AnlatimItibari> }) {
  const icerik = (
    <span className="flex items-center gap-2.5 text-sm font-semibold text-slate-100">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white text-sm font-bold text-slate-950 ring-2 ring-cyan-300 ring-offset-2 ring-offset-slate-950">
        {p?.avatar_url ? (
          <img src={p.avatar_url} alt="" className="h-full w-full object-cover" />
        ) : (
          (p?.takma_ad?.[0] ?? "?").toLocaleUpperCase("tr-TR")
        )}
      </span>
      {p?.takma_ad ?? "isimsiz"}
      {p?.kullanici_id && itibarlar[p.kullanici_id]?.rozet && <span title="Topluluk değerlendirmeleri ve güven eşiğine göre" className="inline-flex items-center gap-1 rounded-full border border-cyan-300/30 bg-cyan-300/10 py-0.5 pl-0.5 pr-2 text-[11px] font-semibold text-cyan-200"><RozetGorseli seviye={ROZET_SIRASI.indexOf(itibarlar[p.kullanici_id].rozet ?? "") + 1} boyut={18} />{itibarlar[p.kullanici_id].rozet}</span>}
      {p?.kullanici_id && itibarlar[p.kullanici_id]?.olumsuz_rozet && <span title="Henüz az sayıda değerlendirme, temkinli ol" className="rounded-full border border-amber-300/30 bg-amber-300/10 px-2 py-1 text-[11px] text-amber-200">⚑ {itibarlar[p.kullanici_id].olumsuz_rozet}</span>}
    </span>
  );
  return p?.kullanici_id ? <Link href={`/profil/${p.kullanici_id}`} className="w-fit rounded-md outline-none hover:opacity-80 focus-visible:ring-2 focus-visible:ring-cyan-300">{icerik}</Link> : icerik;
}
