"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  FiAlertCircle, FiArrowLeft, FiCheckCircle, FiChevronLeft, FiDownload, FiEye, FiFolder, FiFolderPlus, FiLoader,
  FiMoreHorizontal, FiPlus, FiSearch, FiSliders, FiStar, FiTrash2, FiUpload, FiUploadCloud, FiX,
} from "react-icons/fi";
import { supabase } from "@/lib/supabase";
import { dosyalariGetir, dosyaSil, dosyaYaz, klasorleriGetir, klasorYaz, type Dosya } from "@/lib/kutuphane/depo";
import { dosyaHazirla, HAZIR_KATEGORILER, TURLER } from "@/lib/kutuphane/analiz";
import { disaAktar, iceAktar } from "@/lib/kutuphane/yedek";
import Panel from "@/components/kutuphane/Panel";
import DosyaDetayi from "@/components/kutuphane/DosyaDetayi";
import { birincilDugme, boyut, DosyaSimgesi, girdi, ikincilDugme, menuSatiri, tarih } from "@/components/kutuphane/ortak";

const SEKMELER = [["tumu", "Tümü"], ["klasorler", "Klasörler"], ["favoriler", "Favoriler"], ["son", "Son eklenenler"]] as const;
type Sekme = (typeof SEKMELER)[number][0];
type Bildirim = { tur: "basari" | "hata"; metin: string };
type Pencere = { tur: "sayfa" | "filtre" | "klasor" } | { tur: "dosya" | "sil"; d: Dosya };

function indir(blob: Blob, ad: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = ad;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

function hataMetni(e: unknown) {
  const h = e as Error;
  return h?.name === "QuotaExceededError" ? "Cihazda yer kalmadı." : h?.message || "İşlem tamamlanamadı.";
}

function Cip({ secili, onClick, children }: { secili: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={secili} onClick={onClick}
      className={`min-h-11 max-w-full rounded-full px-4 text-sm font-medium [overflow-wrap:anywhere] ${secili ? "bg-blue-600 text-on-accent" : "bg-white/5 hover:bg-white/10"}`}>
      {children}
    </button>
  );
}

function BosDurum({ simge: Simge, baslik, metin, children }: {
  simge: typeof FiSearch; baslik: string; metin: string; children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-4 py-12 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-cyan-300/10 text-cyan-300">
        <Simge aria-hidden="true" className="h-7 w-7" />
      </span>
      <p className="mt-4 text-lg font-semibold">{baslik}</p>
      <p className="mt-1 max-w-sm text-sm leading-6 text-slate-400">{metin}</p>
      {children && <div className="mt-5 flex w-full max-w-xs flex-col gap-2">{children}</div>}
    </div>
  );
}

export default function Kutuphane() {
  const [uid, setUid] = useState<string | null>(null);
  const [hazir, setHazir] = useState(false);
  const [acilamadi, setAcilamadi] = useState(false);
  const [dosyalar, setDosyalar] = useState<Dosya[]>([]);
  const [klasorler, setKlasorler] = useState<string[]>([]);
  const [arama, setArama] = useState("");
  const [kategori, setKategori] = useState("");
  const [klasor, setKlasor] = useState("");
  const [sekme, setSekme] = useState<Sekme>("tumu");
  const [acikKlasor, setAcikKlasor] = useState("");
  const [bildirim, setBildirim] = useState<Bildirim | null>(null);
  const [ilerleme, setIlerleme] = useState<{ sira: number; toplam: number; ad: string } | null>(null);
  const [mesgul, setMesgul] = useState("");
  const [depo, setDepo] = useState<{ kullanim: number; kota: number } | null>(null);
  const [secili, setSecili] = useState<{ d: Dosya; url: string } | null>(null);
  const [pencere, setPencere] = useState<Pencere | null>(null);
  const [suruklemede, setSuruklemede] = useState(false);
  const dosyaGirdisi = useRef<HTMLInputElement>(null);
  const zipGirdisi = useRef<HTMLInputElement>(null);
  // The newest copy of the open file, so two quick edits never overwrite each other.
  const sonSecili = useRef<Dosya | null>(null);

  async function yenile(id: string) {
    setDosyalar((await dosyalariGetir(id)).sort((a, b) => b.eklenme - a.eklenme));
    setKlasorler(await klasorleriGetir(id));
    const t = await navigator.storage?.estimate?.();
    if (t?.quota) setDepo({ kullanim: t.usage ?? 0, kota: t.quota });
    setHazir(true);
  }

  // Every action reports storage failures (quota, private mode) instead of failing silently.
  async function calistir(is: () => Promise<unknown>, basari?: string) {
    setBildirim(null);
    try {
      await is();
      if (uid) await yenile(uid);
      if (basari) setBildirim({ tur: "basari", metin: basari });
    } catch (e) {
      setBildirim({ tur: "hata", metin: hataMetni(e) });
    }
  }

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      const id = data.session?.user.id;
      if (!id) { window.location.replace("/giris"); return; }
      setUid(id);
      void yenile(id).catch(() => setAcilamadi(true));
    });
  }, []);

  useEffect(() => {
    if (bildirim?.tur !== "basari") return;
    const t = setTimeout(() => setBildirim(null), 4000);
    return () => clearTimeout(t);
  }, [bildirim]);

  const yukle = async (secilen: File[]) => {
    if (!uid || !hazir || ilerleme || !secilen.length) return;
    setBildirim(null);
    let eklenen = 0;
    const sorunlar: string[] = [];
    try {
      await navigator.storage?.persist?.();
      const ozetler = new Set(dosyalar.map((d) => d.ozet));
      for (const [i, f] of secilen.entries()) {
        setIlerleme({ sira: i + 1, toplam: secilen.length, ad: f.name });
        try {
          const d = await dosyaHazirla(f.name, f);
          if (ozetler.has(d.ozet)) { sorunlar.push(`${f.name}: zaten kütüphanede.`); continue; }
          await dosyaYaz(uid, d);
          ozetler.add(d.ozet);
          eklenen++;
          if (d.klasor) await klasorYaz(uid, d.klasor);
        } catch (e) {
          sorunlar.push(`${f.name}: ${hataMetni(e)}`);
        }
      }
      await yenile(uid);
      const ozet = eklenen ? `${eklenen} dosya eklendi.` : "";
      setBildirim(sorunlar.length
        ? { tur: "hata", metin: [ozet, ...sorunlar].filter(Boolean).join("\n") }
        : { tur: "basari", metin: ozet });
    } catch (e) {
      setBildirim({ tur: "hata", metin: hataMetni(e) });
    } finally {
      setIlerleme(null);
    }
  };

  const ac = (d: Dosya) => {
    sonSecili.current = d;
    setPencere(null);
    setSecili({ d, url: URL.createObjectURL(d.icerik) });
  };
  const kapat = () => {
    if (secili) URL.revokeObjectURL(secili.url);
    sonSecili.current = null;
    setSecili(null);
  };

  const degistir = (d: Dosya, fark: Partial<Dosya>, basari = "Değişiklik kaydedildi.") => calistir(async () => {
    const acik = sonSecili.current?.id === d.id;
    const taban = acik ? sonSecili.current! : d;
    const yeni = { ...taban, ...fark };
    if (acik) sonSecili.current = yeni;
    try { await dosyaYaz(uid!, yeni); }
    catch (e) { if (sonSecili.current === yeni) sonSecili.current = taban; throw e; }
    setSecili((s) => (s && s.d.id === yeni.id ? { ...s, d: sonSecili.current ?? yeni } : s));
  }, basari);

  const favoriDegistir = (d: Dosya) => degistir(d, { favori: !d.favori }, d.favori ? "Favorilerden çıkarıldı." : "Favorilere eklendi.");

  const sil = (d: Dosya) => {
    setPencere(null);
    if (secili?.d.id === d.id) kapat();
    void calistir(() => dosyaSil(uid!, d.id), "Dosya silindi.");
  };

  const disaAktarZip = async () => {
    setPencere(null);
    setMesgul("Yedek hazırlanıyor…");
    await calistir(async () => indir(await disaAktar(uid!), "kutuphanem.zip"), "Yedek indirildi.");
    setMesgul("");
  };

  const iceAktarZip = async (f: File) => {
    setMesgul("Yedek içe aktarılıyor…");
    setBildirim(null);
    try {
      const r = await iceAktar(uid!, f);
      await yenile(uid!);
      setBildirim({ tur: "basari", metin: `${r.eklenen} dosya eklendi, ${r.atlanan} atlandı.` });
    } catch (e) {
      setBildirim({ tur: "hata", metin: hataMetni(e) });
    }
    setMesgul("");
  };

  const sekmeSec = (s: Sekme) => { setSekme(s); setAcikKlasor(""); };
  const klasorAc = (k: string) => { setSekme("klasorler"); setAcikKlasor(k); };
  const temizle = () => { setArama(""); setKategori(""); setKlasor(""); };

  const q = arama.trim().toLocaleLowerCase("tr");
  const filtreSayisi = (kategori ? 1 : 0) + (klasor ? 1 : 0);
  const suzuluyor = !!q || filtreSayisi > 0;
  const kategoriler = [...new Set([...HAZIR_KATEGORILER, ...dosyalar.map((d) => d.kategori)])];
  const eslesen = dosyalar.filter((d) =>
    (sekme !== "favoriler" || d.favori) && (!acikKlasor || d.klasor === acikKlasor) &&
    (!kategori || d.kategori === kategori) && (!klasor || d.klasor === klasor) &&
    (!q || [d.ad, d.metin, ...d.etiketler, ...d.anahtar].join(" ").toLocaleLowerCase("tr").includes(q)));
  const gorunen = sekme === "tumu" ? [...eslesen].sort((a, b) => a.ad.localeCompare(b.ad, "tr", { numeric: true })) : eslesen;

  const klasorListesi = klasorler
    .map((ad) => ({ ad, adet: dosyalar.filter((d) => d.klasor === ad).length }))
    .sort((a, b) => b.adet - a.adet || a.ad.localeCompare(b.ad, "tr"));
  const klasorIzgarasi = sekme === "klasorler" && !acikKlasor && !suzuluyor;

  const gruplar: [string, Dosya[]][] = [];
  if (sekme === "son") {
    for (const d of gorunen) {
      const gunBasi = new Date().setHours(0, 0, 0, 0);
      const ad = d.eklenme >= gunBasi ? "Bugün" : d.eklenme >= gunBasi - 6 * 86_400_000 ? "Son 7 gün" : "Daha önce";
      const grup = gruplar.find(([g]) => g === ad);
      if (grup) grup[1].push(d); else gruplar.push([ad, [d]]);
    }
  } else if (gorunen.length) gruplar.push(["", gorunen]);

  const klasorKarti = (k: { ad: string; adet: number }) => (
    <li key={k.ad}>
      <button type="button" onClick={() => klasorAc(k.ad)} className="flex h-full min-h-24 w-full flex-col items-start justify-between gap-2 rounded-2xl bg-cyan-300/10 p-3.5 text-left transition hover:bg-cyan-300/20">
        <FiFolder aria-hidden="true" className="h-6 w-6 text-cyan-300" />
        <span className="w-full">
          <span className="line-clamp-2 text-sm font-semibold leading-snug [overflow-wrap:anywhere]">{k.ad}</span>
          <span className="text-xs text-slate-400">{k.adet} dosya</span>
        </span>
      </button>
    </li>
  );

  const bildirimKutusu = bildirim && (
    <div role={bildirim.tur === "hata" ? "alert" : "status"}
      className="pointer-events-auto flex max-h-48 w-full max-w-md items-start gap-3 overflow-y-auto rounded-2xl border border-white/10 bg-slate-900 py-1 pl-4 pr-1 shadow-xl">
      {bildirim.tur === "hata"
        ? <FiAlertCircle aria-hidden="true" className="mt-3.5 h-5 w-5 shrink-0 text-orange-400" />
        : <FiCheckCircle aria-hidden="true" className="mt-3.5 h-5 w-5 shrink-0 text-emerald-400" />}
      <p className="min-w-0 flex-1 whitespace-pre-line py-3 text-sm font-medium [overflow-wrap:anywhere]">{bildirim.metin}</p>
      <button type="button" aria-label="Bildirimi kapat" onClick={() => setBildirim(null)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-white/5">
        <FiX aria-hidden="true" />
      </button>
    </div>
  );

  const toplamBoyut = dosyalar.reduce((t, d) => t + d.boyut, 0);
  const mesgulMu = !!ilerleme || !!mesgul;

  return (
    <main data-app-theme="light" className="min-h-dvh w-full min-w-0 bg-slate-950 px-4 pb-32 pt-3 text-slate-100 sm:px-6 sm:pt-6"
      onDragOver={(e) => { if (!e.dataTransfer.types.includes("Files")) return; e.preventDefault(); setSuruklemede(true); }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setSuruklemede(false); }}
      onDrop={(e) => { e.preventDefault(); setSuruklemede(false); void yukle([...e.dataTransfer.files]); }}>
      <div className="mx-auto flex max-w-3xl flex-col">
        <Link href="/profil" className="-ml-1 inline-flex min-h-11 items-center gap-1.5 self-start px-1 text-sm font-medium text-slate-400 hover:text-slate-100">
          <FiArrowLeft aria-hidden="true" /> Profil
        </Link>

        <header className="mt-1 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Kütüphanem</h1>
            <p className="mt-1 text-sm text-slate-400">Ders notların ve dosyaların, yalnızca bu cihazda.</p>
          </div>
          <div className="flex gap-2">
            <button type="button" className={`${birincilDugme} flex-1`} disabled={!hazir || mesgulMu} onClick={() => dosyaGirdisi.current?.click()}>
              <FiPlus aria-hidden="true" className="h-5 w-5" /> Dosya ekle
            </button>
            <button type="button" aria-label="Diğer işlemler" aria-haspopup="dialog" disabled={!hazir || mesgulMu} onClick={() => setPencere({ tur: "sayfa" })} className={`${ikincilDugme} w-12 !px-0`}>
              <FiMoreHorizontal aria-hidden="true" className="h-5 w-5" />
            </button>
          </div>
        </header>
        <input ref={dosyaGirdisi} type="file" multiple hidden accept={Object.keys(TURLER).map((u) => "." + u).join(",")}
          onChange={(e) => { void yukle([...(e.target.files ?? [])]); e.target.value = ""; }} />
        <input ref={zipGirdisi} type="file" accept=".zip" hidden
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f && uid) void iceAktarZip(f); }} />

        {(ilerleme || mesgul) && (
          <div role="status" className="mt-4 rounded-2xl bg-cyan-300/10 p-4">
            <div className="flex items-center gap-3 text-sm font-semibold">
              <FiLoader aria-hidden="true" className="h-5 w-5 shrink-0 animate-spin text-cyan-300" />
              <span className="min-w-0 flex-1 truncate">{ilerleme ? `Ekleniyor: ${ilerleme.ad}` : mesgul}</span>
              {ilerleme && <span className="shrink-0 text-slate-400">{ilerleme.sira}/{ilerleme.toplam}</span>}
            </div>
            {ilerleme && (
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-blue-600 transition-[width]" style={{ width: `${((ilerleme.sira - 0.5) / ilerleme.toplam) * 100}%` }} />
              </div>
            )}
          </div>
        )}

        {acilamadi ? (
          <BosDurum simge={FiAlertCircle} baslik="Cihaz deposu açılamadı" metin="Gizli sekmedeysen normal sekmede dene.">
            <button type="button" className={birincilDugme} onClick={() => window.location.reload()}>Yeniden dene</button>
          </BosDurum>
        ) : !hazir ? (
          <div role="status" aria-label="Kütüphane yükleniyor" className="mt-6 flex animate-pulse flex-col gap-3">
            {[0, 1, 2, 3].map((i) => <div key={i} className="h-16 rounded-2xl bg-white/5" />)}
          </div>
        ) : !dosyalar.length && !klasorler.length ? (
          <BosDurum simge={FiUploadCloud} baslik="Kütüphanen henüz boş"
            metin="Ders notlarını, çözdüğün testleri ve ekran görüntülerini burada topla. PDF, görsel, Word ve TXT, dosya başına en fazla 50 MB.">
            <button type="button" className={birincilDugme} disabled={mesgulMu} onClick={() => dosyaGirdisi.current?.click()}><FiPlus aria-hidden="true" /> İlk dosyanı ekle</button>
            <button type="button" className={ikincilDugme} disabled={mesgulMu} onClick={() => zipGirdisi.current?.click()}><FiUpload aria-hidden="true" /> ZIP yedeğinden yükle</button>
          </BosDurum>
        ) : (
          <>
            <div className="mt-5 flex gap-2">
              <label className="relative min-w-0 flex-1">
                <span className="sr-only">Dosyalarda ara</span>
                <FiSearch aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                <input type="search" value={arama} onChange={(e) => setArama(e.target.value)} placeholder="Ad, etiket, içerik ara"
                  className="min-h-12 w-full rounded-2xl border border-transparent bg-white/5 pl-12 pr-3 text-base text-slate-100 placeholder:text-slate-500" />
              </label>
              <button type="button" aria-haspopup="dialog" aria-label={filtreSayisi ? `Filtreler, ${filtreSayisi} etkin` : "Filtreler"} onClick={() => setPencere({ tur: "filtre" })}
                className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${filtreSayisi ? "bg-cyan-300/10 text-cyan-300" : "bg-white/5 hover:bg-white/10"}`}>
                <FiSliders aria-hidden="true" className="h-5 w-5" />
                {filtreSayisi > 0 && <span aria-hidden="true" className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-[11px] font-bold text-on-accent">{filtreSayisi}</span>}
              </button>
            </div>

            {filtreSayisi > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {([[kategori, "Kategori", setKategori], [klasor, "Klasör", setKlasor]] as const).map(([deger, ad, ayarla]) => deger && (
                  <button key={ad} type="button" onClick={() => ayarla("")} aria-label={`${ad} filtresini kaldır: ${deger}`}
                    className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-full bg-cyan-300/10 px-4 text-sm font-medium text-cyan-300">
                    <span className="truncate">{ad}: {deger}</span><FiX aria-hidden="true" className="shrink-0" />
                  </button>
                ))}
              </div>
            )}

            <nav aria-label="Kütüphane görünümü" className="mt-3 flex justify-between border-b border-white/10 sm:justify-start sm:gap-6">
              {SEKMELER.map(([deger, etiket]) => (
                <button key={deger} type="button" aria-pressed={sekme === deger} onClick={() => sekmeSec(deger)}
                  className={`-mb-px min-h-12 whitespace-nowrap border-b-2 px-1 text-[13px] font-semibold sm:text-sm ${sekme === deger ? "border-cyan-300 text-slate-100" : "border-transparent text-slate-400 hover:text-slate-100"}`}>
                  {etiket}
                </button>
              ))}
            </nav>

            {acikKlasor && (
              <div className="mt-3 flex min-w-0 items-center gap-1">
                <button type="button" onClick={() => setAcikKlasor("")} className="-ml-2 inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl px-2 text-sm font-medium text-cyan-300 hover:bg-white/5">
                  <FiChevronLeft aria-hidden="true" /> Klasörler
                </button>
                <h2 className="min-w-0 truncate text-sm font-semibold">/ {acikKlasor}</h2>
              </div>
            )}

            {sekme === "tumu" && !suzuluyor && klasorListesi.length > 0 && (
              <section aria-labelledby="klasor-baslik" className="mt-4">
                <div className="flex items-center justify-between">
                  <h2 id="klasor-baslik" className="text-sm font-semibold text-slate-400">Klasörler</h2>
                  {klasorListesi.length > 4 && <button type="button" onClick={() => sekmeSec("klasorler")} className="min-h-11 px-1 text-sm font-semibold text-cyan-300">Tümünü gör ({klasorListesi.length})</button>}
                </div>
                <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">{klasorListesi.slice(0, 4).map(klasorKarti)}</ul>
              </section>
            )}

            {klasorIzgarasi ? (
              <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {klasorListesi.map(klasorKarti)}
                <li>
                  <button type="button" onClick={() => setPencere({ tur: "klasor" })} className="flex h-full min-h-24 w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/20 text-sm font-semibold text-slate-400 hover:text-slate-100">
                    <FiFolderPlus aria-hidden="true" className="h-6 w-6" /> Yeni klasör
                  </button>
                </li>
              </ul>
            ) : (
              <>
                {gruplar.map(([grup, liste]) => (
                  <section key={grup || "liste"} aria-label={grup || "Dosyalar"} className="mt-4">
                    {grup ? <h2 className="mb-2 text-sm font-semibold text-slate-400">{grup}</h2>
                      : sekme === "tumu" && !suzuluyor && <h2 className="mb-2 text-sm font-semibold text-slate-400">Dosyalar</h2>}
                    <ul className="divide-y divide-white/5 overflow-hidden rounded-2xl bg-slate-900 shadow-sm">
                      {liste.map((d) => (
                        <li key={d.id} className="flex items-center">
                          <button type="button" onClick={() => ac(d)} className="flex min-w-0 flex-1 items-center gap-3 p-3 text-left hover:bg-white/5">
                            <DosyaSimgesi dosya={d} />
                            <span className="min-w-0 flex-1">
                              <span className="line-clamp-2 text-sm font-semibold leading-snug [overflow-wrap:anywhere]">{d.ad}</span>
                              <span className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-400">
                                {d.favori && <FiStar role="img" aria-label="Favori" className="shrink-0 fill-current text-amber-500" />}
                                <span className="truncate">{boyut(d.boyut)} · {tarih(d.eklenme)}<span className="hidden sm:inline"> · {d.kategori}</span></span>
                              </span>
                            </span>
                          </button>
                          <button type="button" aria-label={`${d.ad} için işlemler`} aria-haspopup="dialog" onClick={() => setPencere({ tur: "dosya", d })}
                            className="mr-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-white/5 hover:text-slate-100">
                            <FiMoreHorizontal aria-hidden="true" className="h-5 w-5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
                {!gorunen.length && (suzuluyor ? (
                  <BosDurum simge={FiSearch} baslik="Sonuç bulunamadı" metin="Başka bir kelime dene ya da filtreleri kaldır.">
                    <button type="button" className={ikincilDugme} onClick={temizle}>Aramayı ve filtreleri temizle</button>
                  </BosDurum>
                ) : sekme === "favoriler" ? (
                  <BosDurum simge={FiStar} baslik="Henüz favorin yok" metin="Sık açtığın dosyanın yanındaki üç noktaya dokunup favorilere ekle." />
                ) : acikKlasor ? (
                  <BosDurum simge={FiFolder} baslik="Bu klasör boş" metin="Bir dosyayı açıp Klasör alanından buraya taşıyabilirsin." />
                ) : (
                  <BosDurum simge={FiUploadCloud} baslik="Henüz dosya yok" metin="PDF, görsel, Word ya da TXT ekleyebilirsin." />
                ))}
              </>
            )}
          </>
        )}

        {hazir && dosyalar.length > 0 && (
          <footer className="mt-8 text-xs leading-5 text-slate-500">
            <div className="flex flex-wrap justify-between gap-x-4">
              <span>{dosyalar.length} dosya · {boyut(toplamBoyut)}</span>
              {depo && <span>Tarayıcı deposu: {boyut(depo.kullanim)} / {boyut(depo.kota)}</span>}
            </div>
            {depo && (
              <div aria-hidden="true" className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/5">
                <div className="h-full rounded-full bg-white/30" style={{ width: `${Math.min(100, (depo.kullanim / depo.kota) * 100)}%` }} />
              </div>
            )}
            <p className="mt-2">Dosyalar sunucuya gönderilmez. Tarayıcı verilerini silersen kaybolur; ara ara ZIP yedeği al.</p>
          </footer>
        )}
      </div>

      {suruklemede && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-3 z-40 flex items-center justify-center rounded-3xl border-2 border-dashed border-cyan-300 bg-slate-950/90 text-lg font-semibold text-cyan-300">
          Eklemek için bırak
        </div>
      )}

      {/* While a dialog is open the notice is rendered inside it, otherwise it would sit behind the backdrop. */}
      {!secili && <div className="pointer-events-none fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-[55] flex justify-center lg:bottom-6">{bildirimKutusu}</div>}

      {secili && (
        <DosyaDetayi key={secili.d.id} d={secili.d} url={secili.url} kategoriler={kategoriler} klasorler={klasorler} onKapat={kapat}
          onDegistir={(fark) => void degistir(secili.d, fark)} onIndir={() => indir(secili.d.icerik, secili.d.ad)}
          onSil={() => setPencere({ tur: "sil", d: secili.d })}>
          {/* Zero height: a notice that appears or leaves must not move the buttons under the user's finger. */}
          <div className="sticky bottom-0 -mt-4 h-0">
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center">{bildirimKutusu}</div>
          </div>
        </DosyaDetayi>
      )}

      {pencere?.tur === "sayfa" && (
        <Panel baslik="Kütüphane işlemleri" onKapat={() => setPencere(null)}>
          <button type="button" className={menuSatiri} onClick={() => setPencere({ tur: "klasor" })}><FiFolderPlus aria-hidden="true" /> Yeni klasör</button>
          <button type="button" className={menuSatiri} onClick={() => { setPencere(null); zipGirdisi.current?.click(); }}><FiUpload aria-hidden="true" /> ZIP içe aktar</button>
          <button type="button" className={menuSatiri} disabled={!dosyalar.length} onClick={() => void disaAktarZip()}><FiDownload aria-hidden="true" /> ZIP olarak dışa aktar</button>
        </Panel>
      )}

      {pencere?.tur === "dosya" && (
        <Panel baslik={pencere.d.ad} onKapat={() => setPencere(null)}>
          <button type="button" className={menuSatiri} onClick={() => ac(pencere.d)}><FiEye aria-hidden="true" /> Önizle ve düzenle</button>
          <button type="button" className={menuSatiri} onClick={() => { setPencere(null); void favoriDegistir(pencere.d); }}>
            <FiStar aria-hidden="true" /> {pencere.d.favori ? "Favorilerden çıkar" : "Favorilere ekle"}
          </button>
          <button type="button" className={menuSatiri} onClick={() => { setPencere(null); indir(pencere.d.icerik, pencere.d.ad); }}><FiDownload aria-hidden="true" /> İndir</button>
          <button type="button" className={`${menuSatiri} text-red-400`} onClick={() => setPencere({ tur: "sil", d: pencere.d })}><FiTrash2 aria-hidden="true" /> Sil</button>
        </Panel>
      )}

      {pencere?.tur === "sil" && (
        <Panel baslik="Dosya silinsin mi?" onKapat={() => setPencere(null)}>
          <p className="text-sm leading-6 text-slate-400 [overflow-wrap:anywhere]"><strong className="text-slate-100">{pencere.d.ad}</strong> bu cihazdan kalıcı olarak silinecek.</p>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <button type="button" autoFocus className={ikincilDugme} onClick={() => setPencere(null)}>Vazgeç</button>
            <button type="button" className="min-h-12 rounded-2xl bg-[#c62828] px-5 text-sm font-semibold text-on-accent hover:bg-[#a91f1f]" onClick={() => sil(pencere.d)}>Sil</button>
          </div>
        </Panel>
      )}

      {pencere?.tur === "klasor" && (
        <Panel baslik="Yeni klasör" onKapat={() => setPencere(null)}>
          <form onSubmit={(e) => {
            e.preventDefault();
            const ad = String(new FormData(e.currentTarget).get("ad")).trim();
            if (!ad) return;
            setPencere(null);
            sekmeSec("klasorler");
            temizle();
            void calistir(() => klasorYaz(uid!, ad), "Klasör oluşturuldu.");
          }}>
            <input name="ad" required autoFocus aria-label="Klasör adı" placeholder="Örn. TYT Matematik" className={girdi} />
            <button type="submit" className={`${birincilDugme} mt-3 w-full`}>Oluştur</button>
          </form>
        </Panel>
      )}

      {pencere?.tur === "filtre" && (
        <Panel baslik="Filtreler" onKapat={() => setPencere(null)}>
          <h3 className="mb-2 text-xs font-semibold text-slate-400">Kategori</h3>
          <div className="flex flex-wrap gap-2">
            <Cip secili={!kategori} onClick={() => setKategori("")}>Tümü</Cip>
            {kategoriler.map((k) => <Cip key={k} secili={kategori === k} onClick={() => setKategori(k)}>{k}</Cip>)}
          </div>
          {klasorler.length > 0 && (
            <>
              <h3 className="mb-2 mt-5 text-xs font-semibold text-slate-400">Klasör</h3>
              <div className="flex flex-wrap gap-2">
                <Cip secili={!klasor} onClick={() => setKlasor("")}>Tümü</Cip>
                {klasorler.map((k) => <Cip key={k} secili={klasor === k} onClick={() => setKlasor(k)}>{k}</Cip>)}
              </div>
            </>
          )}
          <div className="sticky bottom-0 mt-5 flex gap-2 bg-slate-900 py-2">
            <button type="button" className={ikincilDugme} disabled={!filtreSayisi} onClick={() => { setKategori(""); setKlasor(""); }}>Temizle</button>
            <button type="button" className={`${birincilDugme} flex-1`} onClick={() => setPencere(null)}>{eslesen.length} dosyayı göster</button>
          </div>
        </Panel>
      )}
    </main>
  );
}
