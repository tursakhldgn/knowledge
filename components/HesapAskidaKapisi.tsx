"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Durum = { neden: string; bitis: string; itirazDurumu: string | null };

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
      ? { neden: durum.neden, bitis: durum.bitis, itirazDurumu: durum.itiraz_durumu ?? null }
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
    return () => window.clearTimeout(timer);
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
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-950 px-5 text-center text-slate-100">
      <h1 className="text-2xl font-bold">Hesap durumu kontrol edilemedi</h1>
      <p className="max-w-lg text-slate-300">Güvenlik nedeniyle uygulamayı açmadan önce hesabın durumu doğrulanmalı. İnternet bağlantını kontrol edip tekrar dene.</p>
      <button className="rounded-xl bg-cyan-400 px-5 py-3 font-semibold text-slate-950" onClick={() => { setHazir(false); setHata(false); void kontrolEt(); }}>Tekrar dene</button>
    </main>
  );
  if (askida) return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-5 py-10 text-slate-100">
      <section className="w-full max-w-xl rounded-3xl border border-amber-300/20 bg-slate-900 p-7 shadow-2xl sm:p-10" aria-labelledby="hesap-askida-baslik">
        <div className="mb-5 grid size-14 place-items-center rounded-2xl bg-amber-300/10 text-3xl" aria-hidden="true">⏸</div>
        <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-amber-300">Hesap erişimi kısıtlandı</p>
        <h1 id="hesap-askida-baslik" className="mb-4 text-3xl font-bold">Hesabın geçici olarak askıya alındı</h1>
        <p className="mb-2 text-sm text-slate-400">Neden</p>
        <p className="mb-7 whitespace-pre-wrap break-words rounded-2xl border border-white/10 bg-black/20 p-4 leading-7">{askida.neden}</p>
        <p className="text-sm text-slate-400">Askı bitiş tarihi</p>
        <p className="mt-1 text-lg font-semibold">{new Intl.DateTimeFormat("tr-TR", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Istanbul" }).format(new Date(askida.bitis))}</p>
        <p className="mt-5 text-sm text-slate-400">Askı süresince diğer uygulama bölümlerine erişemezsin. Süre bittiğinde hesabına yeniden erişebilirsin.</p>
        {askida.itirazDurumu === "bekliyor" ? <p className="mt-6 rounded-xl border border-cyan-300/20 bg-cyan-300/5 p-4 text-sm text-cyan-100">İtirazın yönetici incelemesinde.</p> : (
          <form className="mt-6 grid gap-3" onSubmit={itirazGonder}>
            <label htmlFor="aski-itiraz" className="text-sm font-semibold">Askıya itiraz et</label>
            <textarea id="aski-itiraz" value={itirazMetni} onChange={(e) => setItirazMetni(e.target.value)} minLength={20} maxLength={2000} rows={4} placeholder="İtiraz nedenini açıklayabilirsin (20–2000 karakter)." className="w-full resize-y rounded-xl border border-white/15 bg-slate-950 px-3 py-3 text-sm leading-6 text-slate-100 placeholder:text-slate-500" />
            {itirazMesaji && <p role="status" className="text-sm text-cyan-200">{itirazMesaji}</p>}
            {askida.itirazDurumu === "reddedildi" && <p className="text-xs text-slate-400">Önceki itirazın reddedildi. İstersen ek bilgiyle yeniden başvurabilirsin.</p>}
            <button disabled={itirazGonderiliyor} className="min-h-11 justify-self-start rounded-xl border border-cyan-300/30 px-4 font-semibold text-cyan-100 hover:bg-cyan-300/10 disabled:opacity-50">{itirazGonderiliyor ? "Gönderiliyor…" : "İtirazı gönder"}</button>
          </form>
        )}
        <button className="mt-7 min-h-11 rounded-xl border border-white/15 px-4 font-semibold hover:bg-white/5" onClick={() => void supabase.auth.signOut()}>Çıkış yap</button>
      </section>
    </main>
  );

  return <>{children}</>;
}
