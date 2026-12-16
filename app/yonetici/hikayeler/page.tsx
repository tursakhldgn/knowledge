"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { gorselAdresi, type Hikaye } from "@/components/hikaye/ortak";

const kutu = "w-full rounded-xl border border-white/15 bg-slate-900 px-4 py-3 text-sm text-slate-100";
const etiket = "flex flex-col gap-1.5 text-sm font-semibold";

// Shrinks the poster to at most 1080x1920 WebP before upload.
async function kucult(dosya: File): Promise<Blob> {
  const resim = await createImageBitmap(dosya);
  const oran = Math.min(1, 1080 / resim.width, 1920 / resim.height);
  const tuval = document.createElement("canvas");
  tuval.width = Math.round(resim.width * oran);
  tuval.height = Math.round(resim.height * oran);
  tuval.getContext("2d")!.drawImage(resim, 0, 0, tuval.width, tuval.height);
  resim.close();
  const blob = await new Promise<Blob | null>((tamam) => tuval.toBlob(tamam, "image/webp", 0.85));
  // Some Safari versions cannot write WebP and hand back a PNG; use JPEG there.
  if (blob?.type === "image/webp") return blob;
  const jpeg = await new Promise<Blob | null>((tamam) => tuval.toBlob(tamam, "image/jpeg", 0.85));
  if (!jpeg) throw new Error("Görsel işlenemedi.");
  return jpeg;
}

export default function HikayeYonetimi() {
  const [yetki, setYetki] = useState<boolean | null>(null);
  const [liste, setListe] = useState<Hikaye[]>([]);
  const [dosya, setDosya] = useState<File | null>(null);
  const [mesaj, setMesaj] = useState("");
  const [mesgul, setMesgul] = useState(false);

  async function yukle() {
    const { data, error } = await supabase.from("hikayeler").select("id, reklamveren, gorsel_yolu, baglanti, bitis").order("olusturma_tarihi", { ascending: false });
    if (error) setMesaj("Hikâyeler okunamadı. Veritabanı güncellemesi (202612170001_hikayeler.sql) çalıştırıldı mı?");
    else setListe((data ?? []) as Hikaye[]);
  }

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      // Only decides what is shown; the database rules are what actually protect the data.
      const admin = data.session?.user.app_metadata?.role === "admin";
      setYetki(admin);
      if (admin) void yukle();
    });
  }, []);

  async function ekle(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const alanlar = new FormData(form);
    const reklamveren = String(alanlar.get("reklamveren")).trim();
    const baglanti = String(alanlar.get("baglanti")).trim();
    const gun = Number(alanlar.get("gun"));
    if (!dosya || !reklamveren) { setMesaj("Reklamveren adı ve afiş gerekli."); return; }
    if (baglanti && !baglanti.startsWith("https://")) { setMesaj("Bağlantı https:// ile başlamalı."); return; }
    setMesgul(true);
    setMesaj("");
    try {
      const gorsel = await kucult(dosya);
      const yol = `${crypto.randomUUID()}.${gorsel.type === "image/webp" ? "webp" : "jpg"}`;
      const depo = supabase.storage.from("hikayeler");
      const { error: yuklemeHatasi } = await depo.upload(yol, gorsel, { contentType: gorsel.type });
      if (yuklemeHatasi) throw new Error("Afiş yüklenemedi.");
      const { error } = await supabase.from("hikayeler").insert({
        reklamveren, gorsel_yolu: yol, baglanti: baglanti || null, bitis: new Date(Date.now() + gun * 86_400_000).toISOString(),
      });
      if (error) { await depo.remove([yol]); throw new Error("Hikâye kaydedilemedi."); }
      form.reset();
      setDosya(null);
      setMesaj("Yayınlandı.");
      await yukle();
    } catch (hata) {
      setMesaj(hata instanceof Error ? hata.message : "Bir şeyler ters gitti.");
    } finally {
      setMesgul(false);
    }
  }

  async function sil(h: Hikaye) {
    if (!window.confirm(`${h.reklamveren} hikâyesi silinsin mi?`)) return;
    const { error } = await supabase.from("hikayeler").delete().eq("id", h.id);
    if (error) { setMesaj("Silinemedi."); return; }
    await supabase.storage.from("hikayeler").remove([h.gorsel_yolu]);
    await yukle();
  }

  return (
    <main className="mx-auto min-h-dvh w-full max-w-xl px-4 py-8 pb-28 text-slate-100">
      <Link href="/" className="text-sm text-blue-400 underline">Akışa dön</Link>
      <h1 className="mt-3 text-2xl font-bold">Reklam hikâyeleri</h1>

      {yetki === false && <p className="mt-4 text-sm text-slate-400">Bu sayfa yalnızca yöneticiler içindir.</p>}

      {yetki && (
        <>
          <form onSubmit={(e) => void ekle(e)} className="mt-5 flex flex-col gap-4">
            <label className={etiket}>Reklamveren (dairenin altında yazar)
              <input name="reklamveren" required maxLength={40} className={kutu} placeholder="A Yayınları" />
            </label>
            <label className={etiket}>Afiş (dikey görsel en iyi durur, 1080×1920)
              <input type="file" accept="image/png,image/jpeg,image/webp" required onChange={(e) => setDosya(e.target.files?.[0] ?? null)} className={kutu} />
            </label>
            <label className={etiket}>Bağlantı (isteğe bağlı)
              <input name="baglanti" type="url" maxLength={500} className={kutu} placeholder="https://" />
            </label>
            <label className={etiket}>Kaç gün yayında kalsın
              <input name="gun" type="number" min={1} max={90} defaultValue={7} required className={kutu} />
            </label>
            <button type="submit" disabled={mesgul} className="min-h-12 rounded-2xl bg-blue-600 font-semibold text-on-accent disabled:opacity-50">{mesgul ? "Yükleniyor…" : "Yayınla"}</button>
          </form>

          {mesaj && <p role="status" className="mt-3 text-sm text-slate-300">{mesaj}</p>}

          <ul className="mt-8 flex flex-col gap-3">
            {liste.map((h) => (
              <li key={h.id} className="flex items-center gap-3 rounded-2xl border border-white/10 p-3">
                {/* eslint-disable-next-line @next/next/no-img-element -- remote poster thumbnail */}
                <img src={gorselAdresi(h.gorsel_yolu)} alt="" className="h-16 w-12 rounded-lg object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{h.reklamveren}</p>
                  <p className="text-xs text-slate-400">{new Date(h.bitis) > new Date() ? "Yayında, bitiş: " : "Süresi doldu: "}{new Date(h.bitis).toLocaleDateString("tr-TR")}</p>
                </div>
                <button type="button" onClick={() => void sil(h)} className="min-h-11 px-3 text-sm font-semibold text-red-400">Sil</button>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
