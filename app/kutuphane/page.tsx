"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { dosyalariGetir, dosyaSil, dosyaYaz, klasorleriGetir, klasorYaz, type Dosya } from "@/lib/kutuphane/depo";
import { dosyaHazirla, HAZIR_KATEGORILER, TURLER } from "@/lib/kutuphane/analiz";
import { disaAktar, iceAktar } from "@/lib/kutuphane/yedek";

const alan = "min-h-11 w-full rounded-xl border border-white/10 bg-slate-950 px-3 text-base text-slate-100";
const dugme = "min-h-11 rounded-xl border border-white/10 px-4 text-sm font-semibold hover:border-blue-400 disabled:opacity-50";
const mb = (b: number) => `${(b / 1048576).toFixed(1)} MB`;

function indir(blob: Blob, ad: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = ad;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

export default function Kutuphane() {
  const [uid, setUid] = useState<string | null>(null);
  const [dosyalar, setDosyalar] = useState<Dosya[]>([]);
  const [klasorler, setKlasorler] = useState<string[]>([]);
  const [arama, setArama] = useState("");
  const [kategori, setKategori] = useState("");
  const [klasor, setKlasor] = useState("");
  const [gorunum, setGorunum] = useState<"son" | "favori">("son");
  const [mesaj, setMesaj] = useState("");
  const [ilerleme, setIlerleme] = useState("");
  const [kota, setKota] = useState("");
  const [secili, setSecili] = useState<{ d: Dosya; url: string } | null>(null);

  async function yenile(id: string) {
    setDosyalar((await dosyalariGetir(id)).sort((a, b) => b.eklenme - a.eklenme));
    setKlasorler(await klasorleriGetir(id));
    const t = await navigator.storage?.estimate?.();
    if (t?.quota) setKota(`Tarayıcı deposu: ${mb(t.usage ?? 0)} / ${mb(t.quota)}`);
  }

  // Every action reports storage failures (quota, private mode) instead of failing silently.
  async function calistir(is: () => Promise<unknown>) {
    setMesaj("");
    try { await is(); if (uid) await yenile(uid); }
    catch (e) {
      const h = e as Error;
      setMesaj(h?.name === "QuotaExceededError" ? "Cihazda yer kalmadı." : h?.message || "İşlem tamamlanamadı.");
    }
    setIlerleme("");
  }

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      const id = data.session?.user.id;
      if (!id) { window.location.replace("/giris"); return; }
      setUid(id);
      void yenile(id).catch(() => setMesaj("Cihaz deposu açılamadı. Gizli sekmedeysen normal sekmede dene."));
    });
  }, []);

  const yukle = (secilen: File[]) => calistir(async () => {
    if (!uid) return;
    await navigator.storage?.persist?.();
    const ozetler = new Set(dosyalar.map((d) => d.ozet));
    const sorunlar: string[] = [];
    for (const [i, f] of secilen.entries()) {
      setIlerleme(`${i + 1}/${secilen.length}: ${f.name}`);
      try {
        const d = await dosyaHazirla(f.name, f);
        if (ozetler.has(d.ozet)) { sorunlar.push(`${f.name}: zaten kütüphanede.`); continue; }
        await dosyaYaz(uid, d);
        ozetler.add(d.ozet);
        if (d.klasor) await klasorYaz(uid, d.klasor);
      } catch (e) {
        const h = e as Error;
        sorunlar.push(`${f.name}: ${h.name === "QuotaExceededError" ? "cihazda yer kalmadı." : h.message}`);
      }
    }
    if (sorunlar.length) setMesaj(sorunlar.join(" "));
  });

  const degistir = (d: Dosya, fark: Partial<Dosya>) => calistir(async () => {
    const yeni = { ...d, ...fark };
    await dosyaYaz(uid!, yeni);
    setSecili((s) => (s ? { ...s, d: yeni } : s));
  });
  const kapat = () => { if (secili) URL.revokeObjectURL(secili.url); setSecili(null); };

  const q = arama.trim().toLocaleLowerCase("tr");
  const kategoriler = [...new Set([...HAZIR_KATEGORILER, ...dosyalar.map((d) => d.kategori)])];
  const gorunen = dosyalar.filter((d) =>
    (gorunum === "son" || d.favori) && (!kategori || d.kategori === kategori) && (!klasor || d.klasor === klasor) &&
    (!q || [d.ad, d.metin, ...d.etiketler, ...d.anahtar].join(" ").toLocaleLowerCase("tr").includes(q)));

  return (
    <main data-app-theme="light" className="min-h-dvh bg-slate-950 px-4 py-6 pb-32 text-slate-100">
      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        <Link href="/profil" className="text-sm text-slate-400">← Profil</Link>
        <h1 className="text-2xl font-bold">Kütüphanem</h1>
        <p className="text-xs leading-5 text-slate-400">Dosyaların yalnızca bu cihazdaki tarayıcıda durur, sunucuya gönderilmez. Tarayıcı verilerini silersen kaybolur; ara ara yedek al.</p>

        <label className="flex min-h-24 cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-white/20 bg-slate-900 text-sm font-semibold"
          onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void yukle([...e.dataTransfer.files]); }}>
          {ilerleme || "Dosya seç ya da sürükle"}
          <span className="mt-1 text-xs font-normal text-slate-400">PDF, görsel, TXT, Word · en fazla 50 MB</span>
          <input type="file" multiple disabled={!uid || !!ilerleme} className="sr-only" accept={Object.keys(TURLER).map((u) => "." + u).join(",")}
            onChange={(e) => { void yukle([...(e.target.files ?? [])]); e.target.value = ""; }} />
        </label>
        {mesaj && <p role="alert" className="text-sm text-orange-400">{mesaj}</p>}

        <input className={alan} placeholder="Ad, etiket ya da içerikte ara" value={arama} onChange={(e) => setArama(e.target.value)} />
        <div className="grid grid-cols-2 gap-2">
          <select aria-label="Kategori" className={alan} value={kategori} onChange={(e) => setKategori(e.target.value)}>
            <option value="">Tüm kategoriler</option>
            {kategoriler.map((k) => <option key={k}>{k}</option>)}
          </select>
          <select aria-label="Klasör" className={alan} value={klasor} onChange={(e) => setKlasor(e.target.value)}>
            <option value="">Tüm klasörler</option>
            {klasorler.map((k) => <option key={k}>{k}</option>)}
          </select>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={dugme} aria-pressed={gorunum === "son"} onClick={() => setGorunum("son")}>Son eklenenler</button>
          <button type="button" className={dugme} aria-pressed={gorunum === "favori"} onClick={() => setGorunum("favori")}>★ Favoriler</button>
          <button type="button" className={dugme} disabled={!uid} onClick={() => { const ad = window.prompt("Klasör adı")?.trim(); if (ad) void calistir(() => klasorYaz(uid!, ad)); }}>Yeni klasör</button>
        </div>

        <ul className="flex flex-col gap-2">
          {gorunen.map((d) => (
            <li key={d.id}>
              <button type="button" className="w-full rounded-xl border border-white/10 bg-slate-900 p-4 text-left" onClick={() => setSecili({ d, url: URL.createObjectURL(d.icerik) })}>
                <span className="block truncate font-semibold">{d.favori ? "★ " : ""}{d.ad}</span>
                <span className="text-xs text-slate-400">{d.kategori} · {d.klasor || "Klasörsüz"} · {mb(d.boyut)}</span>
              </button>
            </li>
          ))}
          {!gorunen.length && <li className="py-6 text-center text-sm text-slate-400">Burada henüz dosya yok.</li>}
        </ul>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={dugme} disabled={!uid || !dosyalar.length} onClick={() => void calistir(async () => indir(await disaAktar(uid!), "kutuphanem.zip"))}>ZIP olarak dışa aktar</button>
          <label className={`${dugme} flex cursor-pointer items-center`}>ZIP içe aktar
            <input type="file" accept=".zip" className="sr-only" onChange={(e) => {
              const f = e.target.files?.[0]; e.target.value = "";
              if (f && uid) void calistir(async () => { const r = await iceAktar(uid, f); setMesaj(`${r.eklenen} dosya eklendi, ${r.atlanan} atlandı.`); });
            }} />
          </label>
        </div>
        <p className="text-xs text-slate-500">{mb(dosyalar.reduce((t, d) => t + d.boyut, 0))} dosya. {kota}</p>
      </div>

      {secili && (
        <div role="dialog" aria-modal="true" aria-label={secili.d.ad} className="fixed inset-0 z-50 overflow-y-auto bg-slate-950 px-4 pb-10 pt-[calc(env(safe-area-inset-top)+1rem)]">
          <div className="mx-auto flex max-w-3xl flex-col gap-3">
            <button type="button" className={dugme + " self-end"} onClick={kapat}>Kapat</button>
            <h2 className="break-words text-lg font-semibold">{secili.d.ad}</h2>
            {/^(png|jpe?g|webp)$/.test(secili.d.uzanti) && <img src={secili.url} alt={secili.d.ad} className="max-h-[50vh] object-contain" />}
            {secili.d.uzanti === "pdf" && <iframe src={secili.url} title={secili.d.ad} className="h-[50vh] w-full rounded-xl bg-[#fff]" />}
            {secili.d.metin && <pre className="max-h-[50vh] overflow-auto whitespace-pre-wrap rounded-xl border border-white/10 p-3 text-sm">{secili.d.metin.slice(0, 20_000)}</pre>}
            <label className="text-xs text-slate-400">Kategori (yenisini yazabilirsin)
              <input key={secili.d.kategori} className={alan} list="kategoriler" defaultValue={secili.d.kategori} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== secili.d.kategori) void degistir(secili.d, { kategori: v }); }} />
              <datalist id="kategoriler">{kategoriler.map((k) => <option key={k} value={k} />)}</datalist>
            </label>
            <label className="text-xs text-slate-400">Klasör
              <select className={alan} value={secili.d.klasor} onChange={(e) => void degistir(secili.d, { klasor: e.target.value })}>
                <option value="">Klasörsüz</option>
                {klasorler.map((k) => <option key={k}>{k}</option>)}
              </select>
            </label>
            <label className="text-xs text-slate-400">Etiketler (virgülle ayır)
              <input className={alan} defaultValue={secili.d.etiketler.join(", ")} onBlur={(e) => void degistir(secili.d, { etiketler: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })} />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={dugme} onClick={() => void degistir(secili.d, { favori: !secili.d.favori })}>{secili.d.favori ? "Favoriden çıkar" : "Favorilere ekle"}</button>
              <button type="button" className={dugme} onClick={() => indir(secili.d.icerik, secili.d.ad)}>İndir</button>
              <button type="button" className={dugme} disabled>KAI ile incele (Yakında)</button>
              <button type="button" className={dugme + " text-orange-400"} onClick={() => { if (window.confirm("Dosya bu cihazdan silinsin mi?")) { const id = secili.d.id; kapat(); void calistir(() => dosyaSil(uid!, id)); } }}>Sil</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
