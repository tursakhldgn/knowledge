"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { FaApple } from "react-icons/fa";
import { FcGoogle } from "react-icons/fc";
import { supabase } from "@/lib/supabase";

const SAGLAYICILAR = [
  { id: "google", ad: "Google", Simge: FcGoogle },
  { id: "apple", ad: "Apple", Simge: FaApple },
] as const;

// Asks Supabase whether the provider is switched on, to avoid landing on a raw error page.
async function saglayiciAcik(saglayici: string) {
  try {
    const yanit = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "" },
    });
    return (await yanit.json()).external?.[saglayici] === true;
  } catch {
    return false;
  }
}
const YIL = new Date().getFullYear();
const dugme = "min-h-12 w-full rounded-xl flex items-center justify-center gap-2.5 border border-white/10 bg-slate-950 px-4 text-sm font-semibold text-slate-100 transition hover:border-blue-400 disabled:opacity-60";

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
    if (!(await saglayiciAcik(saglayici))) {
      setMesaj(`${saglayici === "google" ? "Google" : "Apple"} ile giriş henüz aktif değil.`);
      setBekliyor(false);
      return;
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: saglayici,
      options: { redirectTo: `${window.location.origin}/sorular` },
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

  return (
    <div className="mt-8 flex flex-col gap-5">
      {yasGerekli ? (
        <form onSubmit={yasiKaydet} className="flex flex-col gap-3 rounded-xl border border-cyan-400/40 p-4 text-sm">
          <p className="font-semibold">Son bir adım</p>
          <input className="rounded-xl border border-white/10 bg-slate-950 px-4 py-3 text-base text-slate-100" type="number" min="1900" max={YIL} placeholder="Doğum yılın" value={dogumYili} onChange={(e) => setDogumYili(e.target.value)} required />
          <label className="flex items-start gap-2">
            <input type="checkbox" checked={onay} onChange={(e) => setOnay(e.target.checked)} required />
            <span>15 yaşından büyüğüm ve <a href="/gizlilik" target="_blank" rel="noopener" className="underline">Gizlilik ve KVKK Aydınlatma Metni</a>’ni okudum.</span>
          </label>
          <button type="submit" disabled={bekliyor} className={dugme}>Devam et</button>
        </form>
      ) : (
        <>
          <p className="flex items-center gap-3 text-xs text-slate-500 before:h-px before:flex-1 before:bg-slate-500/30 after:h-px after:flex-1 after:bg-slate-500/30">veya şununla devam et</p>
          <div className="flex gap-3">
            {SAGLAYICILAR.map(({ id, ad, Simge }) => (
              <button key={id} type="button" disabled={bekliyor} onClick={() => void devam(id)} className={dugme}><Simge aria-hidden="true" className="h-5 w-5" />{ad}</button>
            ))}
          </div>
        </>
      )}
      {mesaj && <p role="alert" className="text-sm text-orange-400">{mesaj}</p>}
    </div>
  );
}
