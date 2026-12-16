"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

const PAKETLER = [
  { id: "free", ad: "Free", fiyat: "0 TL", ozellikler: ["Soru sor, anlatım yaz", "Oylama, sıralama ve mesajlaşma", "KAI Koç: topluluk araması (sınırsız)"] },
  { id: "standart", ad: "Standart", fiyat: "50 TL / ay", ozellikler: ["Free’deki her şey", "Yeni özellikler yakında"] },
  { id: "pro", ad: "Pro", fiyat: "100 TL / ay", ozellikler: ["Free’deki her şey", "Yeni özellikler yakında"] },
];

export default function Abonelik() {
  const [paket, setPaket] = useState("");
  useEffect(() => {
    void supabase.rpc("kai_paketi").then(({ data }) => setPaket((data as string) ?? ""));
  }, []);

  return (
    <main data-app-theme="light" className="mx-auto min-h-dvh w-full max-w-md px-4 py-8 pb-28 text-slate-100">
      <h1 className="text-2xl font-bold">Paketler</h1>
      {PAKETLER.map((p) => (
        <section key={p.id} className="mt-4 rounded-2xl border border-white/10 bg-slate-900 p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="text-lg font-semibold">{p.ad}</h2>
            <span className="font-bold text-blue-300">{p.fiyat}</span>
          </div>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-300">
            {p.ozellikler.map((o) => <li key={o}>{o}</li>)}
          </ul>
          {paket === p.id
            ? <p className="mt-4 text-sm font-semibold text-blue-300">Mevcut paketin</p>
            : p.id !== "free" && <button type="button" disabled className="mt-4 min-h-11 w-full rounded-xl border border-white/10 text-sm font-semibold text-slate-400">Ödeme yakında</button>}
        </section>
      ))}
    </main>
  );
}
