"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Kayit = {
  soru_id: string;
  olusturuldu_at: string;
  sorular: { id: string; ders: string; konu: string; baslik: string } | null;
};

export default function KaydedilenlerSayfasi() {
  const [kayitlar, setKayitlar] = useState<Kayit[]>([]);
  const [durum, setDurum] = useState<"yukleniyor" | "hazir" | "giris" | "hata">("yukleniyor");
  const [ders, setDers] = useState("");

  useEffect(() => {
    let aktif = true;
    void (async () => {
      const { data: oturum } = await supabase.auth.getUser();
      if (!oturum.user) { if (aktif) setDurum("giris"); return; }
      const { data, error } = await supabase
        .from("kaydedilen_sorular")
        .select("soru_id, olusturuldu_at, sorular(id, ders, konu, baslik)")
        .order("olusturuldu_at", { ascending: false })
        .limit(1000);
      if (!aktif) return;
      if (error) { setDurum("hata"); return; }
      setKayitlar(((data ?? []) as unknown as Kayit[]).filter((k) => k.sorular));
      setDurum("hazir");
    })();
    return () => { aktif = false; };
  }, []);

  async function cikar(soruId: string) {
    const onceki = kayitlar;
    setKayitlar((x) => x.filter((k) => k.soru_id !== soruId));
    const { error } = await supabase.from("kaydedilen_sorular").delete().eq("soru_id", soruId);
    if (error) setKayitlar(onceki);
  }

  const dersler = [...new Set(kayitlar.map((k) => k.sorular!.ders))];
  const gorunen = ders ? kayitlar.filter((k) => k.sorular!.ders === ders) : kayitlar;

  return (
    <main className="mx-auto min-h-dvh w-full max-w-xl px-4 py-6 pb-32 text-slate-100">
      <h1 className="text-xl font-bold">Kaydedilenler</h1>
      <p className="mt-1 text-sm text-slate-400">Tekrar etmek istediğin sorular burada. Sınavdan önce bir göz at.</p>

      {durum === "yukleniyor" && <p role="status" className="py-12 text-center text-sm text-slate-400">Yükleniyor…</p>}
      {durum === "giris" && <p className="py-12 text-center text-sm text-slate-400"><Link href="/giris" className="text-cyan-300 underline">Giriş yap</Link>, kaydettiğin soruları gör.</p>}
      {durum === "hata" && <p role="alert" className="py-12 text-center text-sm text-rose-300">Kaydedilenler yüklenemedi. Sayfayı yenileyip tekrar dene.</p>}

      {durum === "hazir" && kayitlar.length === 0 && (
        <div className="py-16 text-center">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="mx-auto h-12 w-12 text-slate-400"><path d="M6 3h12v18l-6-4-6 4z" /></svg>
          <p className="mt-3 font-semibold">Henüz kayıtlı soru yok</p>
          <p className="mt-1 text-sm text-slate-400">Akışta bir sorunun yanındaki kaydet simgesine dokun.</p>
          <Link href="/sorular" className="mt-5 inline-flex min-h-11 items-center rounded-2xl bg-cyan-300 px-5 font-semibold text-slate-950">Akışa git</Link>
        </div>
      )}

      {durum === "hazir" && kayitlar.length > 0 && (
        <>
          {dersler.length > 1 && (
            <div className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1">
              {["", ...dersler].map((d) => (
                <button key={d || "hepsi"} onClick={() => setDers(d)} aria-pressed={ders === d}
                  className={`min-h-10 shrink-0 rounded-full border px-4 text-sm font-semibold ${ders === d ? "border-slate-100 bg-slate-100 text-slate-950" : "border-white/15 text-slate-300"}`}>
                  {d || `Tümü (${kayitlar.length})`}
                </button>
              ))}
            </div>
          )}
          <ul className="mt-4 divide-y divide-white/10">
            {gorunen.map((k) => (
              <li key={k.soru_id} className="flex items-start gap-3 py-4">
                <Link href={`/sorular?soru=${k.soru_id}`} className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-cyan-300">{k.sorular!.ders} / {k.sorular!.konu}</p>
                  <p className="mt-1 font-semibold leading-snug">{k.sorular!.baslik}</p>
                </Link>
                <button onClick={() => void cikar(k.soru_id)} aria-label="Kaydedilenlerden çıkar" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-100 hover:bg-white/5">
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" className="h-6 w-6"><path d="M6 3h12v18l-6-4-6 4z" /></svg>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
