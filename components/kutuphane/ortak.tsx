"use client";

import { useEffect, useRef } from "react";
import { FiFile, FiFileText, FiImage } from "react-icons/fi";
import type { Dosya } from "@/lib/kutuphane/depo";

export const birincilDugme = "inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-blue-600 px-5 text-sm font-semibold text-on-accent transition hover:bg-blue-700 disabled:opacity-50";
export const ikincilDugme = "inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-white/5 px-5 text-sm font-semibold transition hover:bg-white/10 disabled:opacity-50";
export const menuSatiri = "flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] font-medium transition hover:bg-white/5 disabled:opacity-40";
export const girdi = "min-h-12 w-full rounded-xl border border-white/10 bg-slate-950 px-3 text-base text-slate-100";

export const gorselMi = (d: Dosya) => /^(png|jpe?g|webp)$/.test(d.uzanti);

export function boyut(b: number) {
  if (b < 1024 * 1024) return `${Math.max(b ? 1 : 0, Math.round(b / 1024))} KB`;
  const mb = b / 1048576;
  return mb < 1024 ? `${mb.toFixed(1)} MB` : `${(mb / 1024).toFixed(1)} GB`;
}

export function tarih(t: number) {
  const g = new Date(t);
  return g.toLocaleDateString("tr-TR", { day: "numeric", month: "short", year: g.getFullYear() === new Date().getFullYear() ? undefined : "numeric" });
}

function Kucuk({ icerik }: { icerik: Blob }) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(icerik);
    ref.current!.src = url;
    return () => URL.revokeObjectURL(url);
  }, [icerik]);
  // eslint-disable-next-line @next/next/no-img-element -- local blob, nothing for next/image to optimise
  return <img ref={ref} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />;
}

export function DosyaSimgesi({ dosya }: { dosya: Dosya }) {
  const kutu = "relative flex h-12 w-12 shrink-0 flex-col items-center justify-center overflow-hidden rounded-xl";
  if (gorselMi(dosya)) {
    return (
      <span aria-hidden="true" className={`${kutu} bg-emerald-500/10 text-emerald-400`}>
        <FiImage className="absolute h-5 w-5" />
        <span className="absolute inset-0"><Kucuk icerik={dosya.icerik} /></span>
      </span>
    );
  }
  const [Simge, etiket, renk] =
    dosya.uzanti === "pdf" ? [FiFileText, "PDF", "bg-red-500/10 text-red-400"] as const
    : dosya.uzanti.startsWith("doc") ? [FiFileText, "DOC", "bg-[#2f6fdb]/10 text-[#2f6fdb]"] as const
    : [FiFile, "TXT", "bg-white/5 text-slate-400"] as const;
  return (
    <span aria-hidden="true" className={`${kutu} ${renk}`}>
      <Simge className="h-5 w-5" />
      <span className="mt-0.5 text-[9px] font-bold leading-none">{etiket}</span>
    </span>
  );
}
