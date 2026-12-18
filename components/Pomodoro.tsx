"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useYetkilerDurumu } from "@/lib/abonelik";

type Mod = "odak" | "kisa" | "uzun";
type Ayar = { odak: number; kisa: number; uzun: number; renk: string };

const STANDART: Ayar = { odak: 25, kisa: 5, uzun: 15, renk: "mavi" };
const RENKLER = [
  { id: "mavi", ad: "Mavi", kod: "#2563eb" },
  { id: "yesil", ad: "Yeşil", kod: "#10b981" },
  { id: "mor", ad: "Mor", kod: "#8b5cf6" },
  { id: "turuncu", ad: "Turuncu", kod: "#f97316" },
];
const ETIKET: Record<Mod, string> = { odak: "Odak", kisa: "Kısa mola", uzun: "Uzun mola" };
const AYAR_ANAHTARI = "knowledge-pomodoro-ayar";
const GUN_ANAHTARI = "knowledge-pomodoro-gun";

function sinirla(deger: number, alt: number, ust: number, varsayilan: number) {
  return Number.isFinite(deger) ? Math.min(ust, Math.max(alt, Math.round(deger))) : varsayilan;
}

function ayariOku(): Ayar {
  try {
    const ham = JSON.parse(localStorage.getItem(AYAR_ANAHTARI) ?? "null") as Partial<Ayar> | null;
    if (!ham) return STANDART;
    return {
      odak: sinirla(Number(ham.odak), 1, 120, STANDART.odak),
      kisa: sinirla(Number(ham.kisa), 1, 30, STANDART.kisa),
      uzun: sinirla(Number(ham.uzun), 5, 60, STANDART.uzun),
      renk: RENKLER.some((r) => r.id === ham.renk) ? String(ham.renk) : STANDART.renk,
    };
  } catch { return STANDART; }
}

function bugun() {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });
}

function gunlukOku(): number {
  try {
    const kayit = JSON.parse(localStorage.getItem(GUN_ANAHTARI) ?? "null") as { gun: string; adet: number } | null;
    return kayit?.gun === bugun() ? kayit.adet : 0;
  } catch { return 0; }
}

function bip() {
  try {
    const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    osc.frequency.value = 880;
    osc.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.4);
    osc.onended = () => void ctx.close();
  } catch { /* sound is optional */ }
}

export default function Pomodoro() {
  const { yetkiler } = useYetkilerDurumu();
  const ozel = !!yetkiler?.includes("pomodoro_ozel");
  const [kayitliAyar, setKayitliAyar] = useState<Ayar>(STANDART);
  const [mod, setMod] = useState<Mod>("odak");
  const [kalan, setKalan] = useState(STANDART.odak * 60);
  const [calisiyor, setCalisiyor] = useState(false);
  const [tamamlanan, setTamamlanan] = useState(0);
  const [bugunSayi, setBugunSayi] = useState(0);
  const [duzenle, setDuzenle] = useState(false);
  const bitisRef = useRef(0);
  const calisiyorRef = useRef(false);

  // Free accounts always run the standard 25/5/15 timer, even if custom values were saved earlier.
  const ayar = ozel ? kayitliAyar : STANDART;
  const sure = useCallback((m: Mod) => ayar[m] * 60, [ayar]);
  const renk = RENKLER.find((r) => r.id === ayar.renk)?.kod ?? RENKLER[0].kod;

  useEffect(() => {
    const t = setTimeout(() => { setKayitliAyar(ayariOku()); setBugunSayi(gunlukOku()); }, 0);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!calisiyorRef.current) setKalan(sure(mod));
  }, [mod, sure]);

  const bitir = useCallback(() => {
    calisiyorRef.current = false;
    setCalisiyor(false);
    bip();
    if (mod === "odak") {
      const yeni = tamamlanan + 1;
      setTamamlanan(yeni);
      const adet = gunlukOku() + 1;
      setBugunSayi(adet);
      try { localStorage.setItem(GUN_ANAHTARI, JSON.stringify({ gun: bugun(), adet })); } catch { /* storage unavailable */ }
      const sonraki: Mod = yeni % 4 === 0 ? "uzun" : "kisa";
      setMod(sonraki);
      setKalan(sure(sonraki));
    } else {
      setMod("odak");
      setKalan(sure("odak"));
    }
  }, [mod, tamamlanan, sure]);

  useEffect(() => {
    if (!calisiyor) return;
    const adim = () => {
      const k = Math.max(0, Math.round((bitisRef.current - Date.now()) / 1000));
      setKalan(k);
      if (k === 0) bitir();
    };
    const id = setInterval(adim, 250);
    return () => clearInterval(id);
  }, [calisiyor, bitir]);

  useEffect(() => {
    const dakika = String(Math.floor(kalan / 60)).padStart(2, "0");
    const saniye = String(kalan % 60).padStart(2, "0");
    document.title = calisiyor ? `${dakika}:${saniye} · ${ETIKET[mod]}` : "Knowledge";
    return () => { document.title = "Knowledge"; };
  }, [kalan, calisiyor, mod]);

  function baslatDurdur() {
    if (calisiyor) {
      calisiyorRef.current = false;
      setCalisiyor(false);
      return;
    }
    bitisRef.current = Date.now() + kalan * 1000;
    calisiyorRef.current = true;
    setCalisiyor(true);
  }

  function sifirla() {
    calisiyorRef.current = false;
    setCalisiyor(false);
    setKalan(sure(mod));
  }

  function modSec(yeni: Mod) {
    calisiyorRef.current = false;
    setCalisiyor(false);
    setMod(yeni);
    setKalan(ayar[yeni] * 60);
  }

  function ayarKaydet(yeni: Ayar) {
    setKayitliAyar(yeni);
    try { localStorage.setItem(AYAR_ANAHTARI, JSON.stringify(yeni)); } catch { /* storage unavailable */ }
    if (!calisiyorRef.current) setKalan(yeni[mod] * 60);
  }

  const toplam = sure(mod);
  const oran = toplam ? 1 - kalan / toplam : 0;
  const R = 88;
  const cevre = 2 * Math.PI * R;

  return (
    <section aria-labelledby="pomodoro-baslik" className="rounded-3xl border border-white/10 bg-slate-900/80 p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 id="pomodoro-baslik" className="text-lg font-bold">Pomodoro</h2>
        <span className="text-xs text-slate-400">Bugün {bugunSayi} odak</span>
      </div>

      <div role="tablist" aria-label="Pomodoro modu" className="mt-4 grid grid-cols-3 gap-1 rounded-full border border-white/10 p-1">
        {(Object.keys(ETIKET) as Mod[]).map((m) => (
          <button key={m} type="button" role="tab" aria-selected={mod === m} onClick={() => modSec(m)}
            className={`min-h-10 rounded-full text-xs font-semibold ${mod === m ? "text-on-accent" : "text-slate-400"}`}
            style={mod === m ? { backgroundColor: renk } : undefined}>
            {ETIKET[m]}
          </button>
        ))}
      </div>

      <div className="relative mx-auto mt-5 h-52 w-52">
        <svg viewBox="0 0 200 200" className="h-full w-full -rotate-90" aria-hidden="true">
          <circle cx="100" cy="100" r={R} fill="none" stroke="currentColor" strokeOpacity="0.12" strokeWidth="10" />
          <circle cx="100" cy="100" r={R} fill="none" stroke={renk} strokeWidth="10" strokeLinecap="round" strokeDasharray={cevre} strokeDashoffset={cevre * (1 - oran)} />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <p role="timer" aria-label={`${ETIKET[mod]}, kalan süre`} className="text-5xl font-bold tabular-nums">
            {String(Math.floor(kalan / 60)).padStart(2, "0")}:{String(kalan % 60).padStart(2, "0")}
          </p>
          <p className="mt-1 text-xs text-slate-400">{ETIKET[mod]}</p>
        </div>
      </div>

      <div className="mt-4 flex justify-center gap-3">
        <button type="button" onClick={baslatDurdur} className="min-h-12 min-w-32 rounded-full px-6 text-sm font-semibold text-on-accent" style={{ backgroundColor: renk }}>
          {calisiyor ? "Duraklat" : "Başlat"}
        </button>
        <button type="button" onClick={sifirla} className="min-h-12 rounded-full border border-white/10 px-5 text-sm font-semibold text-slate-300">Sıfırla</button>
      </div>

      <div className="mt-5 border-t border-white/10 pt-4">
        <button type="button" aria-expanded={duzenle} onClick={() => setDuzenle(!duzenle)} className="flex min-h-10 w-full items-center justify-between text-sm font-semibold">
          <span>Süre ve görünüm</span>
          <span className="text-xs text-slate-400">{ozel ? (duzenle ? "Kapat" : "Düzenle") : "Destekçi"}</span>
        </button>
        {duzenle && (ozel ? (
          <div className="mt-3 grid gap-3">
            {([["odak", "Odak (dk)", 1, 120], ["kisa", "Kısa mola (dk)", 1, 30], ["uzun", "Uzun mola (dk)", 5, 60]] as const).map(([anahtar, etiket, alt, ust]) => (
              <label key={anahtar} className="flex items-center justify-between gap-3 text-sm">
                {etiket}
                <input type="number" inputMode="numeric" min={alt} max={ust} value={kayitliAyar[anahtar]}
                  onChange={(e) => ayarKaydet({ ...kayitliAyar, [anahtar]: sinirla(Number(e.target.value), alt, ust, STANDART[anahtar]) })}
                  className="min-h-11 w-24 rounded-xl border border-white/10 bg-slate-950 px-3 text-right" />
              </label>
            ))}
            <fieldset>
              <legend className="mb-2 text-sm">Renk</legend>
              <div className="flex gap-2">
                {RENKLER.map((r) => (
                  <button key={r.id} type="button" aria-label={r.ad} aria-pressed={kayitliAyar.renk === r.id} onClick={() => ayarKaydet({ ...kayitliAyar, renk: r.id })}
                    className={`h-11 w-11 rounded-full border-2 ${kayitliAyar.renk === r.id ? "border-white" : "border-transparent"}`} style={{ backgroundColor: r.kod }} />
                ))}
              </div>
            </fieldset>
            <button type="button" onClick={() => ayarKaydet(STANDART)} className="min-h-10 text-left text-xs text-slate-400 underline">Standart ayarlara dön</button>
          </div>
        ) : (
          <p className="mt-3 text-sm leading-6 text-slate-300">
            Standart ayar 25 dk odak, 5 dk mola, 15 dk uzun mola ve herkese ücretsiz. Süreleri ve rengi değiştirmek Destekçi paketiyle açılır. <Link href="/abonelik" className="text-cyan-300 underline">Destekçi ol</Link>
          </p>
        ))}
      </div>
    </section>
  );
}
