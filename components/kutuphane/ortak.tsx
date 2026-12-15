"use client";

import { useEffect, useRef } from "react";
import type { Dosya } from "@/lib/kutuphane/depo";

export const birincilDugme = "inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-blue-600 px-5 text-sm font-semibold text-on-accent transition hover:bg-blue-700 disabled:opacity-50";
export const ikincilDugme = "inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-white/5 px-5 text-sm font-semibold transition hover:bg-white/10 disabled:opacity-50";
export const menuSatiri = "flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] font-medium transition hover:bg-white/5 disabled:opacity-40";
export const girdi = "min-h-12 w-full rounded-xl border border-white/10 bg-slate-950 px-3 text-base text-slate-100";
export const yuzey = "rounded-3xl border border-white/5 bg-slate-900 shadow-sm";

export const gorselMi = (d: Dosya) => /^(png|jpe?g|webp)$/.test(d.uzanti);

export function boyut(b: number) {
  if (b < 1024 * 1024) return `${Math.max(b ? 1 : 0, Math.round(b / 1024))} KB`;
  const mb = b / 1048576;
  return mb < 1024 ? `${mb.toFixed(1)} MB` : `${(mb / 1024).toFixed(1)} GB`;
}

export function tarih(t: number) {
  const g = new Date(t);
  const bugun = new Date().setHours(0, 0, 0, 0);
  if (t >= bugun) return "Bugün";
  if (t >= bugun - 86_400_000) return "Dün";
  return g.toLocaleDateString("tr-TR", { day: "numeric", month: "short", year: g.getFullYear() === new Date().getFullYear() ? undefined : "numeric" });
}

// File type families. The solid colours are fixed so a PDF is red in both themes.
export const TUR_AILELERI = [
  { ad: "PDF", renk: "bg-[#d93a32]", zemin: "bg-[#d93a32]/10", uyar: (u: string) => u === "pdf" },
  { ad: "Görsel", renk: "bg-[#12936b]", zemin: "bg-[#12936b]/10", uyar: (u: string) => /^(png|jpe?g|webp)$/.test(u) },
  { ad: "Word", renk: "bg-[#2f6fdb]", zemin: "bg-[#2f6fdb]/10", uyar: (u: string) => u.startsWith("doc") },
  { ad: "Metin", renk: "bg-[#6b7489]", zemin: "bg-[#6b7489]/15", uyar: (u: string) => u === "txt" },
];
export const turAilesi = (uzanti: string) => TUR_AILELERI.find((t) => t.uyar(uzanti)) ?? TUR_AILELERI[3];

// Each subject keeps one colour, on its folder and on its chip in the list.
const DERS_RENKLERI = [
  { yazi: "text-cyan-300", zemin: "bg-cyan-300/10" },
  { yazi: "text-emerald-400", zemin: "bg-emerald-400/10" },
  { yazi: "text-amber-400", zemin: "bg-amber-400/15" },
  { yazi: "text-[#7c63f5]", zemin: "bg-[#7c63f5]/10" },
  { yazi: "text-[#1590b8]", zemin: "bg-[#1590b8]/10" },
];
const BILINEN: Record<string, number> = {
  Matematik: 0, Fizik: 3, Kimya: 4, Biyoloji: 1, Tarih: 2, Coğrafya: 1, Türkçe: 0, Edebiyat: 3, İngilizce: 4, Yazılım: 2,
};
export const dersRengi = (ad: string) =>
  DERS_RENKLERI[BILINEN[ad] ?? [...ad].reduce((t, h) => t + h.charCodeAt(0), 0) % DERS_RENKLERI.length];

function Kucuk({ icerik }: { icerik: Blob }) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(icerik);
    ref.current!.src = url;
    return () => URL.revokeObjectURL(url);
  }, [icerik]);
  // eslint-disable-next-line @next/next/no-img-element -- local blob, nothing for next/image to optimise
  return <img ref={ref} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />;
}

// A small sheet of paper with a folded corner; images show themselves.
export function DosyaSimgesi({ dosya }: { dosya: Dosya }) {
  const tur = turAilesi(dosya.uzanti);
  return (
    <span aria-hidden="true" className={`relative flex h-14 w-12 shrink-0 items-end justify-center overflow-hidden rounded-lg rounded-tr-2xl ${tur.zemin}`}>
      {gorselMi(dosya) ? <Kucuk icerik={dosya.icerik} /> : (
        <>
          <span className={`absolute right-0 top-0 h-3.5 w-3.5 rounded-bl-lg opacity-40 ${tur.renk}`} />
          <span className="absolute left-2.5 top-4 h-0.5 w-7 rounded bg-white/20" />
          <span className="absolute left-2.5 top-6 h-0.5 w-5 rounded bg-white/20" />
        </>
      )}
      <span className={`relative mb-1.5 rounded px-1 py-0.5 text-[9px] font-bold uppercase leading-none tracking-wide text-on-accent ${tur.renk}`}>{dosya.uzanti}</span>
    </span>
  );
}
