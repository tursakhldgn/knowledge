"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { DERS_LISTESI } from "@/lib/dersler";
import GeriBildirim from "@/components/GeriBildirim";
import { KaiTuyu } from "@/components/KaiTuyu";

const MAKS_METIN = 500;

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

type Anlatim = {
  soru_id: string; soru_baslik: string; soru_ders: string; soru_konu: string;
  anlatim_id: string; anlatim_icerik: string; yazar: string | null; rozet: string | null;
  faydali: number; yetersiz: number; yanlis: number; eslesme: number;
};
type Cevapsiz = { soru_id: string; soru_baslik: string; soru_ders: string; soru_konu: string; eslesme: number };
type Internet = { baslik: string; adres: string; ozet: string; site: string };
type Sorulan = { metin: string; ders: string };
type Sonuc = { anlatimlar: Anlatim[]; cevapsizlar: Cevapsiz[]; internetAcik: boolean };

const kart = "rounded-3xl border border-white/10 bg-slate-900/70 p-4 backdrop-blur";
const ikincil = "inline-flex min-h-11 items-center justify-center rounded-full border border-white/15 px-4 text-sm font-semibold text-slate-200 transition hover:bg-white/10 disabled:opacity-50";

function AnlatimKarti({ a }: { a: Anlatim }) {
  const [acik, setAcik] = useState(false);
  const uzun = a.anlatim_icerik.length > 360 || a.anlatim_icerik.split("\n").length > 6;
  return (
    <article className={kart}>
      <p className="text-xs font-medium text-blue-200">{a.soru_ders} · {a.soru_konu}</p>
      <h3 className="mt-1 text-base font-semibold leading-snug [overflow-wrap:anywhere]">{a.soru_baslik}</h3>
      <p className={`mt-3 whitespace-pre-wrap break-words leading-7 text-slate-200 ${acik || !uzun ? "" : "line-clamp-6"}`}>{a.anlatim_icerik}</p>
      {uzun && <button type="button" onClick={() => setAcik(!acik)} className="mt-1 text-sm font-semibold text-blue-300">{acik ? "Daha az göster" : "Devamını oku"}</button>}
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
        <span>{a.yazar ? `@${a.yazar.replace(/^@/, "")}` : "Bir öğrenci"}</span>
        {a.rozet && <span className="rounded-full bg-amber-400/15 px-2 py-0.5 font-semibold text-amber-300">{a.rozet}</span>}
        {a.faydali + a.yetersiz + a.yanlis > 0
          ? <span>{a.faydali} kişi faydalı buldu{a.yanlis > 0 ? ` · ${a.yanlis} yanlış bilgi işareti` : ""}</span>
          : <span>Henüz oylanmadı</span>}
        <span>%{a.eslesme} eşleşme</span>
      </div>
      <Link href={`/sorular?soru=${a.soru_id}&anlatim=${a.anlatim_id}`} className="mt-3 inline-block text-sm font-semibold text-blue-300">Soruyu ve diğer anlatımları aç</Link>
      <GeriBildirim anlatimId={a.anlatim_id} />
    </article>
  );
}

export default function KaiKocPage() {
  const [oturumKontrolu, setOturumKontrolu] = useState(true);
  const [girisVar, setGirisVar] = useState(false);
  const [metin, setMetin] = useState("");
  const [ders, setDers] = useState("");
  const [yukleniyor, setYukleniyor] = useState(false);
  const [sorulan, setSorulan] = useState<Sorulan | null>(null);
  const [sonuc, setSonuc] = useState<Sonuc | null>(null);
  const [internet, setInternet] = useState<Internet[] | null>(null);
  const [internetYukleniyor, setInternetYukleniyor] = useState(false);
  const [hata, setHata] = useState("");
  const [karsilama, setKarsilama] = useState("");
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

  async function istekAt(govde: Record<string, unknown>) {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) { setGirisVar(false); return null; }
    const yanit = await fetch("/api/kai-koc", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify(govde),
    });
    const sonuc = (await yanit.json().catch(() => ({}))) as Record<string, unknown> & { hata?: string };
    if (!yanit.ok) throw new Error(sonuc.hata ?? "Bir şeyler ters gitti. Tekrar dene.");
    return sonuc;
  }

  async function ara() {
    if (yukleniyor) return;
    const temiz = metin.trim();
    if (temiz.length < 3) { setHata("Sorunu birkaç kelimeyle yaz."); return; }
    setYukleniyor(true);
    setHata("");
    setSonuc(null);
    setInternet(null);
    setSorulan({ metin: temiz, ders });
    setMetin("");
    setTimeout(() => sohbetSonu.current?.scrollIntoView({ behavior: "smooth", block: "end" }), 50);
    try {
      const s = await istekAt({ metin: temiz, ders });
      if (s) setSonuc(s as unknown as Sonuc);
      else setSorulan(null);
      setTimeout(() => sohbetSonu.current?.scrollIntoView({ behavior: "smooth", block: "end" }), 50);
    } catch (e) {
      setHata(e instanceof Error ? e.message : "Bağlantı hatası. İnternetini kontrol edip tekrar dene.");
      setMetin(temiz);
      setSorulan(null);
    } finally {
      setYukleniyor(false);
    }
  }

  async function internetteAra() {
    if (!sorulan || internetYukleniyor) return;
    setInternetYukleniyor(true);
    setHata("");
    try {
      const s = await istekAt({ metin: sorulan.metin, ders: sorulan.ders, internet: true });
      if (s) setInternet((s.internet as Internet[]) ?? []);
      setTimeout(() => sohbetSonu.current?.scrollIntoView({ behavior: "smooth", block: "end" }), 50);
    } catch (e) {
      setHata(e instanceof Error ? e.message : "Bağlantı hatası. İnternetini kontrol edip tekrar dene.");
    } finally {
      setInternetYukleniyor(false);
    }
  }

  function tusaBasildi(olay: React.KeyboardEvent<HTMLTextAreaElement>) {
    // Bilgisayarda Enter gönderir, Shift+Enter yeni satır açar. Telefonda Enter yeni satırdır.
    if (olay.key === "Enter" && !olay.shiftKey && window.matchMedia("(pointer: fine)").matches) {
      olay.preventDefault();
      void ara();
    }
  }

  const sohbetVar = !!sorulan;
  const gonderilebilir = metin.trim().length >= 3 && !yukleniyor;
  const bulundu = !!sonuc && sonuc.anlatimlar.length > 0;
  const sorBaglantisi = sorulan ? `/soru-ekle?baslik=${encodeURIComponent(sorulan.metin.slice(0, 200))}${sorulan.ders ? `&ders=${encodeURIComponent(sorulan.ders)}` : ""}` : "/soru-ekle";

  return (
    <>
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 bg-[linear-gradient(to_bottom,var(--k-slate-950)_0%,var(--k-slate-950)_45%,var(--k-acc-950)_100%)]" />

      <main className="relative z-10 mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 pt-8 text-slate-100 sm:px-6 md:max-w-5xl md:px-8 md:pt-10 lg:max-w-7xl lg:px-10 lg:pt-12">
        {oturumKontrolu ? (
          <div className="flex flex-1 items-center justify-center pb-40">
            <KaiTuyu className="h-14 w-14 animate-pulse" />
          </div>
        ) : !girisVar ? (
          <div className="flex flex-1 flex-col items-center justify-center pb-40 text-center">
            <KaiTuyu className="h-14 w-14" />
            <h1 className="mt-6 text-3xl font-light tracking-tight sm:text-4xl">KAI Koç</h1>
            <p className="mt-3 max-w-sm text-slate-300">Takıldığın soruyu yaz, toplulukta çözülmüş benzerlerini bulalım. Başlamak için giriş yapmalısın.</p>
            <Link href="/giris" className="mt-6 rounded-full bg-blue-600 px-6 py-3 font-semibold text-on-accent transition hover:bg-blue-500">Giriş / Kayıt</Link>
          </div>
        ) : !sohbetVar ? (
          <div className="flex flex-1 flex-col items-center justify-center pb-40 text-center md:grid md:grid-cols-[minmax(0,1.1fr)_minmax(18rem,0.9fr)] md:items-center md:gap-8 md:pb-48 md:text-left lg:gap-16">
            <section className="flex flex-col items-center md:items-start">
              <div className="mb-5 flex items-center gap-3 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-blue-200 md:mb-7">
                <KaiTuyu className="h-7 w-7" />
                <span>Topluluk destekli öğrenme</span>
              </div>
              <h1 className="min-h-[2.5rem] max-w-2xl text-3xl font-light leading-tight tracking-tight sm:text-5xl md:text-5xl lg:text-6xl">{karsilama}</h1>
              <p className="mt-5 max-w-xl text-sm leading-7 text-slate-400 md:text-base md:leading-8">Sorunu yaz. Öğrencilerin çözdüğü ve en çok beğenilen anlatımları senin için bulayım.</p>
              <p className="mt-3 max-w-xl text-xs leading-6 text-slate-500 md:text-sm">Cevaplar yapay zekâdan değil, topluluktan gelir. Oyları ve rozeti kontrol et.</p>
            </section>

            <aside className="mt-9 hidden w-full rounded-[2rem] border border-white/10 bg-slate-900/45 p-6 text-left shadow-2xl shadow-black/10 backdrop-blur md:block md:p-7 lg:p-8">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-300">KAI Koç nasıl çalışır?</p>
              <h2 className="mt-3 text-xl font-semibold tracking-tight text-slate-100 lg:text-2xl">Benzer sorular, gerçek öğrenci anlatımları.</h2>
              <div className="mt-6 space-y-5">
                <div className="flex gap-4">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-400/10 text-sm font-semibold text-blue-200">1</span>
                  <p className="pt-1 text-sm leading-6 text-slate-300">Sorunu ve istersen dersini seçerek yaz.</p>
                </div>
                <div className="flex gap-4">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-400/10 text-sm font-semibold text-blue-200">2</span>
                  <p className="pt-1 text-sm leading-6 text-slate-300">Toplulukta eşleşen anlatımları ve oyları incele.</p>
                </div>
                <div className="flex gap-4">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-400/10 text-sm font-semibold text-blue-200">3</span>
                  <p className="pt-1 text-sm leading-6 text-slate-300">Takılırsan soruyu topluluğa yönlendir.</p>
                </div>
              </div>
              <div className="mt-7 rounded-2xl border border-white/10 bg-white/[0.035] px-4 py-3 text-xs leading-5 text-slate-400">
                Sorun Knowledge içinde aranır. İnternet aramasını ayrıca seçmediğin sürece dışarı gönderilmez.
              </div>
            </aside>
          </div>
        ) : (
          <div className="flex-1 pb-56 md:pb-48 lg:grid lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start lg:gap-8 lg:pb-44">
            <div className="min-w-0 space-y-6 lg:mx-auto lg:w-full lg:max-w-4xl">
              <div className="flex justify-end">
                <div className="max-w-[85%] space-y-2 rounded-3xl rounded-br-lg bg-white/10 px-4 py-3 md:max-w-[75%] md:px-5 md:py-4">
                  {sorulan.ders && <p className="text-xs font-medium text-blue-200">{sorulan.ders}</p>}
                  <p className="whitespace-pre-wrap break-words">{sorulan.metin}</p>
                </div>
              </div>

              <div className="flex gap-3 md:gap-4" aria-live="polite">
                <KaiTuyu className={`mt-1 h-7 w-7 shrink-0 md:h-9 md:w-9 ${yukleniyor ? "animate-pulse" : ""}`} />
                <div className="min-w-0 flex-1 space-y-4 md:space-y-5">
                {yukleniyor && !sonuc && <p className="pt-1.5 text-slate-400">Toplulukta aranıyor<span className="animate-pulse">...</span></p>}

                {sonuc && bulundu && (
                  <>
                    <p className="pt-1.5 text-slate-200">Toplulukta {sonuc.anlatimlar.length} anlatım buldum. En iyisi en üstte.</p>
                    {sonuc.anlatimlar.map((a) => <AnlatimKarti key={a.anlatim_id} a={a} />)}
                    <p className="text-xs text-slate-500">Anlatımları öğrenciler yazdı, hata olabilir. Oylara ve rozete göre karar ver.</p>
                  </>
                )}

                {sonuc && !bulundu && (
                  <div className={kart}>
                    <p className="font-semibold">Toplulukta bu soruya uygun bir anlatım bulamadım.</p>
                    <p className="mt-1 text-sm text-slate-400">Soruyu toplulukta paylaşırsan öğrenciler anlatır. Kelimeleri değiştirip yeniden de arayabilirsin.</p>
                  </div>
                )}

                {sonuc && sonuc.cevapsizlar.length > 0 && (
                  <div className={kart}>
                    <p className="text-sm font-semibold">Benzer sorular henüz cevapsız</p>
                    <ul className="mt-2 divide-y divide-white/10">
                      {sonuc.cevapsizlar.map((c) => (
                        <li key={c.soru_id} className="py-2">
                          <Link href={`/sorular?soru=${c.soru_id}`} className="block text-sm text-slate-200 [overflow-wrap:anywhere] hover:text-blue-300">{c.soru_baslik}</Link>
                          <p className="text-xs text-slate-500">{c.soru_ders} · {c.soru_konu} · İlk anlatan sen ol</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {sonuc && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={sorBaglantisi} className="inline-flex min-h-11 items-center justify-center rounded-full bg-blue-600 px-5 text-sm font-semibold text-on-accent transition hover:bg-blue-500">{bulundu ? "Hâlâ anlamadım, topluluğa sor" : "Soruyu topluluğa sor"}</Link>
                    {!bulundu && sonuc.internetAcik && !internet && (
                      <button type="button" onClick={() => void internetteAra()} disabled={internetYukleniyor} className={ikincil}>{internetYukleniyor ? "Aranıyor..." : "İnternette ara"}</button>
                    )}
                  </div>
                )}

                {internet && (
                  <div className={kart}>
                    <p className="text-sm font-semibold">İnternet sonuçları</p>
                    {internet.length === 0 ? (
                      <p className="mt-2 text-sm text-slate-400">İnternette de uygun bir sonuç bulamadım.</p>
                    ) : (
                      <ul className="mt-2 divide-y divide-white/10">
                        {internet.map((r) => (
                          <li key={r.adres} className="py-3">
                            <a href={r.adres} target="_blank" rel="noopener noreferrer nofollow" className="block text-sm font-semibold text-blue-300 [overflow-wrap:anywhere]">{r.baslik || r.site}</a>
                            <p className="text-xs text-slate-500">{r.site}</p>
                            {r.ozet && <p className="mt-1 text-sm text-slate-300">{r.ozet}</p>}
                          </li>
                        ))}
                      </ul>
                    )}
                    <p className="mt-2 text-xs text-slate-500">Bunlar dış sitelerdir; içeriklerini Knowledge denetlemez. Bilmediğin sitelere kişisel bilgi girme.</p>
                  </div>
                )}
                </div>
              </div>
              <div ref={sohbetSonu} className="scroll-mb-56" />
            </div>

            <aside className="sticky top-24 mt-8 hidden space-y-4 lg:block">
              <div className="rounded-[1.75rem] border border-white/10 bg-slate-900/55 p-5 backdrop-blur">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-300">Daha iyi eşleşme için</p>
                <ul className="mt-4 space-y-3 text-sm leading-6 text-slate-300">
                  <li className="flex gap-3"><span className="text-blue-300">01</span><span>Sorunun önemli kelimelerini açıkça yaz.</span></li>
                  <li className="flex gap-3"><span className="text-blue-300">02</span><span>Bir ders seçerek sonuçları daralt.</span></li>
                  <li className="flex gap-3"><span className="text-blue-300">03</span><span>Başka ifadelerle tekrar aramayı dene.</span></li>
                </ul>
              </div>
              <div className="rounded-[1.75rem] border border-blue-300/15 bg-blue-400/[0.06] p-5">
                <p className="font-semibold text-slate-100">Topluluk anlatımları</p>
                <p className="mt-2 text-sm leading-6 text-slate-400">Yanıtları öğrenciler yazar. Karar verirken eşleşme oranına, oylara ve rozete göz at.</p>
              </div>
            </aside>
          </div>
        )}
      </main>

      {girisVar && (
        <div className="fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 px-4 lg:bottom-6 lg:left-[max(2.5rem,calc((100vw-80rem)/2+2.5rem))] lg:right-auto lg:w-[min(54rem,calc(100vw-26rem))] lg:px-0">
          <div className="mx-auto w-full max-w-2xl md:max-w-4xl lg:mx-0 lg:max-w-none">
            {hata && <p role="alert" className="mb-2 rounded-2xl border border-rose-400/30 bg-rose-950/80 px-4 py-2.5 text-sm text-rose-100 backdrop-blur">{hata}</p>}

            <div className="mb-2 flex items-center gap-2 px-1">
              <label htmlFor="kai-ders" className="sr-only">Ders</label>
              <select id="kai-ders" value={ders} onChange={(e) => setDers(e.target.value)} className="max-w-[60%] truncate rounded-full border border-white/15 bg-slate-900/80 px-3 py-1.5 text-xs text-slate-200 outline-none backdrop-blur focus:border-blue-400">
                <option value="">Ders: hepsi</option>
                {DERS_LISTESI.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>

            <div className="rounded-[1.75rem] border border-white/15 bg-slate-800/70 p-2 shadow-2xl shadow-black/40 backdrop-blur-xl md:p-3">
              <div className="flex items-end gap-1">
                <textarea
                  ref={yazmaAlani}
                  value={metin}
                  onChange={(e) => setMetin(e.target.value)}
                  onKeyDown={tusaBasildi}
                  maxLength={MAKS_METIN}
                  rows={1}
                  aria-label="Sorunu yaz"
                  placeholder="KAI'ya Sor"
                  className="max-h-32 min-w-0 flex-1 resize-none bg-transparent px-3 py-[0.7rem] text-base leading-6 text-slate-100 outline-none placeholder:text-slate-400"
                />
                <button type="button" onClick={() => void ara()} disabled={!gonderilebilir} aria-label="Ara" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-600 text-on-accent transition hover:bg-blue-500 disabled:bg-white/10 disabled:text-slate-500">
                  {yukleniyor ? (
                    <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  ) : (
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
                  )}
                </button>
              </div>
            </div>
            <p className="mt-2 px-2 text-center text-[11px] leading-4 text-slate-500">
              Cevaplar öğrencilerin yazdığı anlatımlardan gelir. Soru Knowledge içinde aranır; “İnternette ara”yı seçersen arama hizmetine gönderilir. <Link href="/gizlilik" className="underline">Gizlilik</Link>
            </p>
          </div>
        </div>
      )}
    </>
  );
}
