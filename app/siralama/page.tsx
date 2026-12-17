"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FiArrowRight, FiCheck } from "react-icons/fi";
import { supabase } from "@/lib/supabase";
import ProfilGorseli from "@/components/ProfilGorseli";

type Donem = "hafta" | "tum";
type Kisi = {
  donem: Donem;
  sira: number;
  kullanici_id: string;
  takma_ad: string | null;
  avatar_url: string | null;
  avatar_cerceve_yolu: string | null;
  puan: number;
  anlatim: number;
};
type Soru = { id: string; ders: string; konu: string; baslik: string; olusturma_tarihi: string };
type Ozet = {
  siralama: Kisi[];
  topluluk: { soru: number; anlatim: number; faydali: number };
  bekleyen_sayisi: number;
  bekleyen: Soru[];
};

const HAFTALIK_HEDEF = 3;
const TASLAR = [
  { ad: "İlk anlatım", tur: "anlatim", hedef: 1 },
  { ad: "İlk faydalı oy", tur: "puan", hedef: 1 },
  { ad: "5 anlatım", tur: "anlatim", hedef: 5 },
  { ad: "10 faydalı oy", tur: "puan", hedef: 10 },
  { ad: "25 anlatım", tur: "anlatim", hedef: 25 },
  { ad: "50 faydalı oy", tur: "puan", hedef: 50 },
] as const;

const KART = "rounded-3xl border border-white/10 bg-slate-900/80 p-5 sm:p-6";

function ad(kisi: Kisi) {
  return kisi.takma_ad ? `@${kisi.takma_ad}` : "İsimsiz öğrenci";
}

function zaman(tarih: string) {
  const saat = Math.floor((Date.now() - new Date(tarih).getTime()) / 3_600_000);
  if (saat < 1) return "az önce";
  if (saat < 24) return `${saat} saat önce`;
  return `${Math.floor(saat / 24)} gün önce`;
}

function hedefMetni(ben: Kisi | undefined, ustteki: Kisi | undefined, donem: Donem) {
  if (!ben) return donem === "hafta" ? "Bu hafta henüz listede değilsin. Bir anlatım yaz, listeye gir." : "İlk anlatımını yaz, listeye gir.";
  if (!ustteki) return "Zirvedesin. Yerini korumak için anlatmaya devam et.";
  const fark = ustteki.puan - ben.puan + 1;
  return `${ustteki.sira}. sıraya geçmek için ${fark} faydalı oy daha.`;
}

export default function Katki() {
  const router = useRouter();
  const [ozet, setOzet] = useState<Ozet | null>(null);
  const [benimId, setBenimId] = useState("");
  const [donem, setDonem] = useState<Donem>("hafta");
  const [ders, setDers] = useState("");
  const [hata, setHata] = useState("");
  const [deneme, setDeneme] = useState(0);

  useEffect(() => {
    let aktif = true;
    let zamanlayici: ReturnType<typeof setTimeout> | undefined;

    async function getir() {
      const { data: oturum } = await supabase.auth.getSession();
      if (!aktif) return;
      if (!oturum.session) {
        router.replace("/giris");
        return;
      }
      setBenimId(oturum.session.user.id);
      const { data, error } = await supabase.rpc("katki_ozeti");
      if (!aktif) return;
      if (error) setHata("Sayfa yüklenemedi.");
      else {
        setOzet(data as Ozet);
        setHata("");
      }
    }

    function yenilemeyiPlanla() {
      if (zamanlayici) clearTimeout(zamanlayici);
      zamanlayici = setTimeout(() => void getir(), 1000);
    }

    void getir();
    const kanal = supabase
      .channel("katki-sayfasi")
      .on("postgres_changes", { event: "*", schema: "public", table: "sorular" }, yenilemeyiPlanla)
      .on("postgres_changes", { event: "*", schema: "public", table: "anlatimlar" }, yenilemeyiPlanla)
      .on("postgres_changes", { event: "*", schema: "public", table: "oylar" }, yenilemeyiPlanla)
      .subscribe();

    return () => {
      aktif = false;
      if (zamanlayici) clearTimeout(zamanlayici);
      void supabase.removeChannel(kanal);
    };
  }, [router, deneme]);

  const donemListesi = ozet?.siralama.filter((k) => k.donem === donem) ?? [];
  const ben = donemListesi.find((k) => k.kullanici_id === benimId);
  const ustteki = ben ? donemListesi.find((k) => k.sira === ben.sira - 1) : undefined;
  // Rows outside the top ten are only fetched for the goal line.
  const liste = donemListesi.filter((k) => k.sira <= 10);
  const tumBen = ozet?.siralama.find((k) => k.donem === "tum" && k.kullanici_id === benimId);
  const haftaBen = ozet?.siralama.find((k) => k.donem === "hafta" && k.kullanici_id === benimId);
  const haftalikAnlatim = haftaBen?.anlatim ?? 0;
  const dersler = [...new Set(ozet?.bekleyen.map((s) => s.ders) ?? [])];
  const seciliDers = dersler.includes(ders) ? ders : "";
  const bekleyen = (ozet?.bekleyen ?? []).filter((s) => !seciliDers || s.ders === seciliDers).slice(0, 5);
  const podyum = liste.slice(0, 3);

  return (
    <main data-app-theme="light" className="mx-auto min-h-dvh w-full max-w-5xl px-4 pb-32 pt-6 text-slate-100 sm:px-6 sm:pt-10">
      <header className="mb-5">
        <h1 className="text-3xl font-bold tracking-tight">Katkı</h1>
        <p className="mt-2 text-sm leading-6 text-slate-400">Birinin takıldığı soruyu anlat. Aldığın her faydalı oy bir puan.</p>
      </header>

      {hata && (
        <div role="alert" className={`${KART} mb-4 flex flex-wrap items-center justify-between gap-3`}>
          <span className="text-sm">{hata}</span>
          <button type="button" onClick={() => setDeneme((x) => x + 1)} className="min-h-11 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-on-accent">Tekrar dene</button>
        </div>
      )}

      {!ozet ? (!hata && <p role="status" className="py-16 text-center text-sm text-slate-400">Yükleniyor…</p>) : (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <div className="grid gap-4">
            <section className={KART} aria-labelledby="durum">
              <h2 id="durum" className="text-lg font-bold">Senin durumun</h2>
              <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
                {[
                  ["Sıran", ben ? `#${ben.sira}` : "–"],
                  ["Puan", ben?.puan ?? 0],
                  ["Anlatım", ben?.anlatim ?? 0],
                ].map(([etiket, deger]) => (
                  <div key={etiket} className="rounded-2xl border border-white/10 py-3">
                    <dd className="text-2xl font-bold text-cyan-300">{deger}</dd>
                    <dt className="text-xs text-slate-400">{etiket}</dt>
                  </div>
                ))}
              </dl>
              <p className="mt-3 text-sm text-slate-300">{hedefMetni(ben, ustteki, donem)}</p>
              <div className="mt-4">
                <div className="flex justify-between text-xs text-slate-400">
                  <span>Haftalık hedef: {HAFTALIK_HEDEF} anlatım</span>
                  <span>{Math.min(haftalikAnlatim, HAFTALIK_HEDEF)}/{HAFTALIK_HEDEF}</span>
                </div>
                <div role="progressbar" aria-label="Haftalık anlatım hedefi" aria-valuemin={0} aria-valuemax={HAFTALIK_HEDEF} aria-valuenow={Math.min(haftalikAnlatim, HAFTALIK_HEDEF)} className="mt-1.5 h-2 overflow-hidden rounded-full border border-white/10">
                  <div className="h-full rounded-full bg-blue-600" style={{ width: `${(Math.min(haftalikAnlatim, HAFTALIK_HEDEF) / HAFTALIK_HEDEF) * 100}%` }} />
                </div>
              </div>
            </section>

            <section className={KART} aria-labelledby="bekleyen">
              <div className="flex items-baseline justify-between gap-3">
                <h2 id="bekleyen" className="text-lg font-bold">Cevap bekleyenler</h2>
                <span className="text-sm text-slate-400">{ozet.bekleyen_sayisi} soru</span>
              </div>
              {dersler.length > 1 && (
                <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                  {["", ...dersler].map((d) => (
                    <button key={d || "hepsi"} type="button" aria-pressed={seciliDers === d} onClick={() => setDers(d)}
                      className={`min-h-10 shrink-0 rounded-full border px-3 text-xs font-semibold ${seciliDers === d ? "border-cyan-300 bg-cyan-300/10 text-cyan-300" : "border-white/10 text-slate-300"}`}>
                      {d || "Hepsi"}
                    </button>
                  ))}
                </div>
              )}
              {bekleyen.length === 0 ? (
                <p className="mt-4 text-sm text-slate-400">Şu an cevap bekleyen soru yok. <Link href="/soru-ekle" className="text-cyan-300 underline">Sen bir soru sor</Link>.</p>
              ) : (
                <ul className="mt-3 divide-y divide-white/10">
                  {bekleyen.map((s) => (
                    <li key={s.id}>
                      <Link href={`/sorular?soru=${s.id}`} className="flex min-h-14 items-center gap-3 py-3">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">{s.baslik}</span>
                          <span className="block truncate text-xs text-slate-400">{s.ders} · {s.konu} · {zaman(s.olusturma_tarihi)}</span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-cyan-300">Anlat <FiArrowRight aria-hidden="true" /></span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <div className="grid gap-4">
            <section className={KART} aria-labelledby="liste">
              <div className="flex items-center justify-between gap-3">
                <h2 id="liste" className="text-lg font-bold">Sıralama</h2>
                <div className="flex rounded-full border border-white/10 p-1">
                  {([["hafta", "Bu hafta"], ["tum", "Tüm zamanlar"]] as const).map(([id, etiket]) => (
                    <button key={id} type="button" aria-pressed={donem === id} onClick={() => setDonem(id)}
                      className={`min-h-9 rounded-full px-3 text-xs font-semibold ${donem === id ? "bg-blue-600 text-on-accent" : "text-slate-400"}`}>
                      {etiket}
                    </button>
                  ))}
                </div>
              </div>

              {liste.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-400">{donem === "hafta" ? "Bu hafta henüz kimse anlatmadı. İlk sıra boş!" : "Henüz sıralama oluşmadı."}</p>
              ) : (
                <>
                  <ol className="mt-5 flex items-end justify-center gap-2">
                    {podyum.map((k, i) => (
                      <li key={k.kullanici_id} className={`w-1/3 ${i === 0 ? "order-2" : i === 1 ? "order-1" : "order-3"}`}>
                        <Link href={`/profil/${k.kullanici_id}`} className={`flex flex-col items-center rounded-2xl border px-2 text-center ${i === 0 ? "border-amber-300/40 bg-amber-300/10 pb-5 pt-4" : "border-white/10 py-3"}`}>
                          <ProfilGorseli avatarUrl={k.avatar_url} cerceveYolu={k.avatar_cerceve_yolu} ad={k.takma_ad} boyut={i === 0 ? "h-16 w-16" : "h-12 w-12"} sizes="64px" />
                          <span className="mt-2 w-full truncate text-xs font-semibold">{ad(k)}</span>
                          <span className="text-xs text-slate-400">#{k.sira} · {k.puan} puan</span>
                        </Link>
                      </li>
                    ))}
                  </ol>
                  {liste.length > 3 && (
                    <ol className="mt-3 divide-y divide-white/10">
                      {liste.slice(3).map((k) => (
                        <li key={k.kullanici_id}>
                          <Link href={`/profil/${k.kullanici_id}`} className="flex min-h-14 items-center gap-3 py-2">
                            <span className="w-7 text-center text-sm font-bold text-slate-400">{k.sira}</span>
                            <ProfilGorseli avatarUrl={k.avatar_url} cerceveYolu={k.avatar_cerceve_yolu} ad={k.takma_ad} />
                            <span className="min-w-0 flex-1 truncate text-sm font-semibold">{ad(k)}{k.kullanici_id === benimId && <span className="ml-1 text-xs text-cyan-300">Sen</span>}</span>
                            <span className="text-sm text-slate-300">{k.puan} puan</span>
                          </Link>
                        </li>
                      ))}
                    </ol>
                  )}
                </>
              )}
            </section>

            <section className={KART} aria-labelledby="hafta">
              <h2 id="hafta" className="text-lg font-bold">Bu hafta toplulukta</h2>
              <p className="mt-2 text-sm leading-6 text-slate-300">{ozet.topluluk.soru} soru soruldu, {ozet.topluluk.anlatim} anlatım yazıldı, {ozet.topluluk.faydali} faydalı oy verildi.</p>
            </section>

            <section className={KART} aria-labelledby="taslar">
              <h2 id="taslar" className="text-lg font-bold">Kilometre taşların</h2>
              <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {TASLAR.map((t) => {
                  const deger = tumBen?.[t.tur] ?? 0;
                  const tamam = deger >= t.hedef;
                  return (
                    <li key={t.ad} className={`rounded-2xl border p-3 ${tamam ? "border-cyan-300 bg-cyan-300/10" : "border-white/10"}`}>
                      <p className="text-xs font-semibold">{t.ad}</p>
                      <p className={`mt-1 flex items-center gap-1 text-xs ${tamam ? "text-cyan-300" : "text-slate-400"}`}>
                        {tamam ? <><FiCheck aria-hidden="true" /> Tamam</> : `${deger}/${t.hedef}`}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>
        </div>
      )}
    </main>
  );
}
