"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function OnKayit() {
  const [eposta, setEposta] = useState("");
  const [durum, setDurum] = useState<"bos" | "gonderiliyor" | "tamam">("bos");
  const [hata, setHata] = useState("");
  const [sayi, setSayi] = useState<number | null>(null);

  // Gösterilen sayı 100'den başlar; gerçek kayıt sayısı üstüne eklenir. 20 sn'de bir yenilenir.
  useEffect(() => {
    let aktif = true;
    const getir = async () => {
      const { data } = await supabase.rpc("onkayit_sayisi");
      if (aktif && typeof data === "number") setSayi(data);
      else if (aktif && typeof data === "string") setSayi(Number(data));
    };
    void getir();
    const id = setInterval(() => void getir(), 20_000);
    return () => { aktif = false; clearInterval(id); };
  }, []);

  async function gonder(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (durum === "gonderiliyor") return;
    const temiz = eposta.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(temiz)) { setHata("Geçerli bir e-posta adresi gir."); return; }
    setDurum("gonderiliyor"); setHata("");
    try {
      const yanit = await fetch("/api/onkayit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ eposta: temiz }) });
      if (yanit.ok) {
        const veri = (await yanit.clone().json().catch(() => null)) as { giris?: boolean } | null;
        if (veri?.giris) { window.location.assign("/"); return; }
      }
      if (!yanit.ok) {
        const veri = (await yanit.json().catch(() => null)) as { hata?: string } | null;
        setDurum("bos"); setHata(veri?.hata ?? "Kaydedilemedi. Biraz sonra tekrar dene."); return;
      }
    } catch { setDurum("bos"); setHata("Bağlantı kurulamadı. Biraz sonra tekrar dene."); return; }
    setSayi((s) => (s ?? 0) + 1);
    setDurum("tamam");
  }

  return (
    <div data-app-theme="light" className="fixed inset-0 z-[100] overflow-y-auto bg-slate-950 text-slate-100">
      <main className="mx-auto flex min-h-full w-full max-w-md flex-col justify-center px-6 py-12 text-center">
        {sayi !== null && (
          <p role="status" className="mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-300/30 bg-emerald-300/10 px-4 py-2 text-sm font-semibold text-emerald-200">
            <span className="relative flex h-2.5 w-2.5" aria-hidden="true"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" /><span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" /></span>
            {(100 + sayi).toLocaleString("tr-TR")} kişi ön kayıt yaptı
          </p>
        )}
        <h1 className="text-4xl font-bold tracking-tight">Knowledge</h1>
        <p className="mt-3 text-base text-slate-300">Öğrencilerin soru sorup birbirine anlattığı yeni topluluk çok yakında açılıyor.</p>
        {durum === "tamam" ? (
          <p role="status" className="mt-8 rounded-2xl border border-emerald-300/30 bg-emerald-300/10 p-4 text-sm text-emerald-200">Kaydın alındı. Site açıldığında e-posta ile haber vereceğiz.</p>
        ) : (
          <form onSubmit={gonder} className="mt-8 grid gap-3 text-left">
            <label className="text-sm font-medium" htmlFor="onkayit-eposta">E-posta adresin</label>
            <input id="onkayit-eposta" type="email" inputMode="email" autoComplete="email" required maxLength={254} value={eposta} onChange={(e) => setEposta(e.target.value)}
              placeholder="ornek@mail.com" className="min-h-12 rounded-xl border border-white/10 bg-slate-900 px-4" />
            {hata && <p role="alert" className="text-sm text-rose-300">{hata}</p>}
            <button disabled={durum === "gonderiliyor"} className="min-h-12 rounded-xl bg-blue-600 px-4 font-semibold text-on-accent disabled:opacity-50">{durum === "gonderiliyor" ? "Kaydediliyor…" : "Beni haberdar et"}</button>
            <p className="text-xs leading-5 text-slate-400">E-postan yalnızca lansman duyurusu için kullanılır. <Link href="/gizlilik" className="underline">Gizlilik ve KVKK</Link></p>
          </form>
        )}
      </main>
    </div>
  );
}
