"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { FiPlus } from "react-icons/fi";
import { supabase } from "@/lib/supabase";
import HikayeGoruntuleyici from "./HikayeGoruntuleyici";
import { gorselAdresi, type Hikaye } from "./ortak";

const ANAHTAR = "gorulenHikayeler";

function gorulenleriOku(): string[] {
  try { return JSON.parse(localStorage.getItem(ANAHTAR) ?? "[]"); } catch { return []; }
}

// Instagram style circles above the feed. Which ones were seen is kept only on this device.
export default function Hikayeler() {
  const [liste, setListe] = useState<Hikaye[]>([]);
  const [yonetici, setYonetici] = useState(false);
  const [gorulen, setGorulen] = useState<string[]>([]);
  const [acik, setAcik] = useState<number | null>(null);

  useEffect(() => {
    let etkin = true;
    void (async () => {
      const { data: oturum } = await supabase.auth.getSession();
      if (!oturum.session) return;
      // A missing table (migration not run yet) simply shows no stories.
      const { data } = await supabase.from("hikayeler").select("id, reklamveren, gorsel_yolu, baglanti, bitis")
        .gt("bitis", new Date().toISOString()).order("olusturma_tarihi", { ascending: false }).limit(20);
      if (!etkin) return;
      setYonetici(oturum.session.user.app_metadata?.role === "admin");
      setGorulen(gorulenleriOku());
      setListe((data ?? []) as Hikaye[]);
    })();
    return () => { etkin = false; };
  }, []);

  function goruldu(id: string) {
    setGorulen((eski) => {
      if (eski.includes(id)) return eski;
      const yeni = [...eski, id].slice(-100);
      try { localStorage.setItem(ANAHTAR, JSON.stringify(yeni)); } catch { /* private mode */ }
      return yeni;
    });
  }

  if (!liste.length && !yonetici) return null;

  return (
    <section aria-label="Hikâyeler" className="col-span-full min-w-0">
      <ul className="flex gap-3 overflow-x-auto pb-1">
        {yonetici && (
          <li className="shrink-0">
            <Link href="/yonetici/hikayeler" className="flex w-[4.5rem] flex-col items-center gap-1.5">
              <span className="flex h-[4.25rem] w-[4.25rem] items-center justify-center rounded-full border-2 border-dashed border-white/20 text-slate-300"><FiPlus aria-hidden="true" className="h-6 w-6" /></span>
              <span className="w-full truncate text-center text-xs text-slate-400">Ekle</span>
            </Link>
          </li>
        )}
        {liste.map((h, i) => (
          <li key={h.id} className="shrink-0">
            <button type="button" onClick={() => setAcik(i)} aria-label={`${h.reklamveren} reklamını aç`} className="flex w-[4.5rem] flex-col items-center gap-1.5">
              <span className={`rounded-full p-[2.5px] ${gorulen.includes(h.id) ? "bg-white/15" : "bg-gradient-to-tr from-amber-400 via-rose-500 to-fuchsia-600"}`}>
                <span className="block rounded-full bg-slate-950 p-[2px]">
                  {/* eslint-disable-next-line @next/next/no-img-element -- remote poster thumbnail */}
                  <img src={gorselAdresi(h.gorsel_yolu)} alt="" className="h-[3.75rem] w-[3.75rem] rounded-full object-cover" />
                </span>
              </span>
              <span className="w-full truncate text-center text-xs text-slate-300">{h.reklamveren}</span>
            </button>
          </li>
        ))}
      </ul>
      {acik !== null && <HikayeGoruntuleyici liste={liste} baslangic={acik} onGoruldu={goruldu} onKapat={() => setAcik(null)} />}
    </section>
  );
}
