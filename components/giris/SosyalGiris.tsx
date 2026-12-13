"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

// Buttons stay hidden until the provider is configured in Supabase and enabled here.
const SAGLAYICILAR = [
  { id: "google", ad: "Google", acik: process.env.NEXT_PUBLIC_GOOGLE_GIRIS === "1" },
  { id: "apple", ad: "Apple", acik: process.env.NEXT_PUBLIC_APPLE_GIRIS === "1" },
] as const;
const YIL = new Date().getFullYear();
const dugme = "min-h-12 w-full rounded-xl border border-slate-700 px-4 text-sm font-semibold text-slate-100 transition hover:border-cyan-400 disabled:opacity-60";

export default function SosyalGiris() {
  const router = useRouter();
  const [yasGerekli, setYasGerekli] = useState(false);
  const [dogumYili, setDogumYili] = useState("");
  const [onay, setOnay] = useState(false);
  const [mesaj, setMesaj] = useState("");
  const [bekliyor, setBekliyor] = useState(false);

  useEffect(() => {
    let etkin = true;
    void (async () => {
      const donus = new URLSearchParams(window.location.hash.slice(1) || window.location.search);
      if (donus.get("error")) {
        // The signup limit trigger surfaces as a database error for new accounts.
        setMesaj(/database error/i.test(donus.get("error_description") ?? "")
          ? "Yeni hesap açılamadı. Erken erişim kontenjanı dolmuş olabilir."
          : "Giriş tamamlanamadı. Tekrar dene.");
      }
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user;
      if (!etkin || !user || !["google", "apple"].includes(user.app_metadata.provider ?? "")) return;
      if (user.user_metadata?.yas_onayi !== true) { setYasGerekli(true); return; }
      router.replace("/sorular");
    })();
    return () => { etkin = false; };
  }, [router]);

  async function devam(saglayici: "google" | "apple") {
    setMesaj("");
    setBekliyor(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: saglayici,
      options: { redirectTo: `${window.location.origin}/giris` },
    });
    if (error) { setMesaj("Giriş başlatılamadı. Tekrar dene."); setBekliyor(false); }
  }

  async function yasiKaydet(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const yil = Number(dogumYili);
    if (!yil || yil < 1900 || yil > YIL) { setMesaj("Geçerli bir doğum yılı yaz."); return; }
    if (YIL - yil < 15) {
      await supabase.auth.signOut();
      setYasGerekli(false);
      setMesaj("Bu uygulama 15 yaş ve üzeri içindir.");
      return;
    }
    setBekliyor(true);
    const { data } = await supabase.auth.getUser();
    const { error } = data.user
      ? await supabase.from("profiller").upsert({ kullanici_id: data.user.id, dogum_yili: yil, yas_onayi: true }, { onConflict: "kullanici_id" })
      : { error: true };
    const guncelleme = error ? null : await supabase.auth.updateUser({ data: { dogum_yili: yil, yas_onayi: true } });
    if (!guncelleme || guncelleme.error) { setMesaj("Bilgin kaydedilemedi. Tekrar dene."); setBekliyor(false); return; }
    router.replace("/profil");
  }

  const acikOlanlar = SAGLAYICILAR.filter((s) => s.acik);

  return (
    <div className="mt-4 flex flex-col gap-3">
      {yasGerekli ? (
        <form onSubmit={yasiKaydet} className="flex flex-col gap-3 rounded-xl border border-cyan-400/40 p-4 text-sm">
          <p className="font-semibold">Son bir adım</p>
          <input className="rounded-xl border border-slate-700 bg-slate-950/70 px-4 py-3 text-slate-100" type="number" min="1900" max={YIL} placeholder="Doğum yılın" value={dogumYili} onChange={(e) => setDogumYili(e.target.value)} required />
          <label className="flex items-start gap-2">
            <input type="checkbox" checked={onay} onChange={(e) => setOnay(e.target.checked)} required />
            <span>15 yaşından büyüğüm ve <a href="/gizlilik" target="_blank" rel="noopener" className="underline">Gizlilik ve KVKK Aydınlatma Metni</a>’ni okudum.</span>
          </label>
          <button type="submit" disabled={bekliyor} className={dugme}>Devam et</button>
        </form>
      ) : (
        acikOlanlar.map((s) => (
          <button key={s.id} type="button" disabled={bekliyor} onClick={() => void devam(s.id)} className={dugme}>
            {s.ad} ile devam et
          </button>
        ))
      )}
      {mesaj && <p role="alert" className="text-sm text-orange-300">{mesaj}</p>}
    </div>
  );
}
