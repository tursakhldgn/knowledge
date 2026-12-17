"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { FiCheck } from "react-icons/fi";
import { AYLIK_UCRET, PROFIL_RENKLERI, useYetkiler } from "@/lib/abonelik";
import { supabase } from "@/lib/supabase";

const UCRETSIZ = ["Soru sor, anlatım yaz, mesajlaş", "Kütüphanem ve ZIP yedek", "KAI Koç ve “KAI ile İncele”"];
const DESTEKCI = ["Konu ve gelişim analizin", "Profilinde Destekçi rozeti", "Profil rengi seçimi", "Kütüphaneyi klasörlere göre toplu indirme"];

function Liste({ maddeler }: { maddeler: string[] }) {
  return (
    <ul className="mt-3 flex flex-col gap-2 text-sm text-slate-300">
      {maddeler.map((m) => <li key={m} className="flex gap-2"><FiCheck aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-blue-300" />{m}</li>)}
    </ul>
  );
}

export default function Abonelik() {
  const yetkiler = useYetkiler();
  const [renk, setRenk] = useState("");
  const [mesaj, setMesaj] = useState("");
  const destekci = !!yetkiler?.length;

  useEffect(() => {
    void supabase.from("profil_susleri").select("renk").maybeSingle().then(({ data }) => setRenk(data?.renk ?? ""));
  }, []);

  async function renkSec(yeni: string) {
    setMesaj("");
    const { error } = await supabase.from("profil_susleri").upsert({ renk: yeni }, { onConflict: "kullanici_id" });
    if (error) setMesaj("Renk kaydedilemedi, tekrar dene.");
    else setRenk(yeni);
  }

  return (
    <main data-app-theme="light" className="mx-auto min-h-dvh w-full max-w-md px-4 py-8 pb-28 text-slate-100">
      <h1 className="text-2xl font-bold">Destekçi ol</h1>
      <p className="mt-2 text-sm leading-6 text-slate-400">Temel özellikler herkese ücretsiz ve öyle kalacak. Destekçi paketi ek özellikler açar, Knowledge’ın gelişmesine katkı sağlar.</p>

      <section className="mt-5 rounded-2xl border border-white/10 bg-slate-900 p-5">
        <div className="flex items-baseline justify-between"><h2 className="text-lg font-semibold">Ücretsiz</h2><span className="font-bold">0 TL</span></div>
        <Liste maddeler={UCRETSIZ} />
      </section>

      <section className="mt-4 rounded-2xl border border-cyan-300/40 bg-slate-900 p-5">
        <div className="flex items-baseline justify-between"><h2 className="text-lg font-semibold">Destekçi</h2><span className="font-bold text-blue-300">{AYLIK_UCRET} / ay</span></div>
        <Liste maddeler={DESTEKCI} />
        {destekci
          ? <p className="mt-4 text-sm font-semibold text-blue-300">Destekçisin, teşekkürler!</p>
          : <button type="button" disabled className="mt-4 min-h-11 w-full rounded-xl border border-white/10 text-sm font-semibold text-slate-400">Ödeme henüz açık değil</button>}
      </section>

      {destekci && (
        <section className="mt-4 rounded-2xl border border-white/10 bg-slate-900 p-5">
          <Link href="/gelisim" className="block text-sm font-semibold text-blue-300 underline">Gelişim analizimi aç</Link>
          <p className="mt-4 text-sm font-semibold">Profil rengin</p>
          <div className="mt-2 flex gap-3">
            {PROFIL_RENKLERI.map((r) => (
              <button key={r.id} type="button" aria-label={r.ad} aria-pressed={renk === r.id} onClick={() => void renkSec(r.id)}
                className={`h-11 w-11 rounded-full ${renk === r.id ? "ring-2 ring-slate-100 ring-offset-2 ring-offset-slate-900" : ""}`} style={{ background: r.kod }} />
            ))}
          </div>
          {mesaj && <p role="alert" className="mt-2 text-sm text-red-400">{mesaj}</p>}
        </section>
      )}
    </main>
  );
}
