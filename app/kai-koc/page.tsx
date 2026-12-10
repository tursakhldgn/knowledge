"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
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

export default function KaiKocPage() {
  const [oturumKontrolu, setOturumKontrolu] = useState(true);
  const [girisVar, setGirisVar] = useState(false);
  const [metin, setMetin] = useState("");
  const [ders, setDers] = useState("");
  const [gorsel, setGorsel] = useState("");
  const [yukleniyor, setYukleniyor] = useState(false);
  const [cevap, setCevap] = useState("");
  const [hata, setHata] = useState("");
  const [kopyalandi, setKopyalandi] = useState(false);
  const [karsilama, setKarsilama] = useState("");
  const dosyaGirdisi = useRef<HTMLInputElement>(null);
  const sonucAlani = useRef<HTMLElement>(null);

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
    if (!metin.trim() && !gorsel) { setHata("Soruyu yaz ya da fotoğrafını yükle."); return; }
    setYukleniyor(true);
    setHata("");
    setCevap("");
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) { setGirisVar(false); return; }
      const yanit = await fetch("/api/kai-koc", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({ metin, ders, gorsel }),
      });
      const sonuc = (await yanit.json().catch(() => ({}))) as { cevap?: string; hata?: string };
      if (!yanit.ok || !sonuc.cevap) {
        setHata(sonuc.hata ?? "Bir şeyler ters gitti. Tekrar dene.");
        return;
      }
      setCevap(sonuc.cevap);
      setTimeout(() => sonucAlani.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    } catch {
      setHata("Bağlantı hatası. İnternetini kontrol edip tekrar dene.");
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

  function temizle() {
    setMetin("");
    setGorsel("");
    setCevap("");
    setHata("");
  }

  return (
    <main className="relative mx-auto w-full max-w-2xl flex-1 px-4 pb-32 pt-8 text-slate-100 sm:px-6">
      {karsilama && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 flex items-center justify-center px-6">
          <p className="max-w-4xl text-center text-5xl font-extrabold leading-tight tracking-tight text-blue-200/[0.12] sm:text-7xl">{karsilama}</p>
        </div>
      )}
      <header className="relative z-10 mb-6">
        <p className="inline-flex items-center gap-2 rounded-full border border-blue-400/20 bg-blue-500/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-blue-200">
          <span aria-hidden="true">✦</span> Yapay zekâ koçun
        </p>
        <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">KAI Koç</h1>
        <p className="mt-2 text-slate-300">Yapamadığın soruyu yükle, yapay zekâdan anında adım adım çözüm al.</p>
      </header>

      {oturumKontrolu ? (
        <div className="h-48 animate-pulse relative z-10 rounded-2xl border border-white/10 bg-[#171922]/75 backdrop-blur-sm" />
      ) : !girisVar ? (
        <div className="relative z-10 rounded-2xl border border-white/10 bg-[#171922]/75 backdrop-blur-sm p-6 text-center">
          <p className="font-semibold">KAI Koç&apos;u kullanmak için giriş yapmalısın.</p>
          <Link href="/giris" className="mt-4 inline-block rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white transition hover:bg-blue-500">Giriş / Kayıt</Link>
        </div>
      ) : (
        <>
          <section className="space-y-4 relative z-10 rounded-2xl border border-white/10 bg-[#171922]/75 backdrop-blur-sm p-4 sm:p-5">
            <div>
              <label htmlFor="kai-ders" className="mb-1.5 block text-sm font-medium text-slate-300">Ders (isteğe bağlı)</label>
              <select id="kai-ders" value={ders} onChange={(e) => setDers(e.target.value)} className="w-full rounded-xl border border-white/10 bg-[#0d0e12] px-3 py-3 text-slate-100 outline-none focus:border-blue-400">
                <option value="">Seçme, KAI anlasın</option>
                {DERS_LISTESI.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>

            <div>
              <span className="mb-1.5 block text-sm font-medium text-slate-300">Sorunun fotoğrafı</span>
              <input ref={dosyaGirdisi} type="file" accept="image/*" onChange={dosyaSecildi} className="hidden" aria-label="Soru fotoğrafı seç" />
              {gorsel ? (
                <div className="relative overflow-hidden rounded-xl border border-white/10 bg-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={gorsel} alt="Yüklenen soru" className="max-h-80 w-full object-contain" />
                  <button type="button" onClick={() => setGorsel("")} aria-label="Fotoğrafı kaldır" className="absolute right-2 top-2 rounded-full bg-black/70 px-3 py-1.5 text-sm font-semibold text-white hover:bg-black">Kaldır</button>
                </div>
              ) : (
                <button type="button" onClick={() => dosyaGirdisi.current?.click()} className="flex w-full flex-col items-center gap-2 rounded-xl border border-dashed border-white/20 bg-[#0d0e12] px-4 py-8 text-slate-300 transition hover:border-blue-400 hover:text-white">
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-8 w-8"><path d="M4 8h3l2-3h6l2 3h3v11H4V8Z" /><circle cx="12" cy="13" r="3.5" /></svg>
                  <span className="font-semibold">Fotoğraf çek ya da yükle</span>
                  <span className="text-xs text-slate-500">Soru net ve düz çekilirse daha iyi çözülür</span>
                </button>
              )}
            </div>

            <div>
              <label htmlFor="kai-metin" className="mb-1.5 block text-sm font-medium text-slate-300">Soru ya da notun</label>
              <textarea id="kai-metin" value={metin} onChange={(e) => setMetin(e.target.value)} maxLength={4000} rows={4} placeholder="Soruyu yazabilir ya da neyi anlamadığını belirtebilirsin. Örn: 3. adımı anlamadım." className="w-full resize-y rounded-xl border border-white/10 bg-[#0d0e12] px-3 py-3 text-slate-100 outline-none placeholder:text-slate-500 focus:border-blue-400" />
            </div>

            {hata && <p role="alert" className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2.5 text-sm text-rose-200">{hata}</p>}

            <button type="button" onClick={() => void cozdur()} disabled={yukleniyor} className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3.5 font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-60">
              {yukleniyor ? (<><span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />KAI düşünüyor...</>) : "Çözümü al"}
            </button>
          </section>

          {cevap && (
            <section ref={sonucAlani} aria-live="polite" className="mt-6 scroll-mt-4 relative z-10 rounded-2xl border border-blue-400/20 bg-[#171922]/75 backdrop-blur-sm p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="font-bold text-blue-200">✦ KAI Koç&apos;un çözümü</h2>
                <button type="button" onClick={() => void kopyala()} className="rounded-lg border border-white/10 px-3 py-1.5 text-sm text-slate-300 hover:bg-white/10">{kopyalandi ? "Kopyalandı" : "Kopyala"}</button>
              </div>
              <div className="whitespace-pre-wrap break-words leading-7 text-slate-100">{cevap}</div>
              <p className="mt-4 border-t border-white/10 pt-3 text-xs text-slate-500">KAI Koç hata yapabilir. Önemli yerleri kendin de kontrol et.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={temizle} className="rounded-xl bg-white/10 px-4 py-2.5 text-sm font-semibold hover:bg-white/15">Yeni soru</button>
                <Link href="/soru-ekle" className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-white/10">Hâlâ anlamadım, topluluğa sor</Link>
              </div>
            </section>
          )}
        </>
      )}
    </main>
  );
}
