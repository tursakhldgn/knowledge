"use client";

import { useEffect, useRef, useState } from "react";
import { FiExternalLink, FiX } from "react-icons/fi";
import { gorselAdresi, type Hikaye } from "./ortak";

const SURE = 7000;

// Full screen poster: tap the right side for the next one, the left side to go back, hold to pause.
export default function HikayeGoruntuleyici({ liste, baslangic, onGoruldu, onKapat }: {
  liste: Hikaye[]; baslangic: number; onGoruldu: (id: string) => void; onKapat: () => void;
}) {
  const [no, setNo] = useState(baslangic);
  const [hazir, setHazir] = useState(""); // id of the poster that has loaded; the timer waits for it
  const [bekle, setBekle] = useState(false);
  const kutu = useRef<HTMLDialogElement>(null);
  const basildi = useRef(0);
  const h = liste[no];

  useEffect(() => {
    const el = kutu.current!;
    if (!el.open) el.showModal();
    return () => el.close();
  }, []);

  useEffect(() => { onGoruldu(h.id); }, [h.id, onGoruldu]);

  const ileri = () => { if (no < liste.length - 1) setNo(no + 1); else onKapat(); };
  const geri = () => setNo(Math.max(0, no - 1));
  // A short tap moves on; a long press was only a pause.
  const dokun = (yon: () => void) => () => { if (Date.now() - basildi.current < 300) yon(); };

  return (
    <dialog ref={kutu} aria-label={`${h.reklamveren} reklamı`} onCancel={(e) => { e.preventDefault(); onKapat(); }}
      onKeyDown={(e) => { if (e.key === "ArrowRight") ileri(); if (e.key === "ArrowLeft") geri(); }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-dvw max-w-none overflow-hidden bg-black p-0 text-white">
      <style>{"@keyframes hikaye-sure { from { transform: scaleX(0) } to { transform: scaleX(1) } }"}</style>
      <div className="relative mx-auto flex h-full max-w-md flex-col">
        <div className="relative z-10 px-3 pt-[calc(env(safe-area-inset-top)+0.5rem)]">
          <div className="flex gap-1">
            {liste.map((x, i) => (
              <span key={x.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-[#ffffff4d]">
                {i < no && <span className="block h-full bg-[#fff]" />}
                {i === no && hazir === h.id && (
                  <span className="block h-full origin-left bg-[#fff]" onAnimationEnd={ileri}
                    style={{ animation: `hikaye-sure ${SURE}ms linear forwards`, animationPlayState: bekle ? "paused" : "running" }} />
                )}
              </span>
            ))}
          </div>
          <div className="mt-2 flex items-center gap-2">
            <p className="min-w-0 flex-1 truncate text-sm font-semibold text-[#fff]">{h.reklamveren}</p>
            {/* Ads have to be recognisable as ads. */}
            <span className="rounded-full bg-[#ffffff26] px-2.5 py-1 text-[11px] font-semibold text-[#fff]">Reklam</span>
            <button type="button" aria-label="Kapat" onClick={onKapat} className="flex h-11 w-11 items-center justify-center rounded-full text-[#fff]"><FiX aria-hidden="true" className="h-6 w-6" /></button>
          </div>
        </div>

        <div className="relative min-h-0 flex-1 select-none [-webkit-touch-callout:none]"
          onPointerDown={() => { basildi.current = Date.now(); setBekle(true); }}
          onPointerUp={() => setBekle(false)} onPointerCancel={() => setBekle(false)} onPointerLeave={() => setBekle(false)}
          onContextMenu={(e) => e.preventDefault()}>
          {/* eslint-disable-next-line @next/next/no-img-element -- remote poster, shown as uploaded */}
          <img key={h.id} src={gorselAdresi(h.gorsel_yolu)} alt={`${h.reklamveren} afişi`} draggable={false}
            onLoad={() => setHazir(h.id)} onError={() => setHazir(h.id)} className="h-full w-full object-contain" />
          <button type="button" aria-label="Önceki" onClick={dokun(geri)} className="absolute inset-y-0 left-0 w-1/3" />
          <button type="button" aria-label="Sonraki" onClick={dokun(ileri)} className="absolute inset-y-0 right-0 w-2/3" />
        </div>

        <div className="flex min-h-16 items-center justify-center px-4 pb-[env(safe-area-inset-bottom)]">
          {h.baglanti && (
            <a href={h.baglanti} target="_blank" rel="noopener noreferrer sponsored" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#fff] px-5 text-sm font-semibold text-[#000]">
              <FiExternalLink aria-hidden="true" />Siteye git
            </a>
          )}
        </div>
      </div>
    </dialog>
  );
}
