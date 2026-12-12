"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { DERS_LISTESI } from "@/lib/dersler";

type QuizSorusu = { question: string; options: string[]; answer_index: number; explanation: string };
type VideoAnalizi = { title: string; detected_level: string; level_reason: string; summary: string; notes: string[]; quiz: QuizSorusu[] };
type VideoKaydi = {
  id: string; youtube_video_id: string; youtube_url: string; baslik: string; ders: string | null;
  hedef_seviye: string; algilanan_seviye: string; seviye_aciklamasi: string; ozet: string;
  notlar: string[]; quiz: QuizSorusu[]; olusturma_tarihi: string;
};

const SEVIYELER = [
  ["auto", "KAI videodan tahmin et"], ["ortaokul", "Ortaokul"], ["9", "9. sınıf"],
  ["10", "10. sınıf"], ["11", "11. sınıf"], ["12", "12. sınıf"], ["tyt", "TYT"], ["ayt", "AYT"],
] as const;
const alan = "w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

export default function VideoNotlariPage() {
  const [kullaniciId, setKullaniciId] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [ders, setDers] = useState("");
  const [seviye, setSeviye] = useState("auto");
  const [quizIste, setQuizIste] = useState(true);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [gecenSure, setGecenSure] = useState(0);
  const [analiz, setAnaliz] = useState<VideoAnalizi | null>(null);
  const [videoId, setVideoId] = useState("");
  const [quizCevaplari, setQuizCevaplari] = useState<Record<number, number>>({});
  const [kayitlar, setKayitlar] = useState<VideoKaydi[]>([]);
  const [mesaj, setMesaj] = useState("");
  const [mesajHata, setMesajHata] = useState(false);

  useEffect(() => {
    if (!yukleniyor) return;
    const baslangic = Date.now();
    const zamanlayici = window.setInterval(() => setGecenSure(Math.floor((Date.now() - baslangic) / 1000)), 1000);
    return () => window.clearInterval(zamanlayici);
  }, [yukleniyor]);

  useEffect(() => {
    let etkin = true;
    void (async () => {
      const { data } = await supabase.auth.getSession();
      if (!etkin) return;
      const id = data.session?.user.id ?? "";
      setKullaniciId(id);
      if (!id) return;
      const { data: rows, error } = await supabase.from("video_kaynaklari").select("*").order("olusturma_tarihi", { ascending: false }).limit(30);
      if (etkin && !error) setKayitlar((rows ?? []) as VideoKaydi[]);
    })();
    return () => { etkin = false; };
  }, []);

  async function analizEt(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!kullaniciId) { setMesaj("Video analizi için önce giriş yapmalısın."); setMesajHata(true); return; }
    setGecenSure(0);
    setYukleniyor(true); setMesaj(""); setAnaliz(null); setQuizCevaplari({});
    try {
      const { data: oturum } = await supabase.auth.getSession();
      const token = oturum.session?.access_token;
      if (!token) throw new Error("Oturumun sona ermiş. Tekrar giriş yap.");
      const yanit = await fetch("/api/video-kaynak-analiz", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({ youtubeUrl, ders, seviye, quiz: quizIste }),
      });
      const sonuc = await yanit.json().catch(() => ({})) as { hata?: string; videoId?: string; videoUrl?: string; hedefSeviye?: string; analiz?: VideoAnalizi };
      if (!yanit.ok || !sonuc.analiz || !sonuc.videoId || !sonuc.videoUrl) throw new Error(sonuc.hata ?? "Video analiz edilemedi.");
      setAnaliz(sonuc.analiz); setVideoId(sonuc.videoId);
      const { data: yeniKayit, error: kayitHatasi } = await supabase.from("video_kaynaklari").insert({
        kullanici_id: kullaniciId,
        youtube_video_id: sonuc.videoId,
        youtube_url: sonuc.videoUrl,
        baslik: sonuc.analiz.title,
        ders: ders || null,
        hedef_seviye: sonuc.hedefSeviye ?? seviye,
        algilanan_seviye: sonuc.analiz.detected_level,
        seviye_aciklamasi: sonuc.analiz.level_reason,
        ozet: sonuc.analiz.summary,
        notlar: sonuc.analiz.notes,
        quiz: sonuc.analiz.quiz,
      }).select("*").single();
      if (kayitHatasi) {
        setMesaj("Analiz hazır; kaynak kitaplığına kaydedilemedi. Supabase'de video kaynakları migration'ını çalıştır.");
        setMesajHata(true);
      } else {
        setKayitlar((mevcut) => [yeniKayit as VideoKaydi, ...mevcut].slice(0, 30));
        setMesaj("Video özeti ve notların özel kaynak kitaplığına eklendi.");
        setMesajHata(false);
      }
    } catch (error) {
      setMesaj(error instanceof Error ? error.message : "Bir bağlantı hatası oluştu.");
      setMesajHata(true);
    } finally { setYukleniyor(false); setGecenSure(0); }
  }

  function kaydiAc(kayit: VideoKaydi) {
    setAnaliz({ title: kayit.baslik, detected_level: kayit.algilanan_seviye, level_reason: kayit.seviye_aciklamasi, summary: kayit.ozet, notes: kayit.notlar ?? [], quiz: kayit.quiz ?? [] });
    setVideoId(kayit.youtube_video_id);
    setQuizCevaplari({});
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function kaydiSil(kayit: VideoKaydi) {
    const { error } = await supabase.from("video_kaynaklari").delete().eq("id", kayit.id);
    if (error) { setMesaj("Kaynak silinemedi."); setMesajHata(true); return; }
    setKayitlar((mevcut) => mevcut.filter((x) => x.id !== kayit.id));
    if (videoId === kayit.youtube_video_id) { setAnaliz(null); setVideoId(""); }
  }

  return <main data-app-theme="light" className="mx-auto min-h-dvh w-full max-w-4xl px-4 pb-32 pt-6 text-slate-100 sm:px-6 sm:pt-10">
    <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
      <div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-600">KAI çalışma alanı</p><h1 className="mt-1 text-2xl font-bold sm:text-3xl">YouTube’dan öğren</h1></div>
      <Link href="/kai-koc" className="rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100">KAI soru çözümüne dön</Link>
    </div>

    <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      <p className="max-w-2xl text-sm leading-6 text-slate-600">Herkese açık bir YouTube ders videosu ekle. Gemini içeriği inceler, seviyeyi tahmin eder, özet ve çalışma notları çıkarır; istersen quiz de hazırlar.</p>
      <form onSubmit={(e) => void analizEt(e)} className="mt-6 grid gap-4">
        <label className="grid gap-2 text-sm font-semibold text-slate-800">YouTube bağlantısı
          <input type="url" required value={youtubeUrl} onChange={(e) => setYoutubeUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=..." className={alan} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-2 text-sm font-semibold text-slate-800">Ders (isteğe bağlı)
            <select value={ders} onChange={(e) => setDers(e.target.value)} className={alan}><option value="">Videodan anla</option>{DERS_LISTESI.map((ad) => <option key={ad} value={ad}>{ad}</option>)}</select>
          </label>
          <label className="grid gap-2 text-sm font-semibold text-slate-800">Hedef seviyem
            <select value={seviye} onChange={(e) => setSeviye(e.target.value)} className={alan}>{SEVIYELER.map(([deger, ad]) => <option key={deger} value={deger}>{ad}</option>)}</select>
          </label>
        </div>
        <label className="flex min-h-12 items-center gap-3 rounded-2xl bg-slate-50 px-4 text-sm font-medium text-slate-800">
          <input type="checkbox" checked={quizIste} onChange={(e) => setQuizIste(e.target.checked)} className="size-5 accent-blue-700" />
          Videodan quiz hazırla
        </label>
        {!kullaniciId && <p className="text-sm text-amber-800">Analizleri kaydetmek için <Link href="/giris" className="font-semibold underline">giriş yap</Link>.</p>}
        <button disabled={yukleniyor || !kullaniciId} className="min-h-12 rounded-2xl bg-slate-900 px-5 font-bold text-white transition hover:bg-slate-700 disabled:cursor-wait disabled:opacity-50">{yukleniyor ? `Gemini videoyu inceliyor… ${gecenSure} sn` : "Videoyu analiz et ve kaydet"}</button>
        {yukleniyor && <p role="status" className="text-xs leading-5 text-slate-500">Uzun videoların incelenmesi bir dakikaya yaklaşabilir. İşlem sürerken sayfayı açık tut.</p>}
      </form>
      {mesaj && <p role={mesajHata ? "alert" : "status"} className={`mt-4 rounded-xl p-3 text-sm ${mesajHata ? "bg-amber-50 text-amber-900" : "bg-emerald-50 text-emerald-900"}`}>{mesaj}</p>}
      <p className="mt-4 text-xs leading-5 text-slate-500">Yalnızca herkese açık videolar analiz edilir. Gemini yanlış veya eksik bilgi üretebilir; notları videoyla karşılaştır. Günlük 3 analiz hakkı vardır.</p>
    </section>

    {analiz && <article className="mt-6 grid gap-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      <div><p className="text-xs font-semibold uppercase tracking-wide text-blue-700">{analiz.detected_level} seviyesi</p><h2 className="mt-1 text-xl font-bold text-slate-900">{analiz.title}</h2>{analiz.level_reason && <p className="mt-2 text-sm leading-6 text-slate-600">Seviye tahmini: {analiz.level_reason}</p>}</div>
      <div className="aspect-video overflow-hidden rounded-2xl bg-slate-100"><iframe title={`${analiz.title} YouTube videosu`} src={`https://www.youtube-nocookie.com/embed/${videoId}`} className="h-full w-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen /></div>
      <section><h3 className="font-bold text-slate-900">Özet</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-slate-700">{analiz.summary}</p></section>
      <section><h3 className="font-bold text-slate-900">Çalışma notları</h3><ul className="mt-2 list-disc space-y-2 pl-5 text-sm leading-6 text-slate-700">{analiz.notes.map((not, i) => <li key={i}>{not}</li>)}</ul></section>
      {analiz.quiz.length > 0 && <section className="border-t border-slate-200 pt-5"><h3 className="font-bold text-slate-900">Kendini dene</h3><div className="mt-4 grid gap-5">{analiz.quiz.map((soru, i) => {
        const cevap = quizCevaplari[i];
        return <fieldset key={`${i}-${soru.question}`} className="rounded-2xl bg-slate-50 p-4"><legend className="font-semibold leading-6 text-slate-900">{i + 1}. {soru.question}</legend><div className="mt-3 grid gap-2">{soru.options.map((secenek, j) => {
          const secildi = cevap === j;
          const dogru = cevap !== undefined && j === soru.answer_index;
          return <button type="button" key={j} disabled={cevap !== undefined} onClick={() => setQuizCevaplari((onceki) => ({ ...onceki, [i]: j }))} className={`min-h-11 rounded-xl border px-3 py-2 text-left text-sm ${dogru ? "border-emerald-500 bg-emerald-50 text-emerald-900" : secildi ? "border-rose-400 bg-rose-50 text-rose-900" : "border-slate-200 bg-white text-slate-700"}`}>{String.fromCharCode(65 + j)}. {secenek}</button>;
        })}</div>{cevap !== undefined && <p className="mt-3 text-sm leading-6 text-slate-700">{cevap === soru.answer_index ? "Doğru! " : "Bu kez olmadı. "}{soru.explanation}</p>}</fieldset>;
      })}</div></section>}
    </article>}

    {kayitlar.length > 0 && <section className="mt-8"><h2 className="text-lg font-bold text-slate-900">Kaydettiğin videolar</h2><ul className="mt-3 grid gap-2">{kayitlar.map((kayit) => <li key={kayit.id} className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3">
      <button type="button" onClick={() => kaydiAc(kayit)} className="min-w-0 flex-1 text-left"><span className="block truncate font-semibold text-slate-800">{kayit.baslik}</span><span className="mt-1 block text-xs text-slate-500">{kayit.ders || "Ders belirtilmedi"} · {kayit.algilanan_seviye} · {new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium" }).format(new Date(kayit.olusturma_tarihi))}</span></button>
      <button type="button" onClick={() => void kaydiSil(kayit)} aria-label={`${kayit.baslik} kaydını sil`} className="min-h-10 shrink-0 rounded-xl px-3 text-sm text-rose-700 hover:bg-rose-50">Sil</button>
    </li>)}</ul></section>}
  </main>;
}
