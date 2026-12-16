"use client";

import Link from "next/link";
import { useState } from "react";
import { FiLoader, FiSearch, FiX } from "react-icons/fi";
import { KaiTuyu } from "@/components/KaiTuyu";
import { supabase } from "@/lib/supabase";
import type { Dosya } from "@/lib/kutuphane/depo";
import { anahtarKelimeler, aramaGruplari, AZAMI_SAYFA, pdfMetni } from "@/lib/kutuphane/inceleme";
import { gorselMi } from "./ortak";

type Anlatim = {
  anlatim_id: string; soru_id: string; soru_baslik: string; soru_ders: string; soru_konu: string;
  anlatim_icerik: string; yazar: string | null; rozet: string | null; faydali: number; eslesme: number;
};
type Cevapsiz = { soru_id: string; soru_baslik: string; soru_ders: string; soru_konu: string };
type Sonuc = { anlatimlar: Anlatim[]; cevapsizlar: Cevapsiz[] };

const dugme = "flex min-h-11 items-center justify-center gap-2 rounded-2xl px-4 text-sm font-semibold transition disabled:opacity-50";

// One entry per id; the first (best ranked) one wins.
function tekil<T>(liste: T[], kimlik: (x: T) => string) {
  const gorulen = new Map<string, T>();
  for (const x of liste) if (!gorulen.has(kimlik(x))) gorulen.set(kimlik(x), x);
  return [...gorulen.values()];
}

async function toplulukta(gruplar: string[]): Promise<Sonuc> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Toplulukta aramak için giriş yapmalısın.");
  const yanitlar = await Promise.all(gruplar.map(async (metin) => {
    const yanit = await fetch("/api/kai-koc", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ metin }),
    });
    const govde = (await yanit.json().catch(() => ({}))) as Sonuc & { hata?: string };
    if (!yanit.ok) throw new Error(govde.hata ?? "Arama yapılamadı. Tekrar dene.");
    return govde;
  }));
  // Take the best of every group in turn, so one group does not fill the whole list.
  const sirali = <T,>(listeler: T[][]) =>
    Array.from({ length: Math.max(0, ...listeler.map((l) => l.length)) }, (_, i) => listeler.flatMap((l) => (i < l.length ? [l[i]] : []))).flat();
  return {
    anlatimlar: tekil(sirali(yanitlar.map((y) => y.anlatimlar)), (a) => a.anlatim_id).slice(0, 6),
    cevapsizlar: tekil(sirali(yanitlar.map((y) => y.cevapsizlar)), (c) => c.soru_id).slice(0, 3),
  };
}

export default function Inceleme({ d }: { d: Dosya }) {
  const [kelimeler, setKelimeler] = useState<string[] | null>(null);
  const [sonuc, setSonuc] = useState<Sonuc | null>(null);
  const [mesgul, setMesgul] = useState(false);
  const [mesaj, setMesaj] = useState("");

  async function incele() {
    setMesgul(true);
    setMesaj("");
    try {
      const metin = d.uzanti === "pdf" ? await pdfMetni(d.icerik) : d.metin;
      if (!metin.trim()) {
        setMesaj(gorselMi(d) ? "Fotoğraflardaki yazı henüz okunamıyor. PDF, Word (.docx) ya da metin dosyası incelenebilir."
          : d.uzanti === "pdf" ? `Bu PDF'in ${AZAMI_SAYFA} sayfaya kadar olan kısmında okunabilir yazı yok. Taranmış ya da fotoğraftan yapılmış olabilir.`
          : "Bu dosyadan yazı okunamadı. PDF, Word (.docx) ya da metin dosyası incelenebilir.");
        return;
      }
      const bulunan = anahtarKelimeler(d.ad, metin);
      if (bulunan.length) setKelimeler(bulunan);
      else setMesaj("Bu dosyada aramaya yetecek kelime bulunamadı.");
    } catch {
      setMesaj("Dosya okunamadı. Şifreli ya da bozuk olabilir.");
    } finally {
      setMesgul(false);
    }
  }

  async function ara() {
    if (!kelimeler?.length) return;
    setMesgul(true);
    setMesaj("");
    setSonuc(null);
    try {
      setSonuc(await toplulukta(aramaGruplari(kelimeler)));
    } catch (e) {
      setMesaj(e instanceof TypeError ? "Bağlantı hatası. İnternetini kontrol edip tekrar dene." : (e as Error).message);
    } finally {
      setMesgul(false);
    }
  }

  const bos = !!sonuc && !sonuc.anlatimlar.length && !sonuc.cevapsizlar.length;

  return (
    <section className="flex flex-col gap-3" aria-live="polite">
      {!kelimeler && (
        <button type="button" className={`${dugme} bg-white/5 hover:bg-white/10`} disabled={mesgul} onClick={() => void incele()}>
          {mesgul ? <FiLoader aria-hidden="true" className="animate-spin" /> : <KaiTuyu className="h-5 w-5" />}
          {mesgul ? "Dosya okunuyor…" : "KAI ile incele"}
        </button>
      )}

      {kelimeler && (
        <div className="rounded-2xl bg-white/5 p-4">
          <p className="text-sm font-semibold">Dosyandan çıkan anahtar kelimeler</p>
          <p className="mt-1 text-xs leading-5 text-slate-400">Toplulukta arama için yalnızca bu kelimeler gönderilir, dosyan cihazında kalır. Göndermek istemediğini çıkar.</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {kelimeler.map((k) => (
              <li key={k}>
                <button type="button" aria-label={`${k} kelimesini çıkar`} disabled={mesgul}
                  onClick={() => { setKelimeler(kelimeler.filter((x) => x !== k)); setSonuc(null); }}
                  className="flex min-h-9 items-center gap-1.5 rounded-full bg-white/10 px-3 text-xs font-semibold">
                  {k}<FiX aria-hidden="true" className="h-3.5 w-3.5 text-slate-400" />
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className={`${dugme} mt-3 w-full bg-blue-600 text-on-accent hover:bg-blue-500`} disabled={mesgul || !kelimeler.length} onClick={() => void ara()}>
            {mesgul ? <FiLoader aria-hidden="true" className="animate-spin" /> : <FiSearch aria-hidden="true" />}
            {mesgul ? "Toplulukta aranıyor…" : "Toplulukta ara"}
          </button>
        </div>
      )}

      {mesaj && <p role="alert" className="rounded-2xl bg-white/5 p-3 text-sm text-slate-300">{mesaj}</p>}

      {bos && <p className="rounded-2xl bg-white/5 p-3 text-sm text-slate-300">Toplulukta bu dosyayla eşleşen bir soru ya da anlatım bulunamadı.</p>}

      {sonuc?.anlatimlar.map((a) => (
        <Link key={a.anlatim_id} href={`/sorular?soru=${a.soru_id}&anlatim=${a.anlatim_id}`} className="block rounded-2xl bg-white/5 p-4 hover:bg-white/10">
          <p className="text-xs text-slate-400">{a.soru_ders} · {a.soru_konu}</p>
          <p className="mt-1 text-sm font-semibold [overflow-wrap:anywhere]">{a.soru_baslik}</p>
          <p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-300 [overflow-wrap:anywhere]">{a.anlatim_icerik}</p>
          <p className="mt-2 text-xs text-slate-400">
            {a.yazar ? `@${a.yazar.replace(/^@/, "")}` : "Bir öğrenci"}{a.rozet ? ` · ${a.rozet}` : ""}{a.faydali > 0 ? ` · ${a.faydali} kişi faydalı buldu` : ""}
          </p>
        </Link>
      ))}

      {!!sonuc?.cevapsizlar.length && (
        <div className="rounded-2xl bg-white/5 p-4">
          <p className="text-sm font-semibold">Benzer sorular henüz cevapsız</p>
          {sonuc.cevapsizlar.map((c) => (
            <Link key={c.soru_id} href={`/sorular?soru=${c.soru_id}`} className="mt-2 block text-sm text-blue-300 [overflow-wrap:anywhere]">{c.soru_baslik}</Link>
          ))}
        </div>
      )}
    </section>
  );
}
