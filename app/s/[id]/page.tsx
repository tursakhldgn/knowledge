import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { paylasilanSoruGetir } from "@/lib/paylasilan-soru";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const soru = await paylasilanSoruGetir(id);
  if (!soru) return { title: "Soru bulunamadı | Knowledge" };
  const aciklama = `${soru.ders} / ${soru.konu} · Bunu çözebilir misin? Cevap ve anlatımlar Knowledge’da.`;
  return {
    title: `${soru.baslik} | Knowledge`,
    description: aciklama,
    openGraph: { title: `🤔 ${soru.baslik}`, description: aciklama, type: "article", locale: "tr_TR" },
    twitter: { card: "summary_large_image", title: `🤔 ${soru.baslik}`, description: aciklama },
  };
}

// params is request-time data, so it is read behind a <Suspense> boundary (Cache Components).
export default function PaylasilanSoruSayfasi({ params }: Props) {
  return (
    <Suspense fallback={<main className="min-h-dvh" />}>
      <PaylasilanSoru params={params} />
    </Suspense>
  );
}

async function PaylasilanSoru({ params }: Props) {
  const { id } = await params;
  const soru = await paylasilanSoruGetir(id);
  if (!soru) notFound();

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-12 pb-32 text-slate-100">
      <p className="text-sm font-semibold text-slate-400">Biri sana meydan okudu 👀</p>
      <h1 className="mt-2 text-3xl font-bold leading-tight">Bunu çözebilir misin?</h1>

      <article className="mt-6 rounded-3xl border-2 border-cyan-300 bg-slate-900 p-6">
        <p className="text-sm font-semibold text-cyan-300">{soru.ders} / {soru.konu}</p>
        <h2 className="mt-2 text-xl font-semibold leading-snug">{soru.baslik}</h2>
        <p className="mt-5 text-sm text-slate-400">Cevabını kodla:</p>
        <div className="mt-2 flex gap-3" aria-hidden="true">
          {["A", "B", "C", "D", "E"].map((h) => (
            <span key={h} className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-cyan-300 text-sm font-semibold text-cyan-300">{h}</span>
          ))}
        </div>
      </article>

      <Link href={`/sorular?soru=${soru.id}`} className="mt-6 flex min-h-12 items-center justify-center rounded-2xl bg-cyan-300 px-4 font-semibold text-slate-950">
        {soru.anlatim_sayisi > 0 ? `${soru.anlatim_sayisi} anlatımı gör` : "Cevabı sen anlat"}
      </Link>
      <p className="mt-3 text-center text-sm text-slate-400">
        Knowledge’da YKS öğrencileri sorularını soruyor, bildiklerini anlatıyor.
      </p>
    </main>
  );
}
