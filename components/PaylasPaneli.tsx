"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { ETIKET, MEYDAN_OKUMALAR, paylasimKartiCiz } from "@/lib/paylas-karti";

type Soru = { id: string; ders: string; konu: string; baslik: string };

export default function PaylasPaneli({ soru, kapat }: { soru: Soru; kapat: () => void }) {
  const [sira, setSira] = useState(() => Math.floor(Math.random() * MEYDAN_OKUMALAR.length));
  const [gorsel, setGorsel] = useState<Blob | null>(null);
  const [onizleme, setOnizleme] = useState("");
  const [durum, setDurum] = useState("");
  const link = typeof window === "undefined" ? "" : `${window.location.origin}/s/${soru.id}`;
  const meydanOkuma = MEYDAN_OKUMALAR[sira];
  const metin = `${meydanOkuma}\n“${soru.baslik}”\n${link}\n${ETIKET}`;

  useEffect(() => {
    let aktif = true;
    let adres = "";
    paylasimKartiCiz(soru, meydanOkuma, link)
      .then((b) => {
        if (!aktif) return;
        adres = URL.createObjectURL(b);
        setGorsel(b);
        setOnizleme(adres);
      })
      .catch(() => aktif && setDurum("Görsel hazırlanamadı, linki yine de paylaşabilirsin."));
    return () => {
      aktif = false;
      if (adres) URL.revokeObjectURL(adres);
    };
  }, [soru, meydanOkuma, link]);

  useEffect(() => {
    const tus = (e: KeyboardEvent) => e.key === "Escape" && kapat();
    window.addEventListener("keydown", tus);
    return () => window.removeEventListener("keydown", tus);
  }, [kapat]);

  async function hikayedePaylas() {
    if (!gorsel) return;
    const dosya = new File([gorsel], "knowledge-meydan-okuma.png", { type: "image/png" });
    if (navigator.canShare?.({ files: [dosya] })) {
      try {
        await navigator.share({ files: [dosya], text: metin });
        setDurum("Paylaşıldı! 🎉");
      } catch { /* the person closed the share sheet */ }
    } else {
      indir();
      setDurum("Görsel indirildi. Instagram’da hikâye oluşturup galeriden seçebilirsin.");
    }
  }

  function indir() {
    if (!onizleme) return;
    const a = document.createElement("a");
    a.href = onizleme;
    a.download = "knowledge-meydan-okuma.png";
    a.click();
  }

  async function linkiKopyala() {
    try {
      await navigator.clipboard.writeText(metin);
      setDurum("Kopyalandı! İstediğin yere yapıştırabilirsin.");
    } catch {
      setDurum(link);
    }
  }

  const dugme = "flex min-h-12 items-center justify-center gap-2 rounded-2xl px-4 text-sm font-semibold transition disabled:opacity-50";

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 sm:items-center" onClick={kapat}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="paylas-baslik"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-white/10 bg-slate-950 p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] text-slate-100 sm:rounded-3xl"
      >
        <div className="flex items-center justify-between">
          <h2 id="paylas-baslik" className="text-lg font-bold">Meydan oku</h2>
          <button onClick={kapat} aria-label="Kapat" className="flex h-11 w-11 items-center justify-center rounded-full text-2xl text-slate-400 hover:bg-white/5">×</button>
        </div>
        <p className="text-sm text-slate-400">Soruyu arkadaşlarına at, kim çözecek görelim.</p>

        <div className="relative mx-auto mt-4 aspect-[9/16] w-44 overflow-hidden rounded-2xl border border-white/10 bg-slate-900 shadow-lg">
                  {onizleme ? <Image src={onizleme} alt="Paylaşılacak hikâye görseli" fill unoptimized sizes="176px" className="object-cover" /> : <p className="p-4 text-center text-xs text-slate-400">Hazırlanıyor…</p>}
        </div>
        <button onClick={() => setSira((s) => (s + 1) % MEYDAN_OKUMALAR.length)} className="mx-auto mt-2 block min-h-11 text-sm font-semibold text-cyan-300">
          🎲 Başka söz dene
        </button>

        <div className="mt-3 grid gap-2">
          <button onClick={() => void hikayedePaylas()} disabled={!gorsel} className={`${dugme} bg-cyan-300 text-slate-950`}>
            📸 Hikâyende paylaş
          </button>
          <div className="grid grid-cols-2 gap-2">
            <a href={`https://wa.me/?text=${encodeURIComponent(metin)}`} target="_blank" rel="noopener noreferrer" className={`${dugme} border border-white/10 hover:bg-white/5`}>
              💬 WhatsApp
            </a>
            <button onClick={() => void linkiKopyala()} className={`${dugme} border border-white/10 hover:bg-white/5`}>
              🔗 Linki kopyala
            </button>
          </div>
          <button onClick={indir} disabled={!onizleme} className={`${dugme} text-slate-300 hover:bg-white/5`}>
            ⬇️ Görseli indir
          </button>
        </div>
        {durum && <p role="status" className="mt-3 text-center text-sm text-slate-300">{durum}</p>}
        <p className="mt-3 text-center text-xs text-slate-500">Paylaşırken {ETIKET} etiketini kullan, en iyi meydan okumaları öne çıkaralım.</p>
      </div>
    </div>
  );
}
