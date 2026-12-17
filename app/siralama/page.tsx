"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import ProfilGorseli from "@/components/ProfilGorseli";

type SiraKullanicisi = {
  sira: number;
  kullanici_id: string;
  takma_ad: string | null;
  avatar_url: string | null;
  avatar_cerceve_yolu?: string | null;
  puan: number;
  anlatim_sayisi: number;
};

export default function Siralama() {
  const router = useRouter();
  const [liste, setListe] = useState<SiraKullanicisi[]>([]);
  const [benimId, setBenimId] = useState("");
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hata, setHata] = useState("");

  useEffect(() => {
    let aktif = true;
    let kanal: ReturnType<typeof supabase.channel> | null = null;
    let zamanlayici: ReturnType<typeof setTimeout> | undefined;

    async function siralamayiGetir() {
      const { data: kullanici } = await supabase.auth.getUser();
      if (!aktif) return;
      if (!kullanici.user) {
        router.replace("/giris");
        return;
      }
      setBenimId(kullanici.user.id);

      const { data, error } = await supabase.rpc("topluluk_siralamasi");

      if (!aktif) return;
      if (error) {
        setHata("Sıralama yüklenemedi. Biraz sonra tekrar dene.");
        setYukleniyor(false);
        return;
      }

      const siralama = (data ?? []) as SiraKullanicisi[];
      const kullaniciIdleri = siralama.map((kisi) => kisi.kullanici_id);
      if (kullaniciIdleri.length) {
        const { data: profiller, error: profilHatasi } = await supabase
          .from("profil_kartlari")
          .select("kullanici_id, avatar_cerceve_yolu")
          .in("kullanici_id", kullaniciIdleri);
        if (!aktif) return;
        if (profilHatasi) {
          setHata("Profil görselleri yüklenemedi. Biraz sonra tekrar dene.");
          setYukleniyor(false);
          return;
        }
        const cerceveler = new Map((profiller ?? []).map((profil) => [profil.kullanici_id, profil.avatar_cerceve_yolu]));
        siralama.forEach((kisi) => { kisi.avatar_cerceve_yolu = cerceveler.get(kisi.kullanici_id) ?? null; });
      }
      setListe(siralama);
      setHata("");
      setYukleniyor(false);
    }

    function yenilemeyiPlanla() {
      if (zamanlayici) clearTimeout(zamanlayici);
      zamanlayici = setTimeout(() => void siralamayiGetir(), 150);
    }

    void siralamayiGetir();
    kanal = supabase
      .channel("topluluk-siralamasi")
      .on("postgres_changes", { event: "*", schema: "public", table: "anlatimlar" }, yenilemeyiPlanla)
      .on("postgres_changes", { event: "*", schema: "public", table: "oylar" }, yenilemeyiPlanla)
      .on("postgres_changes", { event: "*", schema: "public", table: "profiller" }, yenilemeyiPlanla)
      .subscribe();

    return () => {
      aktif = false;
      if (zamanlayici) clearTimeout(zamanlayici);
      if (kanal) void supabase.removeChannel(kanal);
    };
  }, [router]);

  const ben = liste.find((kisi) => kisi.kullanici_id === benimId);

  return (
    <main data-app-theme="light" className="mx-auto min-h-dvh w-full max-w-5xl px-4 pt-6 pb-28 text-slate-100 sm:px-6 sm:pt-10 xl:px-8">
      <header className="mb-6 rounded-3xl border border-amber-200/10 bg-gradient-to-br from-amber-300/10 via-slate-900 to-slate-900 p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-200">Katkıların görünür olsun</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">Topluluk sıralaması</h1>
        <p className="mt-3 max-w-xl text-sm leading-6 text-slate-400">Anlatımlarına gelen her faydalı oy bir puan kazandırır. Sıralama yeni oylarla kendiliğinden güncellenir.</p>
        <p className="mt-4 inline-flex rounded-full border border-white/10 bg-slate-950/60 px-3 py-1.5 text-xs text-slate-400">Tüm zamanlar</p>
      </header>

      {ben && ben.sira > 10 && (
        <div className="mb-4 flex items-center justify-between rounded-2xl border border-cyan-300/20 bg-cyan-300/10 px-4 py-3 text-sm">
          <span className="text-cyan-100">Senin sıran: <strong>#{ben.sira}</strong></span>
          <span className="text-cyan-200">{ben.puan} puan</span>
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border border-white/10 bg-slate-900/75 shadow-xl shadow-black/10">
        <div className="grid grid-cols-[3rem_minmax(0,1fr)_auto] gap-3 border-b border-white/10 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 sm:grid-cols-[4rem_minmax(0,1fr)_7rem_7rem]">
          <span>Sıra</span><span>Öğrenci</span><span className="text-right sm:text-center">Anlatım</span><span className="text-right">Puan</span>
        </div>

        {yukleniyor ? (
          <p className="px-5 py-12 text-center text-sm text-slate-400">Sıralama yükleniyor…</p>
        ) : hata ? (
          <p role="alert" className="px-5 py-12 text-center text-sm text-rose-200">{hata}</p>
        ) : liste.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <p className="font-medium text-slate-200">Henüz sıralama oluşmadı</p>
            <p className="mt-2 text-sm text-slate-400">İlk anlatımı paylaş, topluluğa katkıda bulun.</p>
          </div>
        ) : (
          liste.slice(0, 10).map((kisi, index) => (
            <article key={kisi.kullanici_id} className={`grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-3 border-b border-white/5 px-4 py-3.5 last:border-0 sm:grid-cols-[4rem_minmax(0,1fr)_7rem_7rem] ${kisi.kullanici_id === benimId ? "bg-cyan-300/5" : ""}`}>
              <span className={`text-center text-sm font-bold ${index < 3 ? "text-amber-200" : "text-slate-500"}`}>#{index + 1}</span>
              <div className="flex min-w-0 items-center gap-3">
                <ProfilGorseli avatarUrl={kisi.avatar_url} cerceveYolu={kisi.avatar_cerceve_yolu} ad={kisi.takma_ad} boyut="h-10 w-10" sizes="40px" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-100">{kisi.takma_ad ? `@${kisi.takma_ad}` : "İsimsiz öğrenci"}</p>
                  {kisi.kullanici_id === benimId && <p className="text-xs text-cyan-300">Sen</p>}
                </div>
              </div>
              <span className="text-right text-sm text-slate-400 sm:text-center">{kisi.anlatim_sayisi}</span>
              <span className="text-right text-sm font-semibold text-amber-100">{kisi.puan}</span>
            </article>
          ))
        )}
      </section>
      <p className="mt-3 text-xs leading-5 text-slate-500">Puan, anlatımların aldığı faydalı oy sayısına göre hesaplanır. Eşit puanda daha çok anlatım paylaşan üstte görünür.</p>
    </main>
  );
}
