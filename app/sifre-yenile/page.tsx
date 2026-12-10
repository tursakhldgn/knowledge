"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Durum = "kontrol" | "hazir" | "gecersiz" | "tamam";

const kutu = "mt-1.5 block min-h-11 w-full rounded-xl border border-white/10 bg-slate-950 px-3 text-slate-100";

export default function SifreYenilePage() {
  const [durum, setDurum] = useState<Durum>("kontrol");
  const [sifre, setSifre] = useState("");
  const [tekrar, setTekrar] = useState("");
  const [mesaj, setMesaj] = useState("");
  const [kaydediliyor, setKaydediliyor] = useState(false);

  useEffect(() => {
    let aktif = true;
    // The link from the e-mail signs the person in for recovery; the Supabase
    // client reads it from the URL on load. Wait for that, then show the form.
    const { data: dinleyici } = supabase.auth.onAuthStateChange((olay, oturum) => {
      if (!aktif) return;
      if (olay === "PASSWORD_RECOVERY" || (oturum && olay === "SIGNED_IN")) setDurum("hazir");
    });
    const zamanlayici = setTimeout(async () => {
      const { data } = await supabase.auth.getSession();
      if (!aktif) return;
      setDurum((d) => (d === "kontrol" ? (data.session ? "hazir" : "gecersiz") : d));
    }, 1500);
    return () => {
      aktif = false;
      clearTimeout(zamanlayici);
      dinleyici.subscription.unsubscribe();
    };
  }, []);

  async function kaydet(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (kaydediliyor) return;
    if (sifre.length < 6) { setMesaj("Şifre en az 6 karakter olmalı."); return; }
    if (sifre !== tekrar) { setMesaj("Şifreler aynı değil."); return; }
    setKaydediliyor(true);
    setMesaj("");
    const { error } = await supabase.auth.updateUser({ password: sifre });
    setKaydediliyor(false);
    if (error) {
      setMesaj(error.message.toLowerCase().includes("different")
        ? "Yeni şifren eskisinden farklı olmalı."
        : "Şifre değiştirilemedi. Bağlantının süresi dolmuş olabilir; yeni bir bağlantı iste.");
      return;
    }
    setDurum("tamam");
  }

  return (
    <main className="mx-auto min-h-dvh w-full max-w-md px-4 py-12 pb-28 text-slate-100">
      <h1 className="text-2xl font-bold">Şifreni yenile</h1>

      {durum === "kontrol" && <p role="status" className="mt-4 text-sm text-slate-400">Bağlantı kontrol ediliyor…</p>}

      {durum === "gecersiz" && (
        <div className="mt-4 space-y-3 text-sm leading-6 text-slate-300">
          <p>Bu bağlantı geçersiz ya da süresi dolmuş. Bağlantıyı, şifre sıfırlamayı istediğin cihazda ve tarayıcıda açtığından emin ol.</p>
          <Link href="/giris" className="inline-block rounded-xl bg-cyan-300 px-4 py-3 font-semibold text-slate-950">Yeni bağlantı iste</Link>
        </div>
      )}

      {durum === "hazir" && (
        <form onSubmit={kaydet} className="mt-6 grid gap-4">
          <label className="text-sm font-medium text-slate-300">Yeni şifre
            <input type="password" autoComplete="new-password" minLength={6} required value={sifre} onChange={(e) => setSifre(e.target.value)} className={kutu} />
          </label>
          <label className="text-sm font-medium text-slate-300">Yeni şifre (tekrar)
            <input type="password" autoComplete="new-password" minLength={6} required value={tekrar} onChange={(e) => setTekrar(e.target.value)} className={kutu} />
          </label>
          <button disabled={kaydediliyor} className="min-h-11 rounded-xl bg-cyan-300 px-4 font-semibold text-slate-950 disabled:opacity-60">
            {kaydediliyor ? "Kaydediliyor…" : "Şifreyi kaydet"}
          </button>
          {mesaj && <p role="alert" className="text-sm text-rose-300">{mesaj}</p>}
          <p className="text-xs leading-5 text-slate-500">Mesaj şifreleme için belirlediğin kurtarma parolası bundan etkilenmez.</p>
        </form>
      )}

      {durum === "tamam" && (
        <div className="mt-4 space-y-3 text-sm leading-6 text-slate-300">
          <p role="status">Şifren değiştirildi. Artık yeni şifrenle giriş yapabilirsin.</p>
          <Link href="/sorular" className="inline-block rounded-xl bg-cyan-300 px-4 py-3 font-semibold text-slate-950">Uygulamaya dön</Link>
        </div>
      )}
    </main>
  );
}
