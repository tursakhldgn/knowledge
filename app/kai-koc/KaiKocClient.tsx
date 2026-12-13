"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { DERS_LISTESI } from "@/lib/dersler";

const MAKS_KENAR = 1600;

// {ad} yerine kullanıcının takma adı gelir. Her gün listeden bir cümle seçilir.
const KARSILAMALAR = [
  "Hoş Geldin {ad}",
  "Bugün Neye Kafa Yoruyoruz {ad}?",
  "Kahven Hazırsa Başlayalım",
  "Seni Tekrar Görmek Çok İyi {ad}",
  "Hadi Biraz Çalışalım {ad}",
  "Takıldığın Soruyu Birlikte Çözelim",
  "Bugün Bir Soru Daha Devirelim {ad}",
];

function bugununKarsilamasi(ad: string): string {
  const simdi = new Date();
  // Yerel takvim gününe göre sabit: gün boyunca değişmez, ertesi gün bir sonrakine geçer.
  const gunNo = Math.floor(Date.UTC(simdi.getFullYear(), simdi.getMonth(), simdi.getDate()) / 86_400_000);
  return KARSILAMALAR[gunNo % KARSILAMALAR.length].replace("{ad}", ad || "şampiyon");
}

function gorseliKucult(dosya: File): Promise<string> {
  return new Promise((coz, reddet) => {
    const adres = URL.createObjectURL(dosya);
    const resim = new window.Image();
    resim.onload = () => {
      const oran = Math.min(1, MAKS_KENAR / Math.max(resim.width, resim.height));
      const tuval = document.createElement("canvas");
      tuval.width = Math.round(resim.width * oran);
      tuval.height = Math.round(resim.height * oran);
      const baglam = tuval.getContext("2d");
      if (!baglam) { URL.revokeObjectURL(adres); reddet(new Error("canvas")); return; }
      baglam.fillStyle = "#ffffff";
      baglam.fillRect(0, 0, tuval.width, tuval.height);
      baglam.drawImage(resim, 0, 0, tuval.width, tuval.height);
      URL.revokeObjectURL(adres);
      coz(tuval.toDataURL("image/jpeg", 0.85));
    };
    resim.onerror = () => { URL.revokeObjectURL(adres); reddet(new Error("resim")); };
    resim.src = adres;
  });
}

function Yildiz({ className }: { className?: string }) {
  const kimlik = `kai-yildiz-${useId().replace(/:/g, "")}`;
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className}>
      <defs>
        <linearGradient id={kimlik} x1="4" y1="3" x2="20" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#7dd3fc" />
          <stop offset="0.55" stopColor="#3b82f6" />
          <stop offset="1" stopColor="#8b5cf6" />
        </linearGradient>
      </defs>
      <path fill={`url(#${kimlik})`} d="M10.5 2.5l2 6 6 2-6 2-2 6-2-6-6-2 6-2 2-6Z" />
      <path fill={`url(#${kimlik})`} d="M19 14.5l.8 2.7 2.7.8-2.7.8-.8 2.7-.8-2.7-2.7-.8 2.7-.8.8-2.7Z" />
    </svg>
  );
}

type Sorulan = { metin: string; gorsel: string; ders: string };

export default function KaiKocPage() {
  const [oturumKontrolu, setOturumKontrolu] = useState(true);
  const [girisVar, setGirisVar] = useState(false);
  const [metin, setMetin] = useState("");
  const [ders, setDers] = useState("");
  const [gorsel, setGorsel] = useState("");
  const [yukleniyor, setYukleniyor] = useState(false);
  const [sorulan, setSorulan] = useState<Sorulan | null>(null);
  const [cevap, setCevap] = useState("");
  const [hata, setHata] = useState("");
  const [kopyalandi, setKopyalandi] = useState(false);
  const [karsilama, setKarsilama] = useState("");
  const dosyaGirdisi = useRef<HTMLInputElement>(null);
  const yazmaAlani = useRef<HTMLTextAreaElement>(null);
  const sohbetSonu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let etkin = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!etkin) return;
      setGirisVar(!!data.session);
      setOturumKontrolu(false);
      const kullaniciId = data.session?.user.id;
      let ad = "";
      if (kullaniciId) {
        const { data: profil } = await supabase.from("profiller").select("takma_ad").eq("kullanici_id", kullaniciId).maybeSingle();
        ad = (profil?.takma_ad ?? "").replace(/^@/, "").trim();
      }
      if (etkin) setKarsilama(bugununKarsilamasi(ad));
    });
    return () => { etkin = false; };
  }, []);

  useEffect(() => {
    const alan = yazmaAlani.current;
    if (!alan) return;
    alan.style.height = "auto";
    alan.style.height = `${Math.min(alan.scrollHeight, 128)}px`;
  }, [metin]);

  async function dosyaSecildi(olay: React.ChangeEvent<HTMLInputElement>) {
    const dosya = olay.target.files?.[0];
    olay.target.value = "";
    if (!dosya) return;
    if (!dosya.type.startsWith("image/")) { setHata("Lütfen bir görsel seç."); return; }
    try {
      setGorsel(await gorseliKucult(dosya));
      setHata("");
    } catch {
      setHata("Görsel açılamadı. Başka bir fotoğraf dene.");
    }
  }

  async function cozdur() {
    if (yukleniyor) return;
    if (!metin.trim() && !gorsel) { setHata("Soruyu yaz ya da fotoğrafını ekle."); return; }
    const gonderilen: Sorulan = { metin: metin.trim(), gorsel, ders };
    setYukleniyor(true);
    setHata("");
    setCevap("");
    setSorulan(gonderilen);
    setMetin("");
    setGorsel("");
    setTimeout(() => sohbetSonu.current?.scrollIntoView({ behavior: "smooth", block: "end" }), 50);
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) { setGirisVar(false); return; }
      const yanit = await fetch("/api/kai-koc", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify(gonderilen),
      });
      if (!yanit.ok) {
        const sonuc = (await yanit.json().catch(() => ({}))) as { hata?: string };
        setHata(sonuc.hata ?? "Bir şeyler ters gitti. Tekrar dene.");
        // Soru kaybolmasın: yazı alanına geri koy.
        setMetin(gonderilen.metin);
        setGorsel(gonderilen.gorsel);
        setSorulan(null);
        return;
      }
      if (!yanit.body) throw new Error("Yanıt akışı başlatılamadı. Tekrar dene.");

      const okuyucu = yanit.body.getReader();
      const cozkodlayici = new TextDecoder();
      let kalan = "";
      let biriken = "";
      const blokIsle = (blok: string) => {
        const hamVeri = blok.split(/\r?\n/)
          .filter((satir) => satir.startsWith("data:"))
          .map((satir) => satir.slice(5).trimStart())
          .join("\n");
        if (!hamVeri || hamVeri === "[DONE]") return;
        const parcaliYanit = JSON.parse(hamVeri) as { text?: string; hata?: string };
        if (parcaliYanit.hata) throw new Error(parcaliYanit.hata);
        if (parcaliYanit.text) {
          biriken += parcaliYanit.text;
          setCevap(biriken);
        }
      };

      while (true) {
        const { done, value } = await okuyucu.read();
        if (done) break;
        kalan += cozkodlayici.decode(value, { stream: true });
        const bloklar = kalan.split(/\r?\n\r?\n/);
        kalan = bloklar.pop() ?? "";
        for (const blok of bloklar) blokIsle(blok);
      }
      kalan += cozkodlayici.decode();
      if (kalan.trim()) blokIsle(kalan);
      if (!biriken.trim()) throw new Error("KAI Koç boş cevap döndürdü. Tekrar dene.");
      setTimeout(() => sohbetSonu.current?.scrollIntoView({ behavior: "smooth", block: "end" }), 50);
    } catch (error) {
      setHata(error instanceof Error ? error.message : "Bağlantı hatası. İnternetini kontrol edip tekrar dene.");
      setMetin(gonderilen.metin);
      setGorsel(gonderilen.gorsel);
      setSorulan(null);
    } finally {
      setYukleniyor(false);
    }
  }

  async function kopyala() {
    try {
      await navigator.clipboard.writeText(cevap);
      setKopyalandi(true);
      setTimeout(() => setKopyalandi(false), 2000);
    } catch {
      setHata("Kopyalanamadı.");
    }
  }

  function tusaBasildi(olay: React.KeyboardEvent<HTMLTextAreaElement>) {
    // Bilgisayarda Enter gönderir, Shift+Enter yeni satır açar. Telefonda Enter yeni satırdır.
    if (olay.key === "Enter" && !olay.shiftKey && window.matchMedia("(pointer: fine)").matches) {
      olay.preventDefault();
      void cozdur();
    }
  }

  const sohbetVar = !!sorulan;
  const gonderilebilir = (!!metin.trim() || !!gorsel) && !yukleniyor;

  return (
    <>
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 bg-[linear-gradient(to_bottom,var(--k-slate-950)_0%,var(--k-slate-950)_45%,var(--k-acc-950)_100%)]" />

      <main className="relative z-10 mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 pt-8 text-slate-100 sm:px-6">
        {oturumKontrolu ? (
          <div className="flex flex-1 items-center justify-center pb-40">
            <Yildiz className="h-14 w-14 animate-pulse" />
          </div>
        ) : !girisVar ? (
          <div className="flex flex-1 flex-col items-center justify-center pb-40 text-center">
            <Yildiz className="h-14 w-14" />
            <h1 className="mt-6 text-3xl font-light tracking-tight sm:text-4xl">KAI Koç</h1>
            <p className="mt-3 max-w-sm text-slate-300">Yapamadığın soruyu yükle, yapay zekâdan anında çözüm al. Başlamak için giriş yapmalısın.</p>
            <Link href="/giris" className="mt-6 rounded-full bg-blue-600 px-6 py-3 font-semibold text-on-accent transition hover:bg-blue-500">Giriş / Kayıt</Link>
          </div>
        ) : !sohbetVar ? (
          <div className="flex flex-1 flex-col items-center justify-center pb-40 text-center">
            <Yildiz className="h-14 w-14" />
            <h1 className="mt-6 min-h-[2.5rem] max-w-xl text-3xl font-light leading-tight tracking-tight sm:text-5xl">{karsilama}</h1>
            <p className="mt-4 text-sm text-slate-400">Sorunun fotoğrafını ekle ya da yaz, adım adım çözelim.</p>
            <Link href="/abonelik" className="mt-5 rounded-full border border-white/15 px-5 py-2.5 text-sm font-semibold text-slate-200 hover:border-white/30">Paketler</Link>
            <p className="mt-2 text-xs text-slate-500">KAI bir yapay zekâdır, hata yapabilir.</p>
          </div>
        ) : (
          <div className="flex-1 space-y-8 pb-56 lg:pb-44">
            <div className="flex justify-end">
              <div className="max-w-[85%] space-y-2 rounded-3xl rounded-br-lg bg-white/10 px-4 py-3">
                {sorulan.gorsel && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={sorulan.gorsel} alt="Gönderdiğin soru" className="max-h-64 w-full rounded-2xl bg-white object-contain" />
                )}
                {sorulan.ders && <p className="text-xs font-medium text-blue-200">{sorulan.ders}</p>}
                {sorulan.metin && <p className="whitespace-pre-wrap break-words">{sorulan.metin}</p>}
              </div>
            </div>

            <div className="flex gap-3" aria-live="polite">
              <Yildiz className={`mt-1 h-7 w-7 shrink-0 ${yukleniyor ? "animate-pulse" : ""}`} />
              <div className="min-w-0 flex-1">
                {yukleniyor && !cevap ? (
                  <p className="pt-1.5 text-slate-400">KAI düşünüyor<span className="animate-pulse">...</span></p>
                ) : (
                  <>
                    <div className="whitespace-pre-wrap break-words leading-7 text-slate-100">{cevap}</div>
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <button type="button" onClick={() => void kopyala()} className="rounded-full border border-white/15 px-4 py-2 text-sm text-slate-200 transition hover:bg-white/10">{kopyalandi ? "Kopyalandı" : "Kopyala"}</button>
                      <Link href="/soru-ekle" className="rounded-full border border-white/15 px-4 py-2 text-sm text-slate-200 transition hover:bg-white/10">Hâlâ anlamadım, topluluğa sor</Link>
                    </div>
                    <p className="mt-4 text-xs text-slate-500">KAI Koç hata yapabilir. Önemli yerleri kendin de kontrol et.</p>
                  </>
                )}
              </div>
            </div>
            <div ref={sohbetSonu} className="scroll-mb-56" />
          </div>
        )}
      </main>

      {girisVar && (
        <div className="fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 px-4 lg:bottom-6">
          <div className="mx-auto w-full max-w-2xl">
            {hata && <p role="alert" className="mb-2 rounded-2xl border border-rose-400/30 bg-rose-950/80 px-4 py-2.5 text-sm text-rose-100 backdrop-blur">{hata}</p>}

            <div className="mb-2 flex items-center gap-2 px-1">
              <label htmlFor="kai-ders" className="sr-only">Ders</label>
              <select id="kai-ders" value={ders} onChange={(e) => setDers(e.target.value)} className="max-w-[60%] truncate rounded-full border border-white/15 bg-slate-900/80 px-3 py-1.5 text-xs text-slate-200 outline-none backdrop-blur focus:border-blue-400">
                <option value="">Ders: KAI anlasın</option>
                {DERS_LISTESI.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>

            <div className="rounded-[1.75rem] border border-white/15 bg-slate-800/70 p-2 shadow-2xl shadow-black/40 backdrop-blur-xl">
              {gorsel && (
                <div className="relative mb-2 ml-1 mt-1 inline-block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={gorsel} alt="Eklenen soru fotoğrafı" className="h-20 w-20 rounded-2xl bg-white object-cover" />
                  <button type="button" onClick={() => setGorsel("")} aria-label="Fotoğrafı kaldır" className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-black text-sm font-bold text-on-accent ring-1 ring-white/30 hover:bg-slate-800">×</button>
                </div>
              )}
              <div className="flex items-end gap-1">
                <input ref={dosyaGirdisi} type="file" accept="image/*" onChange={dosyaSecildi} className="hidden" aria-label="Soru fotoğrafı seç" />
                <button type="button" onClick={() => dosyaGirdisi.current?.click()} aria-label="Soru fotoğrafı ekle" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-200 transition hover:bg-white/10">
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="h-6 w-6"><path d="M12 5v14M5 12h14" /></svg>
                </button>
                <textarea
                  ref={yazmaAlani}
                  value={metin}
                  onChange={(e) => setMetin(e.target.value)}
                  onKeyDown={tusaBasildi}
                  maxLength={4000}
                  rows={1}
                  aria-label="Sorunu yaz"
                  placeholder="KAI'ya Sor"
                  className="max-h-32 min-w-0 flex-1 resize-none bg-transparent px-2 py-[0.7rem] text-base leading-6 text-slate-100 outline-none placeholder:text-slate-400"
                />
                <button type="button" onClick={() => void cozdur()} disabled={!gonderilebilir} aria-label="Çözümü al" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-600 text-on-accent transition hover:bg-blue-500 disabled:bg-white/10 disabled:text-slate-500">
                  {yukleniyor ? (
                    <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  ) : (
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
                  )}
                </button>
              </div>
            </div>
            <p className="mt-2 px-2 text-center text-[11px] leading-4 text-slate-500">
              KAI hata yapabilir. Sorun, yanıt için yapay zekâ sağlayıcısına gönderilir; fotoğrafta adın ya da yüzün olmasın. <Link href="/gizlilik" className="underline">Gizlilik</Link>
            </p>
          </div>
        </div>
      )}
    </>
  );
}
