"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { cihazKimliginiSil } from "@/lib/dm-encryption";

const ONAY_METNI = "SİL";

export default function HesapSilme() {
  const router = useRouter();
  const [silindi, setSilindi] = useState(false);
  const [userId, setUserId] = useState("");
  const [email, setEmail] = useState("");
  const [sifre, setSifre] = useState("");
  const [onay, setOnay] = useState("");
  const [mesaj, setMesaj] = useState("");
  const [islemde, setIslemde] = useState(false);
  // Google/Apple accounts have no password; a recent sign-in is asked for instead.
  const [sosyal, setSosyal] = useState(false);
  const [sonGiris, setSonGiris] = useState("");

  useEffect(() => {
    void (async () => {
      const { data } = await supabase.auth.getUser();
      if (!data.user) { router.replace("/giris"); return; }
      setUserId(data.user.id);
      setEmail(data.user.email ?? "");
      setSosyal(["google", "apple"].includes(data.user.app_metadata.provider ?? ""));
      setSonGiris(data.user.last_sign_in_at ?? "");
    })();
  }, [router]);

  const onayDogru = onay.trim().toLocaleUpperCase("tr-TR") === ONAY_METNI;

  async function sil(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!userId || (!sosyal && !email) || !onayDogru || islemde) return;
    setIslemde(true); setMesaj("");
    try {
      // Re-check the password so an unlocked phone alone can't delete the account.
      if (sosyal) {
        if (Date.now() - Date.parse(sonGiris) > 10 * 60 * 1000) {
          throw new Error("Güvenlik için çıkış yapıp tekrar giriş yap, sonra 10 dakika içinde hesabını sil.");
        }
      } else {
        const { error: girisHata } = await supabase.auth.signInWithPassword({ email, password: sifre });
        if (girisHata) throw new Error("Şifre yanlış. Lütfen tekrar dene.");
      }

      // Storage files can't be removed from SQL, so remove profile images first.
      for (const bucket of ["avatarlar", "profil-cerceveleri"]) {
        const { data: dosyalar, error: listeHatasi } = await supabase.storage.from(bucket).list(userId, { limit: 1000 });
        if (listeHatasi) throw new Error("Profil görselleri kaldırılamadı. Biraz sonra tekrar dene.");
        if (dosyalar?.length) {
          const { error: silmeHatasi } = await supabase.storage.from(bucket).remove(dosyalar.map((dosya) => `${userId}/${dosya.name}`));
          if (silmeHatasi) throw new Error("Profil görselleri kaldırılamadı. Biraz sonra tekrar dene.");
        }
      }

      const { error } = await supabase.rpc("hesabimi_sil");
      if (error) throw new Error("Hesap silinemedi. Biraz sonra tekrar dene.");

      try { await cihazKimliginiSil(userId); } catch { /* key may not exist on this device */ }
      try {
        localStorage.removeItem("profilHatirlatma");
      } catch { /* storage unavailable */ }
      indexedDB.deleteDatabase(`knowledge-kutuphane-${userId}`);
      await supabase.auth.signOut({ scope: "local" });
      setSilindi(true);
    } catch (error) {
      setMesaj(error instanceof Error ? error.message : "Bir hata oluştu. Lütfen tekrar dene.");
      setIslemde(false);
    }
  }

  if (silindi) return <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 py-8 pb-28 text-slate-100 sm:px-6">
    <h1 className="text-2xl font-bold">Hesabın silindi</h1>
    <p role="status" className="mt-2 text-sm leading-6 text-slate-400">Hesabın ve tüm verilerin kalıcı olarak kaldırıldı. Knowledge’ı kullandığın için teşekkürler.</p>
    <Link href="/giris" className="mt-6 inline-block rounded-xl bg-blue-600 px-4 py-3 font-semibold text-on-accent">Giriş sayfasına dön</Link>
  </main>;

  return <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 py-8 pb-28 text-slate-100 sm:px-6">
    <h1 className="text-2xl font-bold">Hesabı sil</h1>
    <p className="mt-2 text-sm leading-6 text-slate-400">Bu işlem geri alınamaz. Hesabını sildiğinde şunlar kalıcı olarak kaldırılır:</p>
    <ul className="mt-3 list-disc space-y-1 pl-5 text-sm leading-6 text-slate-300">
      <li>Profilin, profil fotoğrafın, çerçeve görselin ve takip bağlantıların</li>
      <li>Sorduğun sorular (altlarındaki anlatımlarla birlikte) ve yazdığın anlatımlar</li>
      <li>Verdiğin oylar, mesajların ve bildirimlerin</li>
      <li>Uçtan uca şifreleme anahtarların</li>
    </ul>
    <form onSubmit={sil} className="mt-6 grid gap-4 rounded-2xl border border-red-500/30 bg-red-950/20 p-5">
      {!sosyal && <label className="text-sm">Şifren
        <input type="password" required autoComplete="current-password" value={sifre} onChange={e => setSifre(e.target.value)} className="mt-1 block min-h-11 w-full rounded-xl border border-white/10 bg-slate-950 px-3" />
      </label>}
      <label className="text-sm">Onaylamak için <strong className="text-red-300">{ONAY_METNI}</strong> yaz
        <input type="text" required autoComplete="off" value={onay} onChange={e => setOnay(e.target.value)} className="mt-1 block min-h-11 w-full rounded-xl border border-white/10 bg-slate-950 px-3" />
      </label>
      <button disabled={islemde || (!sosyal && !sifre) || !onayDogru} className="min-h-11 rounded-xl bg-red-600 px-4 font-semibold text-on-accent disabled:opacity-50">
        {islemde ? "Siliniyor…" : "Hesabımı kalıcı olarak sil"}
      </button>
      {mesaj && <p role="alert" className="text-sm text-amber-200">{mesaj}</p>}
    </form>
    <Link href="/profil" className="mt-5 inline-block text-sm text-blue-300">Vazgeç ve profile dön</Link>
  </main>;
}
