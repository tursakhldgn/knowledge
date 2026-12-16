"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { cihazKimliginiOku, cihazKimliginiSakla, dmKimliginiKurtar, yeniDmKimligiOlustur } from "@/lib/dm-encryption";
import type { DmKeyBackup } from "@/lib/dm-encryption";

type Durum = "yukleniyor" | "kurulum" | "kilitli" | "hazir" | "hata";

export default function SifrelemeAyarlari() {
  const router = useRouter();
  const [userId, setUserId] = useState("");
  const [durum, setDurum] = useState<Durum>("yukleniyor");
  const [parola, setParola] = useState("");
  const [parolaTekrar, setParolaTekrar] = useState("");
  const [mesaj, setMesaj] = useState("");
  const [islemde, setIslemde] = useState(false);

  useEffect(() => {
    let aktif = true;
    void (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) { router.replace("/giris"); return; }
      const uid = auth.user.id;
      if (aktif) setUserId(uid);
      const [publicResult, backupResult] = await Promise.all([
        supabase.from("dm_acik_anahtarlar").select("acik_anahtar").eq("kullanici_id", uid).maybeSingle(),
        supabase.from("dm_anahtar_yedekleri").select("tuz, iv, sifreli_ozel_anahtar").eq("kullanici_id", uid).maybeSingle(),
      ]);
      if (!aktif) return;
      if (publicResult.error || backupResult.error) { setDurum("hata"); setMesaj("Şifreleme ayarları yüklenemedi. Biraz sonra tekrar dene."); return; }
      if (!publicResult.data && !backupResult.data) { setDurum("kurulum"); return; }
      if (!publicResult.data || !backupResult.data) { setDurum("hata"); setMesaj("Şifreleme anahtar kaydı eksik. Destek için site yöneticisine bildir."); return; }
      try {
        const local = await cihazKimliginiOku(uid);
        setDurum(local?.publicKey === publicResult.data.acik_anahtar ? "hazir" : "kilitli");
      } catch (error) { setDurum("hata"); setMesaj(error instanceof Error ? error.message : "Bu cihaz şifreleme anahtarını açamadı."); }
    })();
    return () => { aktif = false; };
  }, [router]);

  async function kur(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!userId || islemde) return;
    if (parola.length < 12) { setMesaj("Kurtarma parolası en az 12 karakter olmalı."); return; }
    if (parola !== parolaTekrar) { setMesaj("İki parola eşleşmiyor."); return; }
    setIslemde(true); setMesaj("");
    try {
      const { kimlik, yedek } = await yeniDmKimligiOlustur(parola);
      const { error } = await supabase.rpc("dm_anahtar_kur", {
        p_acik_anahtar: kimlik.publicKey, p_tuz: yedek.salt, p_iv: yedek.iv,
        p_sifreli_ozel_anahtar: yedek.encryptedPrivateKey,
      });
      if (error) throw new Error(error.code === "23505" ? "Bu hesapta bir şifreleme anahtarı zaten var. Kurtarma parolanla açmayı dene." : "Şifreleme anahtarı kaydedilemedi. Biraz sonra tekrar dene.");
      await cihazKimliginiSakla(userId, kimlik);
      setDurum("hazir"); setParola(""); setParolaTekrar("");
      setMesaj("Şifreleme bu cihazda hazır. Kurtarma parolanı güvenli bir yere kaydet.");
    } catch (error) { setMesaj(error instanceof Error ? error.message : "Şifreleme kurulamadı."); }
    finally { setIslemde(false); }
  }

  async function ac(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!userId || islemde) return;
    setIslemde(true); setMesaj("");
    try {
      const [publicResult, backupResult] = await Promise.all([
        supabase.from("dm_acik_anahtarlar").select("acik_anahtar").eq("kullanici_id", userId).single(),
        supabase.from("dm_anahtar_yedekleri").select("tuz, iv, sifreli_ozel_anahtar").eq("kullanici_id", userId).single(),
      ]);
      if (publicResult.error || backupResult.error || !publicResult.data || !backupResult.data) throw new Error("Şifreleme anahtarı yedeği bulunamadı. Biraz sonra tekrar dene.");
      const backup: DmKeyBackup = { salt: backupResult.data.tuz, iv: backupResult.data.iv, encryptedPrivateKey: backupResult.data.sifreli_ozel_anahtar };
      const kimlik = await dmKimliginiKurtar(parola, backup).catch(() => { throw new Error("Kurtarma parolası yanlış."); });
      if (kimlik.publicKey !== publicResult.data.acik_anahtar) throw new Error("Bu hesapla eşleşen şifreleme anahtarı açılamadı.");
      await cihazKimliginiSakla(userId, kimlik);
      setDurum("hazir"); setParola(""); setMesaj("Şifreleme bu cihazda açıldı.");
    } catch (error) { setMesaj(error instanceof Error ? error.message : "Kurtarma parolası yanlış olabilir."); }
    finally { setIslemde(false); }
  }

  return <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 py-8 pb-28 text-slate-100 sm:px-6">
    <h1 className="text-2xl font-bold">Uçtan uca şifreleme</h1>
    <p className="mt-2 text-sm leading-6 text-slate-400">Özel mesajların yalnızca senin ve konuştuğun kişi tarafından okunabilir. Yeni cihazda mesajları açmak için kurtarma parolan gerekir.</p>
    <section className="mt-6 rounded-2xl border border-white/10 bg-slate-900/70 p-5">
      <p role="status" className="text-sm text-slate-300">{durum === "hazir" ? "Bu cihaz şifreli mesaj göndermeye hazır." : durum === "yukleniyor" ? "Şifreleme anahtarın kontrol ediliyor…" : durum === "kurulum" ? "Hesabın için kurtarma parolası oluştur." : durum === "kilitli" ? "Mesajlarını bu cihazda açmak için kurtarma parolanı gir." : mesaj}</p>
      {durum === "kurulum" && <form onSubmit={kur} className="mt-5 grid gap-3">
        <label className="text-sm">Kurtarma parolası (en az 12 karakter)<input type="password" required minLength={12} autoComplete="new-password" value={parola} onChange={e=>setParola(e.target.value)} className="mt-1 block min-h-11 w-full rounded-xl border border-white/10 bg-slate-950 px-3" /></label>
        <label className="text-sm">Parolayı tekrar gir<input type="password" required minLength={12} autoComplete="new-password" value={parolaTekrar} onChange={e=>setParolaTekrar(e.target.value)} className="mt-1 block min-h-11 w-full rounded-xl border border-white/10 bg-slate-950 px-3" /></label>
        <button disabled={islemde} className="min-h-11 rounded-xl bg-blue-600 px-4 font-semibold text-on-accent disabled:opacity-50">{islemde ? "Kuruluyor…" : "Şifrelemeyi kur"}</button>
      </form>}
      {durum === "kilitli" && <form onSubmit={ac} className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <label className="text-sm">Kurtarma parolan<input type="password" required autoComplete="current-password" value={parola} onChange={e=>setParola(e.target.value)} className="mt-1 block min-h-11 w-full rounded-xl border border-white/10 bg-slate-950 px-3" /></label>
        <button disabled={islemde || !parola} className="min-h-11 rounded-xl bg-blue-600 px-4 font-semibold text-on-accent disabled:opacity-50">{islemde ? "Açılıyor…" : "Bu cihazda aç"}</button>
      </form>}
      {mesaj && <p role="status" className="mt-4 text-sm text-amber-200">{mesaj}</p>}
    </section>
  </main>;
}
