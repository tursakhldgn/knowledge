"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useYetkilerDurumu } from "@/lib/abonelik";
import { SABLONLAR, SablonCizim, type Sablon } from "@/components/PomodoroSablonlar";

type Mod = "odak" | "kisa" | "uzun";
type Sure = { odak: number; kisa: number; uzun: number };
type Gorunum = { renk: string; kalinlik: 6 | 10 | 16; stil: "duz" | "parlak" | "cift"; sablon: Sablon };
type Stiker = { id: string; src: string; x: number; y: number; boyut: number };

const STANDART: Sure = { odak: 25, kisa: 5, uzun: 15 };
const VARSAYILAN_GORUNUM: Gorunum = { renk: "mavi", kalinlik: 10, stil: "duz", sablon: "yok" };
const RENKLER = [
  { id: "mavi", ad: "Mavi", kod: "#2563eb" },
  { id: "yesil", ad: "Yeşil", kod: "#10b981" },
  { id: "mor", ad: "Mor", kod: "#8b5cf6" },
  { id: "turuncu", ad: "Turuncu", kod: "#f97316" },
  { id: "pembe", ad: "Pembe", kod: "#ec4899" },
  { id: "kirmizi", ad: "Kırmızı", kod: "#ef4444" },
];
const STILLER = [{ id: "duz", ad: "Düz" }, { id: "parlak", ad: "Parlak" }, { id: "cift", ad: "Çift halka" }] as const;
const KALINLIKLAR = [{ d: 6, ad: "İnce" }, { d: 10, ad: "Orta" }, { d: 16, ad: "Kalın" }] as const;
const ETIKET: Record<Mod, string> = { odak: "Odak", kisa: "Kısa mola", uzun: "Uzun mola" };
const SURE_ANAHTARI = "knowledge-pomodoro-sure";
const ESKI_AYAR_ANAHTARI = "knowledge-pomodoro-ayar";
const GORUNUM_ANAHTARI = "knowledge-pomodoro-gorunum";
const STIKER_ANAHTARI = "knowledge-pomodoro-stiker";
const GUN_ANAHTARI = "knowledge-pomodoro-gun";
const STIKER_LIMITI = 8;

function sinirla(deger: number, alt: number, ust: number, varsayilan: number) {
  return Number.isFinite(deger) ? Math.min(ust, Math.max(alt, Math.round(deger))) : varsayilan;
}

function sureOku(): Sure {
  try {
    const ham = JSON.parse(localStorage.getItem(SURE_ANAHTARI) ?? localStorage.getItem(ESKI_AYAR_ANAHTARI) ?? "null") as Partial<Sure> | null;
    if (!ham) return STANDART;
    return {
      odak: sinirla(Number(ham.odak), 1, 120, STANDART.odak),
      kisa: sinirla(Number(ham.kisa), 1, 30, STANDART.kisa),
      uzun: sinirla(Number(ham.uzun), 5, 60, STANDART.uzun),
    };
  } catch { return STANDART; }
}

function gorunumOku(): Gorunum {
  try {
    const ham = JSON.parse(localStorage.getItem(GORUNUM_ANAHTARI) ?? "null") as Partial<Gorunum> | null;
    if (!ham) return VARSAYILAN_GORUNUM;
    return {
      renk: RENKLER.some((r) => r.id === ham.renk) ? String(ham.renk) : VARSAYILAN_GORUNUM.renk,
      kalinlik: ham.kalinlik === 6 || ham.kalinlik === 16 ? ham.kalinlik : 10,
      stil: STILLER.some((s) => s.id === ham.stil) ? (ham.stil as Gorunum["stil"]) : "duz",
      sablon: SABLONLAR.some((s) => s.id === ham.sablon) ? (ham.sablon as Sablon) : "yok",
    };
  } catch { return VARSAYILAN_GORUNUM; }
}

function stikerOku(): Stiker[] {
  try {
    const ham = JSON.parse(localStorage.getItem(STIKER_ANAHTARI) ?? "[]") as Stiker[];
    return Array.isArray(ham)
      ? ham.filter((s) => typeof s.src === "string" && s.src.startsWith("data:image/")).slice(0, STIKER_LIMITI)
      : [];
  } catch { return []; }
}

function yaz(anahtar: string, deger: unknown) {
  try { localStorage.setItem(anahtar, JSON.stringify(deger)); return true; } catch { return false; }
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
  const router = useRouter();
  const { yetkiler } = useYetkilerDurumu();
  const ozel = !!yetkiler?.includes("pomodoro_ozel");
  const [sure, setSure] = useState<Sure>(STANDART);
  const [kayitliGorunum, setKayitliGorunum] = useState<Gorunum>(VARSAYILAN_GORUNUM);
  const [stikerler, setStikerler] = useState<Stiker[]>([]);
  const [mod, setMod] = useState<Mod>("odak");
  const [kalan, setKalan] = useState(STANDART.odak * 60);
  const [calisiyor, setCalisiyor] = useState(false);
  const [tamamlanan, setTamamlanan] = useState(0);
  const [bugunSayi, setBugunSayi] = useState(0);
  const [panel, setPanel] = useState(false);
  const [yerlestir, setYerlestir] = useState(false);
  const [seciliId, setSeciliId] = useState("");
  const [mesaj, setMesaj] = useState("");
  const [pencere, setPencere] = useState({ w: 0, h: 0 });
  const bitisRef = useRef(0);
  const calisiyorRef = useRef(false);
  const surukleRef = useRef("");
  const dosyaRef = useRef<HTMLInputElement>(null);

  // Ücretsiz hesaplar varsayılan görünümü görür; kayıtlı özel görünüm yalnızca Destekçi'de uygulanır.
  const gorunum = ozel ? kayitliGorunum : VARSAYILAN_GORUNUM;
  const gorunenStikerler = ozel ? stikerler : [];
  const renk = RENKLER.find((r) => r.id === gorunum.renk)?.kod ?? RENKLER[0].kod;
  const sureSn = useCallback((m: Mod) => sure[m] * 60, [sure]);

  // Ekran dikeyse içerik 90° döndürülür; tarayıcı kilitlemeyi destekliyorsa gerçek yatay moda geçilir.
  const dikey = pencere.h > pencere.w;
  const yw = dikey ? pencere.h : pencere.w;
  const yh = dikey ? pencere.w : pencere.h;

  useEffect(() => {
    const guncelle = () => setPencere({ w: window.innerWidth, h: window.innerHeight });
    const t = setTimeout(() => {
      guncelle();
      setSure(sureOku());
      setKayitliGorunum(gorunumOku());
      setStikerler(stikerOku());
      setBugunSayi(gunlukOku());
    }, 0);
    window.addEventListener("resize", guncelle);
    const yonlendirme = screen.orientation as unknown as { lock?: (o: string) => Promise<void>; unlock?: () => void } | undefined;
    try { void yonlendirme?.lock?.("landscape")?.catch(() => undefined); } catch { /* desteklenmiyor */ }
    return () => {
      clearTimeout(t);
      window.removeEventListener("resize", guncelle);
      try { yonlendirme?.unlock?.(); } catch { /* desteklenmiyor */ }
    };
  }, []);

  useEffect(() => {
    if (!calisiyorRef.current) setKalan(sureSn(mod));
  }, [mod, sureSn]);

  const bitir = useCallback(() => {
    calisiyorRef.current = false;
    setCalisiyor(false);
    bip();
    if (mod === "odak") {
      const yeni = tamamlanan + 1;
      setTamamlanan(yeni);
      const adet = gunlukOku() + 1;
      setBugunSayi(adet);
      yaz(GUN_ANAHTARI, { gun: bugun(), adet });
      const sonraki: Mod = yeni % 4 === 0 ? "uzun" : "kisa";
      setMod(sonraki);
      setKalan(sureSn(sonraki));
    } else {
      setMod("odak");
      setKalan(sureSn("odak"));
    }
  }, [mod, tamamlanan, sureSn]);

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
    setKalan(sureSn(mod));
  }

  function modSec(yeni: Mod) {
    calisiyorRef.current = false;
    setCalisiyor(false);
    setMod(yeni);
    setKalan(sure[yeni] * 60);
  }

  function sureKaydet(yeni: Sure) {
    setSure(yeni);
    yaz(SURE_ANAHTARI, yeni);
    if (!calisiyorRef.current) setKalan(yeni[mod] * 60);
  }

  function gorunumKaydet(yeni: Gorunum) {
    setKayitliGorunum(yeni);
    yaz(GORUNUM_ANAHTARI, yeni);
  }

  function stikerleriKaydet(liste: Stiker[]) {
    setStikerler(liste);
    if (!yaz(STIKER_ANAHTARI, liste)) setMesaj("Çıkartmalar bu cihazda saklanamadı. Daha küçük bir görsel dene.");
  }

  async function stikerEkle(dosya: File | undefined) {
    if (!dosya) return;
    setMesaj("");
    if (stikerler.length >= STIKER_LIMITI) { setMesaj(`En fazla ${STIKER_LIMITI} çıkartma ekleyebilirsin.`); return; }
    if (!dosya.type.startsWith("image/")) { setMesaj("Lütfen bir görsel seç."); return; }
    try {
      const bmp = await createImageBitmap(dosya);
      const olcek = Math.min(1, 256 / Math.max(bmp.width, bmp.height));
      const tuval = document.createElement("canvas");
      tuval.width = Math.max(1, Math.round(bmp.width * olcek));
      tuval.height = Math.max(1, Math.round(bmp.height * olcek));
      tuval.getContext("2d")?.drawImage(bmp, 0, 0, tuval.width, tuval.height);
      bmp.close();
      const yeni: Stiker = { id: crypto.randomUUID(), src: tuval.toDataURL("image/png"), x: 0.5, y: 0.5, boyut: 96 };
      stikerleriKaydet([...stikerler, yeni]);
      setSeciliId(yeni.id);
    } catch {
      setMesaj("Görsel okunamadı. Başka bir görsel dene.");
    }
  }

  function yerel(e: React.PointerEvent) {
    const x = dikey ? e.clientY : e.clientX;
    const y = dikey ? pencere.w - e.clientX : e.clientY;
    return { x: Math.min(1, Math.max(0, x / (yw || 1))), y: Math.min(1, Math.max(0, y / (yh || 1))) };
  }

  function surukleBasla(e: React.PointerEvent, id: string) {
    e.currentTarget.setPointerCapture(e.pointerId);
    surukleRef.current = id;
    setSeciliId(id);
  }

  function surukleHareket(e: React.PointerEvent) {
    if (!surukleRef.current) return;
    const { x, y } = yerel(e);
    const id = surukleRef.current;
    setStikerler((liste) => liste.map((s) => (s.id === id ? { ...s, x, y } : s)));
  }

  function surukleBitir() {
    if (!surukleRef.current) return;
    surukleRef.current = "";
    stikerleriKaydet(stikerler);
  }

  const secili = stikerler.find((s) => s.id === seciliId);
  const toplam = sureSn(mod);
  const oran = toplam ? 1 - kalan / toplam : 0;
  const halka = Math.max(120, Math.min(yh * 0.6, yw * 0.46)) || 200;
  const R = 88;
  const dakika = String(Math.floor(kalan / 60)).padStart(2, "0");
  const saniye = String(kalan % 60).padStart(2, "0");

  const kapsayici: React.CSSProperties = dikey
    ? { position: "absolute", top: 0, left: "100%", width: pencere.h, height: pencere.w, transform: "rotate(90deg)", transformOrigin: "top left" }
    : { position: "absolute", inset: 0 };

  return (
    <div data-app-theme="light" className="fixed inset-0 z-[100] overflow-hidden bg-slate-950 text-slate-100">
      <div style={kapsayici} className="flex">
        <div className="relative flex min-w-0 flex-1 items-center justify-center" style={{ paddingTop: gorunum.sablon !== "yok" ? halka * 0.18 : 0 }}>
          <div className="relative" style={{ width: halka, height: halka }}>
            {gorunum.sablon !== "yok" && (
              <div className="pointer-events-none absolute z-10" style={{ width: halka * 0.66, left: "50%", transform: "translateX(-50%)", bottom: `calc(100% - ${halka * 0.045}px)` }}>
                <SablonCizim sablon={gorunum.sablon} />
              </div>
            )}
            <svg viewBox="0 0 200 200" className="h-full w-full -rotate-90" aria-hidden="true" style={gorunum.stil === "parlak" ? { filter: `drop-shadow(0 0 8px ${renk})` } : undefined}>
              {gorunum.stil === "cift" && <circle cx="100" cy="100" r="97" fill="none" stroke={renk} strokeOpacity="0.45" strokeWidth="1.5" />}
              <circle cx="100" cy="100" r={R} fill="none" stroke="currentColor" strokeOpacity="0.12" strokeWidth={gorunum.kalinlik} />
              <circle cx="100" cy="100" r={R} fill="none" stroke={renk} strokeWidth={gorunum.kalinlik} strokeLinecap="round" pathLength={100} strokeDasharray={`${Math.max(0.01, oran * 100)} 100`} />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <p role="timer" aria-label={`${ETIKET[mod]}, kalan süre`} className="font-bold tabular-nums" style={{ fontSize: halka * 0.22 }}>{dakika}:{saniye}</p>
              <p className="text-xs text-slate-400">{ETIKET[mod]}</p>
            </div>
          </div>
        </div>

        <aside className="flex w-44 shrink-0 flex-col justify-center gap-2 pr-4 sm:w-52" style={{ paddingTop: 12, paddingBottom: 12 }}>
          <p className="text-center text-xs text-slate-400">Bugün {bugunSayi} odak</p>
          <div role="tablist" aria-label="Pomodoro modu" className="grid gap-1">
            {(Object.keys(ETIKET) as Mod[]).map((m) => (
              <button key={m} type="button" role="tab" aria-selected={mod === m} onClick={() => modSec(m)}
                className={`min-h-9 rounded-full border border-white/10 text-xs font-semibold ${mod === m ? "text-on-accent" : "text-slate-300"}`}
                style={mod === m ? { backgroundColor: renk, borderColor: renk } : undefined}>
                {ETIKET[m]}
              </button>
            ))}
          </div>
          <button type="button" onClick={baslatDurdur} className="min-h-11 rounded-full text-sm font-semibold text-on-accent" style={{ backgroundColor: renk }}>
            {calisiyor ? "Duraklat" : "Başlat"}
          </button>
          <div className="grid grid-cols-3 gap-1">
            <button type="button" onClick={sifirla} className="min-h-9 rounded-full border border-white/10 text-[11px] font-semibold text-slate-300">Sıfırla</button>
            <button type="button" onClick={() => setPanel(true)} className="min-h-9 rounded-full border border-white/10 text-[11px] font-semibold text-slate-300">Ayar</button>
            <button type="button" onClick={() => router.push("/siralama")} className="min-h-9 rounded-full border border-white/10 text-[11px] font-semibold text-slate-300">Çık</button>
          </div>
        </aside>

        <div className={`absolute inset-0 overflow-hidden ${yerlestir ? "" : "pointer-events-none"}`} aria-hidden={!yerlestir}>
          {gorunenStikerler.map((s) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={s.id} src={s.src} alt="" draggable={false}
              onPointerDown={yerlestir ? (e) => surukleBasla(e, s.id) : undefined}
              onPointerMove={yerlestir ? surukleHareket : undefined}
              onPointerUp={yerlestir ? surukleBitir : undefined}
              onPointerCancel={yerlestir ? surukleBitir : undefined}
              className={`absolute select-none object-contain ${yerlestir ? "cursor-grab" : ""} ${yerlestir && s.id === seciliId ? "rounded-lg outline outline-2 outline-offset-2 outline-cyan-300" : ""}`}
              style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%`, width: s.boyut, height: s.boyut, transform: "translate(-50%, -50%)", touchAction: "none" }} />
          ))}
        </div>

        {yerlestir && (
          <div className="absolute left-3 top-3 z-20 flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-slate-900/95 p-2 text-xs">
            <span className="px-1 text-slate-300">{secili ? "Sürükleyerek yerleştir" : "Bir çıkartmaya dokun"}</span>
            {secili && <>
              <button type="button" aria-label="Küçült" onClick={() => stikerleriKaydet(stikerler.map((s) => (s.id === secili.id ? { ...s, boyut: Math.max(32, s.boyut - 16) } : s)))} className="min-h-9 min-w-9 rounded-full bg-white/10 font-bold">−</button>
              <button type="button" aria-label="Büyüt" onClick={() => stikerleriKaydet(stikerler.map((s) => (s.id === secili.id ? { ...s, boyut: Math.min(280, s.boyut + 16) } : s)))} className="min-h-9 min-w-9 rounded-full bg-white/10 font-bold">+</button>
              <button type="button" onClick={() => { stikerleriKaydet(stikerler.filter((s) => s.id !== secili.id)); setSeciliId(""); }} className="min-h-9 rounded-full bg-white/10 px-3 font-semibold text-rose-300">Sil</button>
            </>}
            <button type="button" onClick={() => { setYerlestir(false); setSeciliId(""); }} className="min-h-9 rounded-full px-4 font-semibold text-on-accent" style={{ backgroundColor: renk }}>Bitti</button>
          </div>
        )}

        {panel && (
          <div role="dialog" aria-label="Pomodoro ayarları" className="absolute inset-y-0 right-0 z-30 w-[min(24rem,70%)] overflow-y-auto border-l border-white/10 bg-slate-900 p-4 text-sm shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Ayarlar</h2>
              <button type="button" onClick={() => setPanel(false)} className="min-h-9 rounded-full bg-white/10 px-4 text-xs font-semibold">Kapat</button>
            </div>

            <h3 className="mt-4 font-semibold">Süreler <span className="text-xs font-normal text-slate-400">· ücretsiz</span></h3>
            <div className="mt-2 grid gap-2">
              {([["odak", "Odak (dk)", 1, 120], ["kisa", "Kısa mola (dk)", 1, 30], ["uzun", "Uzun mola (dk)", 5, 60]] as const).map(([anahtar, etiket, alt, ust]) => (
                <label key={anahtar} className="flex items-center justify-between gap-3">
                  {etiket}
                  <input type="number" inputMode="numeric" min={alt} max={ust} value={sure[anahtar]}
                    onChange={(e) => sureKaydet({ ...sure, [anahtar]: sinirla(Number(e.target.value), alt, ust, STANDART[anahtar]) })}
                    className="min-h-10 w-20 rounded-xl border border-white/10 bg-slate-950 px-3 text-right" />
                </label>
              ))}
              <button type="button" onClick={() => sureKaydet(STANDART)} className="min-h-9 text-left text-xs text-slate-400 underline">Standart süreye dön (25 / 5 / 15)</button>
            </div>

            <h3 className="mt-5 font-semibold">Görünüm <span className="text-xs font-normal text-slate-400">· Destekçi</span></h3>
            {!ozel ? (
              <p className="mt-2 text-sm leading-6 text-slate-300">
                Halka rengi ve kalınlığı, hazır şablonlar ve kendi çıkartmaların Destekçi paketiyle açılır. <Link href="/abonelik" className="text-cyan-300 underline">Destekçi ol</Link>
              </p>
            ) : (
              <div className="mt-2 grid gap-4">
                <fieldset>
                  <legend className="mb-2">Halka rengi</legend>
                  <div className="flex flex-wrap gap-2">
                    {RENKLER.map((r) => (
                      <button key={r.id} type="button" aria-label={r.ad} aria-pressed={kayitliGorunum.renk === r.id} onClick={() => gorunumKaydet({ ...kayitliGorunum, renk: r.id })}
                        className={`h-10 w-10 rounded-full border-2 ${kayitliGorunum.renk === r.id ? "border-white" : "border-transparent"}`} style={{ backgroundColor: r.kod }} />
                    ))}
                  </div>
                </fieldset>
                <fieldset>
                  <legend className="mb-2">Halka kalınlığı</legend>
                  <div className="grid grid-cols-3 gap-1">
                    {KALINLIKLAR.map((k) => (
                      <button key={k.d} type="button" aria-pressed={kayitliGorunum.kalinlik === k.d} onClick={() => gorunumKaydet({ ...kayitliGorunum, kalinlik: k.d })}
                        className={`min-h-9 rounded-full border text-xs font-semibold ${kayitliGorunum.kalinlik === k.d ? "border-cyan-300 text-cyan-300" : "border-white/10 text-slate-300"}`}>{k.ad}</button>
                    ))}
                  </div>
                </fieldset>
                <fieldset>
                  <legend className="mb-2">Halka stili</legend>
                  <div className="grid grid-cols-3 gap-1">
                    {STILLER.map((s) => (
                      <button key={s.id} type="button" aria-pressed={kayitliGorunum.stil === s.id} onClick={() => gorunumKaydet({ ...kayitliGorunum, stil: s.id })}
                        className={`min-h-9 rounded-full border text-xs font-semibold ${kayitliGorunum.stil === s.id ? "border-cyan-300 text-cyan-300" : "border-white/10 text-slate-300"}`}>{s.ad}</button>
                    ))}
                  </div>
                </fieldset>
                <fieldset>
                  <legend className="mb-2">Hazır şablon</legend>
                  <div className="grid grid-cols-3 gap-1">
                    {SABLONLAR.map((s) => (
                      <button key={s.id} type="button" aria-pressed={kayitliGorunum.sablon === s.id} onClick={() => gorunumKaydet({ ...kayitliGorunum, sablon: s.id })}
                        className={`min-h-9 rounded-full border px-1 text-[11px] font-semibold ${kayitliGorunum.sablon === s.id ? "border-cyan-300 text-cyan-300" : "border-white/10 text-slate-300"}`}>{s.ad}</button>
                    ))}
                  </div>
                </fieldset>
                <div>
                  <p className="mb-2">Çıkartmalar</p>
                  <p className="mb-2 text-xs leading-5 text-slate-400">Galerinden bir görsel seç, ekranda istediğin yere koy. Çıkartmalar yalnızca bu cihazda saklanır.</p>
                  <input ref={dosyaRef} type="file" accept="image/*" hidden onChange={(e) => { void stikerEkle(e.target.files?.[0]); e.target.value = ""; }} />
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => dosyaRef.current?.click()} className="min-h-10 rounded-full bg-white/10 px-4 text-xs font-semibold">Galeriden ekle</button>
                    <button type="button" disabled={!stikerler.length} onClick={() => { setPanel(false); setYerlestir(true); }} className="min-h-10 rounded-full px-4 text-xs font-semibold text-on-accent disabled:opacity-40" style={{ backgroundColor: renk }}>Yerleştir ({stikerler.length})</button>
                  </div>
                  {mesaj && <p role="status" className="mt-2 text-xs text-amber-200">{mesaj}</p>}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
