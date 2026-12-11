"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Durum = { neden: string; baslangic: string | null; bitis: string; itirazDurumu: string | null };

function bekleyenKontrolleriGecersizKil(sira: React.MutableRefObject<number>) {
  sira.current += 1;
}

export default function HesapAskidaKapisi({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [hazir, setHazir] = useState(false);
  const [askida, setAskida] = useState<Durum | null>(null);
  const [hata, setHata] = useState(false);
  const [itirazMetni, setItirazMetni] = useState("");
  const [itirazMesaji, setItirazMesaji] = useState("");
  const [itirazGonderiliyor, setItirazGonderiliyor] = useState(false);
  const sira = useRef(0);

  const kontrolEt = useCallback(async () => {
    const buKontrol = ++sira.current;
    const { data: oturum } = await supabase.auth.getSession();
    if (!oturum.session) {
      if (sira.current === buKontrol) { setAskida(null); setHata(false); setHazir(true); }
      return;
    }
    const { data, error } = await supabase.rpc("hesap_askiya_alma_durumu");
    if (sira.current !== buKontrol) return;
    if (error) { setHata(true); setHazir(true); return; }
    const durum = Array.isArray(data) ? data[0] : data;
    setAskida(durum?.askida && durum.neden && durum.bitis
      ? { neden: durum.neden, baslangic: durum.baslangic ?? null, bitis: durum.bitis, itirazDurumu: durum.itiraz_durumu ?? null }
      : null);
    setHata(false);
    setHazir(true);
  }, []);

  useEffect(() => {
    const ilkKontrol = window.setTimeout(() => void kontrolEt(), 0);
    const { data: listener } = supabase.auth.onAuthStateChange(() => { window.setTimeout(() => void kontrolEt(), 0); });
    const gorunurluk = () => { if (document.visibilityState === "visible") void kontrolEt(); };
    window.addEventListener("focus", gorunurluk);
    document.addEventListener("visibilitychange", gorunurluk);
    return () => {
      bekleyenKontrolleriGecersizKil(sira);
      window.clearTimeout(ilkKontrol);
      listener.subscription.unsubscribe();
      window.removeEventListener("focus", gorunurluk);
      document.removeEventListener("visibilitychange", gorunurluk);
    };
  }, [kontrolEt]);

  useEffect(() => {
    if (!pathname) return;
    const zamanlayici = window.setTimeout(() => void kontrolEt(), 0);
    return () => window.clearTimeout(zamanlayici);
  }, [pathname, kontrolEt]);
  useEffect(() => {
    if (!askida) return;
    const kalan = new Date(askida.bitis).getTime() - Date.now();
    const timer = window.setTimeout(() => void kontrolEt(), Math.max(0, Math.min(kalan + 1000, 2_147_000_000)));
    const durumKontrolu = window.setInterval(() => void kontrolEt(), 30_000);
    return () => { window.clearTimeout(timer); window.clearInterval(durumKontrolu); };
  }, [askida, kontrolEt]);

  async function itirazGonder(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (itirazMetni.trim().length < 20 || itirazMetni.trim().length > 2000) {
      setItirazMesaji("İtirazın 20–2000 karakter arasında olmalı.");
      return;
    }
    setItirazGonderiliyor(true);
    setItirazMesaji("");
    const { error } = await supabase.rpc("hesap_aski_itiraz_gonder", { p_aciklama: itirazMetni.trim() });
    setItirazGonderiliyor(false);
    if (error) { setItirazMesaji(error.message.includes("BEKLEYEN_ITIRAZ") ? "İtirazın zaten inceleme sırasında." : "İtiraz gönderilemedi. Tekrar deneyebilirsin."); return; }
    setItirazMetni("");
    setItirazMesaji("İtirazın yönetici incelemesine gönderildi.");
    void kontrolEt();
  }

  if (!hazir) return <main className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-100">Hesap durumu kontrol ediliyor…</main>;
  if (hata) return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-white px-5 text-center text-slate-900">
      <h1 className="text-2xl font-bold">Hesap durumu kontrol edilemedi</h1>
      <p className="max-w-lg text-slate-600">Güvenlik nedeniyle uygulamayı açmadan önce hesabın durumu doğrulanmalı. İnternet bağlantını kontrol edip tekrar dene.</p>
      <button className="min-h-12 rounded-xl bg-slate-900 px-5 py-3 font-semibold text-white" onClick={() => { setHazir(false); setHata(false); void kontrolEt(); }}>Tekrar dene</button>
    </main>
  );
  if (askida) return (
    <main className="flex min-h-dvh w-full items-center justify-center overflow-y-auto bg-white px-4 py-8 text-slate-900 sm:px-6" role="main">
      <section className="my-auto w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-[0_18px_70px_rgba(15,23,42,0.10)] sm:p-10" aria-labelledby="hesap-askida-baslik">
        <div className="mb-6 grid size-16 place-items-center rounded-full bg-rose-50 text-rose-600" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" className="size-8" stroke="currentColor" strokeWidth="1.8"><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /><path d="M12 14v3" /></svg>
        </div>
        <p className="mb-2 text-sm font-bold uppercase tracking-[0.14em] text-rose-700">Hesap erişimi durduruldu</p>
        <h1 id="hesap-askida-baslik" className="text-2xl font-bold tracking-tight sm:text-3xl">Hesabın geçici olarak askıya alındı</h1>
        <div className="mt-7 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl bg-slate-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Askı süresi</p>
            <p className="mt-1 text-lg font-bold">{askida.baslangic ? `${Math.max(1, Math.ceil((new Date(askida.bitis).getTime() - new Date(askida.baslangic).getTime()) / 86_400_000))} gün` : "Süre bilgisi yüklenemedi"}</p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Erişim tarihi</p>
            <p className="mt-1 text-sm font-bold leading-6">{new Intl.DateTimeFormat("tr-TR", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Istanbul" }).format(new Date(askida.bitis))}</p>
          </div>
        </div>
        <div className="mt-5 rounded-2xl border border-slate-200 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Askıya alınma nedeni</p>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-800">{askida.neden}</p>
        </div>
        <p className="mt-5 text-sm leading-6 text-slate-600">Bu süre boyunca uygulamadaki diğer sekmeler kullanıma kapalıdır. Süre sona erdiğinde erişimin otomatik olarak açılır.</p>
        {askida.itirazDurumu === "bekliyor" ? <p className="mt-6 rounded-xl bg-blue-50 p-4 text-sm font-medium text-blue-900" role="status">İtirazın yönetici incelemesinde.</p> : (
          <form className="mt-6 grid gap-3" onSubmit={itirazGonder}>
            <label htmlFor="aski-itiraz" className="text-sm font-bold">Karara itiraz et</label>
            <textarea id="aski-itiraz" value={itirazMetni} onChange={(e) => setItirazMetni(e.target.value)} minLength={20} maxLength={2000} rows={4} placeholder="İtiraz nedenini açıklayabilirsin (20–2000 karakter)." className="w-full resize-y rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm leading-6 text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100" />
            {itirazMesaji && <p role="status" className="text-sm text-blue-800">{itirazMesaji}</p>}
            {askida.itirazDurumu === "reddedildi" && <p className="text-xs text-slate-600">Önceki itirazın reddedildi. Ek bilgiyle yeniden başvurabilirsin.</p>}
            <button disabled={itirazGonderiliyor} className="min-h-12 w-full rounded-xl bg-slate-900 px-4 font-bold text-white transition hover:bg-slate-700 disabled:cursor-wait disabled:opacity-60">{itirazGonderiliyor ? "İtiraz gönderiliyor…" : "İtiraz et"}</button>
          </form>
        )}
        <button className="mt-5 min-h-11 rounded-xl px-4 text-sm font-semibold text-slate-500 underline underline-offset-4 hover:text-slate-900" onClick={() => void supabase.auth.signOut()}>Oturumu kapat</button>
      </section>
    </main>
  );

  return <>{children}</>;
}
