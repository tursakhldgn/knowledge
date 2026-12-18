"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { cihazKimliginiOku } from "@/lib/dm-encryption";
import { kodlaCihazdaAc, sifrelemeyiOtomatikKur } from "@/lib/dm-kurulum";
import KnowledgeSistemMesaji from "@/components/mesajlar/KnowledgeSistemMesaji";

type Durum = "yukleniyor" | "kurulum" | "kilitli" | "hazir" | "hata";

export default function SifrelemeAyarlari() {
  const router = useRouter();
  const [userId, setUserId] = useState("");
  const [durum, setDurum] = useState<Durum>("yukleniyor");
  const [yeniKod, setYeniKod] = useState("");
  const [mesaj, setMesaj] = useState("");

  async function otomatikKur(uid: string) {
    try {
      const sonuc = await sifrelemeyiOtomatikKur(uid);
      void sonuc.kimlik;
      setYeniKod(sonuc.kod);
      setDurum("hazir");
    } catch (error) {
      if (error instanceof Error && error.message === "VAR") { setDurum("kilitli"); return; }
      setDurum("hata");
      setMesaj(error instanceof Error ? error.message : "Şifreleme kurulamadı.");
    }
  }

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
      if (!publicResult.data && !backupResult.data) { setDurum("kurulum"); void otomatikKur(uid); return; }
      if (!publicResult.data || !backupResult.data) { setDurum("hata"); setMesaj("Şifreleme anahtar kaydı eksik. Destek için site yöneticisine bildir."); return; }
      try {
        const local = await cihazKimliginiOku(uid);
        setDurum(local?.publicKey === publicResult.data.acik_anahtar ? "hazir" : "kilitli");
      } catch (error) { setDurum("hata"); setMesaj(error instanceof Error ? error.message : "Bu cihaz şifreleme anahtarını açamadı."); }
    })();
    return () => { aktif = false; };
  }, [router]);

  async function kodlaAc(kod: string): Promise<string | null> {
    if (!userId) return "Oturum bulunamadı.";
    try { await kodlaCihazdaAc(userId, kod); setDurum("hazir"); return null; }
    catch (error) { return error instanceof Error ? error.message : "Kurtarma kodu yanlış."; }
  }

  return <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 py-8 pb-28 text-slate-100 sm:px-6">
    <h1 className="text-2xl font-bold">Uçtan uca şifreleme</h1>
    <p className="mt-2 text-sm leading-6 text-slate-400">Özel mesajların yalnızca senin ve konuştuğun kişi tarafından okunabilir. Anahtar cihazında otomatik oluşturulur; yeni cihazda mesajlarını açmak için kurtarma kodu gerekir.</p>
    <section className="mt-6 rounded-2xl border border-white/10 bg-slate-900/70 p-5">
      <p role="status" className="text-sm text-slate-300">{durum === "hazir" ? "Bu cihaz şifreli mesaj göndermeye hazır." : durum === "yukleniyor" || durum === "kurulum" ? "Şifreleme anahtarın hazırlanıyor…" : durum === "kilitli" ? "Bu cihazda mesajlarını açmak için kurtarma kodunu gir." : mesaj}</p>
      <div className="mt-4">
        <KnowledgeSistemMesaji yeniKod={yeniKod} kapat={() => setYeniKod("")} kilitli={durum === "kilitli"} ac={kodlaAc} />
      </div>
      {mesaj && durum !== "hata" && <p role="status" className="mt-2 text-sm text-amber-200">{mesaj}</p>}
    </section>
  </main>;
}
