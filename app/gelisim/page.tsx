"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useYetkiler } from "@/lib/abonelik";
import { supabase } from "@/lib/supabase";
import { tumSatirlar } from "@/lib/tum-satirlar";
import { parcala } from "@/lib/parcala";

type Konu = { ad: string; soru: number; anlatim: number; faydali: number };
type Analiz = { soru: number; anlatim: number; faydali: number; konular: Konu[]; haftalar: number[] };

const HAFTA = 7 * 86_400_000;

// Computed on the device from the user's own questions, explanations and the votes on them.
async function analizEt(): Promise<Analiz> {
  const { data: oturum } = await supabase.auth.getSession();
  const uid = oturum.session?.user.id;
  if (!uid) throw new Error("giris");
  const [s, a] = await Promise.all([
    tumSatirlar((bas, son) => supabase.from("sorular")
      .select("id, ders, konu, olusturma_tarihi")
      .eq("kullanici_id", uid)
      .order("olusturma_tarihi", { ascending: false }).order("id", { ascending: false })
      .range(bas, son)),
    tumSatirlar((bas, son) => supabase.from("anlatimlar")
      .select("id, olusturma_tarihi, sorular(ders, konu)")
      .eq("kullanici_id", uid)
      .order("olusturma_tarihi", { ascending: false }).order("id", { ascending: false })
      .range(bas, son)),
  ]);
  if (s.error || a.error) throw new Error("okuma");
  const sorular = s.data ?? [];
  const anlatimlar = a.data as unknown as { id: string; olusturma_tarihi: string; sorular: { ders: string; konu: string } | null }[];
  const o = anlatimlar.length
    ? await parcala(anlatimlar.map((x) => x.id), (idler) =>
      tumSatirlar((bas, son) => supabase.from("oylar")
        .select("anlatim_id")
        .eq("oy_turu", "faydali")
        .in("anlatim_id", idler)
        .order("anlatim_id")
        .order("kullanici_id")
        .range(bas, son)))
    : { data: [], error: null };
  if (o.error) throw new Error("okuma");
  const faydaliOylar = o.data ?? [];

  const konular = new Map<string, Konu>();
  const faydaliOySayilari = new Map<string, number>();
  for (const oy of faydaliOylar) {
    faydaliOySayilari.set(oy.anlatim_id, (faydaliOySayilari.get(oy.anlatim_id) ?? 0) + 1);
  }
  const konu = (ders: string, ad: string) => {
    const anahtar = `${ders} · ${ad}`;
    if (!konular.has(anahtar)) konular.set(anahtar, { ad: anahtar, soru: 0, anlatim: 0, faydali: 0 });
    return konular.get(anahtar)!;
  };
  const haftalar = Array<number>(8).fill(0);
  const haftayaEkle = (tarih: string) => {
    const kac = Math.floor((Date.now() - new Date(tarih).getTime()) / HAFTA);
    if (kac >= 0 && kac < 8) haftalar[7 - kac]++;
  };
  for (const x of sorular) { konu(x.ders, x.konu).soru++; haftayaEkle(x.olusturma_tarihi); }
  for (const x of anlatimlar) {
    haftayaEkle(x.olusturma_tarihi);
    if (!x.sorular) continue;
    const k = konu(x.sorular.ders, x.sorular.konu);
    k.anlatim++;
    k.faydali += faydaliOySayilari.get(x.id) ?? 0;
  }
  return {
    soru: sorular.length, anlatim: anlatimlar.length, faydali: faydaliOylar.length, haftalar,
    konular: [...konular.values()].sort((x, y) => y.soru + y.anlatim - (x.soru + x.anlatim)).slice(0, 15),
  };
}

export default function Gelisim() {
  const yetkiler = useYetkiler();
  const [analiz, setAnaliz] = useState<Analiz | null>(null);
  const [hata, setHata] = useState(false);
  const acik = !!yetkiler?.includes("gelisim_analizi");

  useEffect(() => {
    if (acik) analizEt().then(setAnaliz, () => setHata(true));
  }, [acik]);

  const enCok = Math.max(1, ...(analiz?.haftalar ?? []));

  return (
    <main data-app-theme="light" className="mx-auto min-h-dvh w-full max-w-md px-4 py-8 pb-28 text-slate-100">
      <h1 className="text-2xl font-bold">Gelişim analizim</h1>

      {yetkiler && !acik && <p className="mt-4 text-sm text-slate-300">Bu özellik Destekçi paketinde. <Link href="/abonelik" className="text-blue-300 underline">Paketi incele</Link></p>}
      {hata && <p role="alert" className="mt-4 text-sm text-red-400">Analiz hazırlanamadı. Sayfayı yenile.</p>}

      {analiz && (
        <>
          <dl className="mt-5 grid grid-cols-3 gap-2">
            {([["Soru", analiz.soru], ["Anlatım", analiz.anlatim], ["Faydalı oy", analiz.faydali]] as const).map(([ad, sayi]) => (
              <div key={ad} className="rounded-2xl border border-white/10 bg-slate-900 p-3 text-center">
                <dt className="text-xs text-slate-400">{ad}</dt>
                <dd className="mt-1 text-2xl font-bold tabular-nums">{sayi}</dd>
              </div>
            ))}
          </dl>

          <h2 className="mt-6 text-sm font-semibold">Son 8 haftada paylaşımların</h2>
          <ol className="mt-3 flex h-28 items-end gap-2" aria-label="Haftalık paylaşım sayısı, eskiden yeniye">
            {analiz.haftalar.map((n, i) => (
              <li key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                <span className="text-xs tabular-nums text-slate-400">{n}</span>
                <span className="w-full rounded-t-md bg-blue-600" style={{ height: `${(n / enCok) * 75}%`, minHeight: 2 }} />
              </li>
            ))}
          </ol>

          <h2 className="mt-6 text-sm font-semibold">Konuların</h2>
          {!analiz.konular.length && <p className="mt-2 text-sm text-slate-400">Henüz soru ya da anlatım paylaşmadın.</p>}
          <ul className="mt-2 flex flex-col gap-2">
            {analiz.konular.map((k) => (
              <li key={k.ad} className="rounded-2xl border border-white/10 bg-slate-900 p-3">
                <p className="text-sm font-semibold">{k.ad}</p>
                <p className="mt-1 text-xs text-slate-400">{k.soru} soru · {k.anlatim} anlatım · {k.faydali} faydalı oy</p>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
