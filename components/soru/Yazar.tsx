import Link from "next/link";
import Image from "next/image";
import RozetGorseli from "@/components/RozetGorseli";
import type { AnlatimItibari, Profil } from "./tipler";

const ROZET_SIRASI = ["Yardımsever", "Katkıcı", "Açıklayıcı", "Öğretici", "Güvenilir", "Usta Anlatıcı", "Uzman", "Rehber", "Üstat", "Bilge"];

const ROZET_ESIKLERI = [
  [1, 3, 50], [3, 10, 55], [5, 25, 60], [10, 50, 65], [20, 120, 70],
  [35, 250, 74], [50, 400, 78], [75, 600, 82], [100, 800, 86], [150, 1500, 90],
] as const;

function fallbackRozeti(itibar?: AnlatimItibari): string | null {
  if (!itibar) return null;
  if (itibar.rozet) return itibar.rozet;
  const anlatim = itibar.anlatim_sayisi ?? 0;
  const oy = itibar.oy_sayisi ?? 0;
  const guven = itibar.guven_yuzdesi ?? 0;
  let sonuc: string | null = null;
  ROZET_ESIKLERI.forEach(([enAzAnlatim, enAzOy, enAzGuven], indeks) => {
    if (anlatim >= enAzAnlatim && oy >= enAzOy && guven >= enAzGuven) sonuc = ROZET_SIRASI[indeks];
  });
  return sonuc;
}

export default function Yazar({ p, itibarlar }: { p?: Profil; itibarlar: Record<string, AnlatimItibari> }) {
  const rozet = p?.kullanici_id ? fallbackRozeti(itibarlar[p.kullanici_id]) : null;
  const icerik = (
    <span className="flex items-center gap-2.5 text-sm font-semibold text-slate-100">
      <span className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white text-sm font-bold text-slate-950 ring-2 ring-cyan-300 ring-offset-2 ring-offset-slate-950">
        {p?.avatar_url ? (
          <Image src={p.avatar_url} alt="" fill sizes="36px" unoptimized className="object-cover" />
        ) : (
          (p?.takma_ad?.[0] ?? "?").toLocaleUpperCase("tr-TR")
        )}
      </span>
      {p?.takma_ad ?? "isimsiz"}
      {rozet && <span title={`${rozet} rozeti · Topluluk değerlendirmeleri ve güven eşiğine göre`} className="inline-flex items-center gap-1 rounded-full border border-cyan-300/30 bg-cyan-300/10 py-0.5 pl-0.5 pr-2 text-[11px] font-semibold text-cyan-200"><RozetGorseli seviye={ROZET_SIRASI.indexOf(rozet) + 1} boyut={18} /><span>{rozet}</span></span>}
      {p?.kullanici_id && itibarlar[p.kullanici_id]?.olumsuz_rozet && <span title="Henüz az sayıda değerlendirme, temkinli ol" className="rounded-full border border-amber-300/30 bg-amber-300/10 px-2 py-1 text-[11px] text-amber-200">⚑ {itibarlar[p.kullanici_id].olumsuz_rozet}</span>}
    </span>
  );
  return p?.kullanici_id ? <Link href={`/profil/${p.kullanici_id}`} className="w-fit rounded-md outline-none hover:opacity-80 focus-visible:ring-2 focus-visible:ring-cyan-300">{icerik}</Link> : icerik;
}
