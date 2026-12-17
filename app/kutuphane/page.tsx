"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  FiAlertCircle, FiArchive, FiArrowLeft, FiCheckCircle, FiCheckSquare, FiChevronLeft, FiClock, FiDownload, FiEye, FiFolder, FiFolderPlus, FiEdit2, FiFileText, FiGrid,
  FiLoader, FiLock, FiMoreHorizontal, FiPlus, FiSearch, FiSliders, FiStar, FiTrash2, FiUpload, FiUploadCloud, FiX,
} from "react-icons/fi";
import { supabase } from "@/lib/supabase";
import { dosyalariGetir, dosyaSil, dosyaYaz, klasorDegistir, klasorleriGetir, klasorYaz, topluIslem, type Dosya } from "@/lib/kutuphane/depo";
import { hatirlatmayiErtele, yedekAlindi, yedekUyarisi } from "@/lib/kutuphane/hatirlatma";
import { dosyaHazirla, HAZIR_KATEGORILER, TURLER } from "@/lib/kutuphane/analiz";
import { useYetkiler } from "@/lib/abonelik";
import { disaAktar, iceAktar, klasorluAktar } from "@/lib/kutuphane/yedek";
import Panel from "@/components/kutuphane/Panel";
import DosyaDetayi from "@/components/kutuphane/DosyaDetayi";
import DosyaListesi from "@/components/kutuphane/DosyaListesi";
import KlasorKarti, { YeniKlasorKarti } from "@/components/kutuphane/KlasorKarti";
import PdfOlustur from "@/components/kutuphane/PdfOlustur";
import Depolama from "@/components/kutuphane/Depolama";
import { birincilDugme, girdi, gorselMi, ikincilDugme, menuSatiri, yuzey } from "@/components/kutuphane/ortak";

const SEKMELER = [
  ["tumu", "Tümü", FiGrid], ["klasorler", "Klasörler", FiFolder], ["favoriler", "Favoriler", FiStar], ["son", "Son eklenenler", FiClock],
] as const;
type Sekme = (typeof SEKMELER)[number][0];
type Bildirim = { tur: "basari" | "hata"; metin: string };
type Pencere = { tur: "sayfa" | "filtre" | "klasor" } | { tur: "dosya" | "sil"; d: Dosya }
  | { tur: "klasorMenu" | "klasorAd" | "klasorSil"; ad: string } | { tur: "topluTasi" | "topluSil" | "pdf" };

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
    <div className="flex flex-col items-center rounded-3xl border border-white/5 bg-slate-900 px-4 py-14 text-center shadow-sm">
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
  const [doluluk, setDoluluk] = useState<number | null>(null);
  const [secili, setSecili] = useState<{ d: Dosya; url: string } | null>(null);
  const [pencere, setPencere] = useState<Pencere | null>(null);
  const [suruklemede, setSuruklemede] = useState(false);
  const [secimModu, setSecimModu] = useState(false);
  const [secilenler, setSecilenler] = useState<Set<string>>(new Set());
  const yetkiler = useYetkiler();
  const [uyari, setUyari] = useState<ReturnType<typeof yedekUyarisi>>(null);
  const dosyaGirdisi = useRef<HTMLInputElement>(null);
  const zipGirdisi = useRef<HTMLInputElement>(null);
  // The newest copy of the open file, so two quick edits never overwrite each other.
  const sonSecili = useRef<Dosya | null>(null);

  async function yenile(id: string) {
    const liste = (await dosyalariGetir(id)).sort((a, b) => b.eklenme - a.eklenme);
    setDosyalar(liste);
    setUyari(yedekUyarisi(id, liste.map((d) => d.eklenme)));
    setKlasorler(await klasorleriGetir(id));
    const t = await navigator.storage?.estimate?.();
    if (t?.quota) setDoluluk((t.usage ?? 0) / t.quota);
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
    await calistir(async () => { indir(await disaAktar(uid!), "kutuphanem.zip"); yedekAlindi(uid!); }, "Yedek indirildi.");
    setMesgul("");
  };

  const iceAktarZip = async (f: File) => {
    setMesgul("Yedek içe aktarılıyor…");
    setBildirim(null);
    try {
      const bostu = !dosyalar.length;
      const r = await iceAktar(uid!, f);
      // A library restored into an empty one is exactly what the ZIP already holds.
      if (bostu && !r.atlanan) yedekAlindi(uid!);
      await yenile(uid!);
      setBildirim({ tur: "basari", metin: `${r.eklenen} dosya eklendi, ${r.atlanan} atlandı.` });
    } catch (e) {
      setBildirim({ tur: "hata", metin: hataMetni(e) });
    }
    setMesgul("");
  };

  const klasorAdiDegistir = (eski: string, yeni: string) => {
    if (yeni === eski) { setPencere(null); return; }
    const kucuk = (x: string) => x.toLocaleLowerCase("tr");
    if (klasorler.some((k) => k !== eski && kucuk(k) === kucuk(yeni))) {
      setBildirim({ tur: "hata", metin: "Bu adda bir klasör zaten var." });
      return;
    }
    setPencere(null);
    void calistir(async () => {
      await klasorDegistir(uid!, eski, yeni);
      if (acikKlasor === eski) setAcikKlasor(yeni);
      if (klasor === eski) setKlasor(yeni);
    }, "Klasörün adı değiştirildi.");
  };

  const klasorSil = (ad: string) => {
    setPencere(null);
    void calistir(async () => {
      await klasorDegistir(uid!, ad, "");
      if (acikKlasor === ad) setAcikKlasor("");
      if (klasor === ad) setKlasor("");
    }, "Klasör silindi. Dosyaların duruyor.");
  };

  const secimiBitir = () => { setSecimModu(false); setSecilenler(new Set()); };
  const pdfKaydet = async (ad: string, pdf: Blob) => {
    setPencere(null);
    setBildirim(null);
    try {
      const d = await dosyaHazirla(ad, pdf);
      if (dosyalar.some((x) => x.ozet === d.ozet)) throw new Error("Bu PDF zaten kütüphanede.");
      await dosyaYaz(uid!, d);
      if (d.klasor) await klasorYaz(uid!, d.klasor);
      secimiBitir();
      await yenile(uid!);
      setBildirim({ tur: "basari", metin: `“${ad}” oluşturuldu.` });
    } catch (e) {
      setBildirim({ tur: "hata", metin: hataMetni(e) });
    }
  };

  const sekmeSec = (s: Sekme) => { setSekme(s); setAcikKlasor(""); secimiBitir(); };
  const sec = (d: Dosya) => setSecilenler((o) => { const y = new Set(o); if (!y.delete(d.id)) y.add(d.id); return y; });
  // Only files that still exist and are still on screen count as selected.
  const secilen = () => gorunen.filter((d) => secilenler.has(d.id));
  const toplu = (fark: Partial<Dosya> | null, basari: string) => {
    const idler = secilen().map((d) => d.id);
    setPencere(null);
    void calistir(async () => { await topluIslem(uid!, idler, fark); secimiBitir(); }, basari);
  };
  const klasorAc = (k: string) => { setSekme("klasorler"); setAcikKlasor(k); secimiBitir(); };
  const temizle = () => { setArama(""); setKategori(""); setKlasor(""); secimiBitir(); };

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
    .map((ad) => ({ ad, dosyalar: dosyalar.filter((d) => d.klasor === ad) }))
    .sort((a, b) => b.dosyalar.length - a.dosyalar.length || a.ad.localeCompare(b.ad, "tr"));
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

  const klasorKarti = (k: (typeof klasorListesi)[number]) => <KlasorKarti key={k.ad} ad={k.ad} dosyalar={k.dosyalar} onAc={() => klasorAc(k.ad)} onMenu={() => setPencere({ tur: "klasorMenu", ad: k.ad })} />;
  // Date maths only once files are loaded; during prerender there is no clock.
  const sayilar: Record<Sekme, number> = !hazir ? { tumu: 0, klasorler: 0, favoriler: 0, son: 0 } : {
    tumu: dosyalar.length, klasorler: klasorler.length, favoriler: dosyalar.filter((d) => d.favori).length,
    son: dosyalar.filter((d) => d.eklenme >= new Date().setHours(0, 0, 0, 0) - 6 * 86_400_000).length,
  };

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

  const mesgulMu = !!ilerleme || !!mesgul;
  const bos = hazir && !dosyalar.length && !klasorler.length;

  return (
    <main data-app-theme="light" className="min-h-dvh w-full min-w-0 bg-slate-950 px-4 pb-32 pt-3 text-slate-100 sm:px-6 sm:pt-6 lg:px-8 lg:pb-16"
      onDragOver={(e) => { if (!e.dataTransfer.types.includes("Files")) return; e.preventDefault(); setSuruklemede(true); }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setSuruklemede(false); }}
      onDrop={(e) => { e.preventDefault(); setSuruklemede(false); void yukle([...e.dataTransfer.files]); }}>
      <div className="mx-auto flex w-full max-w-7xl flex-col">
        <Link href="/profil" className="-ml-1 inline-flex min-h-11 items-center gap-1.5 self-start px-1 text-sm font-medium text-slate-400 hover:text-slate-100">
          <FiArrowLeft aria-hidden="true" /> Profil
        </Link>

        <header className="relative mt-1 overflow-hidden rounded-[2rem] border border-cyan-300/10 bg-gradient-to-br from-cyan-300/15 via-cyan-300/5 to-slate-900 p-4 sm:p-7 lg:px-10 lg:py-8">
          {/* Decorative stack of study sheets, wide screens only. */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-10 hidden w-72 xl:block">
            {["right-32 top-10 -rotate-12", "right-16 top-7 rotate-3", "right-0 top-12 rotate-12"].map((yer, i) => (
              <span key={yer} className={`absolute flex h-40 w-28 flex-col gap-2.5 rounded-2xl bg-slate-900 p-4 shadow-xl ${yer}`}>
                <span className={`h-6 w-6 rounded-lg ${["bg-[#d93a32]", "bg-blue-600", "bg-[#12936b]"][i]}`} />
                {["w-full", "w-4/5", "w-full", "w-3/5"].map((g, j) => <span key={j} className={`h-1.5 rounded-full bg-white/10 ${g}`} />)}
              </span>
            ))}
          </div>

          <div className="relative max-w-2xl">
            <p className="hidden text-xs font-bold uppercase tracking-[0.16em] text-cyan-300 sm:block">Kişisel çalışma alanın</p>
            <h1 className="text-3xl font-bold tracking-tight sm:mt-2 sm:text-4xl">Kütüphanem</h1>
            <p className="mt-2 max-w-lg text-sm leading-6 text-slate-400 sm:text-base">Ders notların ve dosyaların<span className="hidden sm:inline">, testlerin ve ekran görüntülerin tek yerde</span>. Yalnızca bu cihazda.</p>
            <div className="mt-4 flex items-center gap-2 sm:mt-6 sm:gap-3">
              <button type="button" className={`${birincilDugme} min-h-14 flex-1 !text-base shadow-lg shadow-blue-600/30 sm:flex-none sm:!px-7`} disabled={!hazir || mesgulMu} onClick={() => dosyaGirdisi.current?.click()}>
                <span aria-hidden="true" className="flex h-7 w-7 items-center justify-center rounded-full bg-[#fff]/20"><FiPlus className="h-5 w-5" /></span>
                Dosya ekle
              </button>
              <button type="button" aria-label="Diğer işlemler" aria-haspopup="dialog" disabled={!hazir || mesgulMu} onClick={() => setPencere({ tur: "sayfa" })}
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-slate-900 shadow-sm transition hover:shadow-md disabled:opacity-50">
                <FiMoreHorizontal aria-hidden="true" className="h-5 w-5" />
              </button>
              <span className="ml-2 hidden text-xs leading-5 text-slate-500 lg:block">ya da dosyaları sayfaya sürükle<br />PDF, görsel, Word, TXT · en fazla 50 MB</span>
            </div>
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
            {[0, 1, 2, 3].map((i) => <div key={i} className="h-20 rounded-3xl bg-white/5" />)}
          </div>
        ) : bos ? (
          <section className="mt-6 rounded-[2rem] border-2 border-dashed border-white/10 bg-slate-900 px-4 py-10 text-center sm:py-14">
            <p className="text-xl font-bold">Kütüphanen henüz boş</p>
            <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-slate-400">Üç adımda çalışma alanını kur.</p>
            <ol className="mx-auto mt-6 grid max-w-3xl gap-3 text-left sm:grid-cols-3">
              {[
                ["Ekle", "PDF, görsel, Word ya da TXT seç. Dosya başına en fazla 50 MB."],
                ["Düzenlensin", "Ders adı anlaşılan dosyalar kendi klasörüne yerleşir."],
                ["Bul", "Ada, etikete ya da metnin içine göre ara."],
              ].map(([baslik, metin], i) => (
                <li key={baslik} className="flex gap-3 rounded-2xl bg-white/5 p-4 sm:flex-col">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600 text-sm font-bold text-on-accent">{i + 1}</span>
                  <span><strong className="block text-sm">{baslik}</strong><span className="text-xs leading-5 text-slate-400">{metin}</span></span>
                </li>
              ))}
            </ol>
            <div className="mx-auto mt-6 flex max-w-md flex-col gap-2 sm:flex-row sm:justify-center">
              <button type="button" className={birincilDugme} disabled={mesgulMu} onClick={() => dosyaGirdisi.current?.click()}><FiUploadCloud aria-hidden="true" /> İlk dosyanı ekle</button>
              <button type="button" className={ikincilDugme} disabled={mesgulMu} onClick={() => zipGirdisi.current?.click()}><FiUpload aria-hidden="true" /> ZIP yedeğinden yükle</button>
            </div>
          </section>
        ) : (
          <div className="mt-6 flex flex-col gap-6 lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start lg:gap-8">
            <aside className="order-2 flex flex-col gap-4 lg:sticky lg:top-6 lg:order-1">
              <nav aria-label="Kütüphane görünümü" className={`${yuzey} hidden flex-col gap-1 p-2 lg:flex`}>
                {SEKMELER.map(([deger, etiket, Simge]) => (
                  <button key={deger} type="button" aria-pressed={sekme === deger} onClick={() => sekmeSec(deger)}
                    className={`flex min-h-12 items-center gap-3 rounded-2xl px-3 text-sm font-semibold transition ${sekme === deger ? "bg-cyan-300/10 text-cyan-300" : "text-slate-400 hover:bg-white/5 hover:text-slate-100"}`}>
                    <Simge aria-hidden="true" className="h-[18px] w-[18px]" />
                    <span className="flex-1 text-left">{etiket}</span>
                    <span className="text-xs tabular-nums opacity-70">{sayilar[deger]}</span>
                  </button>
                ))}
              </nav>
              <Depolama dosyalar={dosyalar} doluluk={doluluk} />
              <p className="flex gap-2 px-2 text-xs leading-5 text-slate-500">
                <FiLock aria-hidden="true" className="mt-1 shrink-0" />
                Dosyalar sunucuya gönderilmez. Tarayıcı verilerini silersen kaybolur; ara ara ZIP yedeği al.
              </p>
            </aside>

            <div className="order-1 flex min-w-0 flex-col lg:order-2">
              {uyari && (
                <section aria-label="Yedek hatırlatması" className="mb-4 flex flex-col gap-3 rounded-3xl bg-amber-400/15 p-4 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 gap-3">
                    <FiArchive aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                    <p className="text-sm leading-6">
                      <strong className="block">{uyari.hicAlinmadi ? "Henüz hiç yedek almadın" : `${uyari.gun} gündür yedek almadın`}</strong>
                      <span className="text-slate-400">Dosyaların yalnızca bu cihazda. ZIP yedeği alırsan kaybolmaz.</span>
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" className={`${birincilDugme} flex-1`} disabled={mesgulMu} onClick={() => void disaAktarZip()}>Yedek al</button>
                    <button type="button" className={ikincilDugme} onClick={() => { hatirlatmayiErtele(uid!); setUyari(null); }}>Sonra</button>
                  </div>
                </section>
              )}
              <div className="flex gap-2">
                <label className="relative min-w-0 flex-1">
                  <span className="sr-only">Dosyalarda ara</span>
                  <FiSearch aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                  <input type="search" value={arama} onChange={(e) => setArama(e.target.value)} placeholder="Ad, etiket, içerik ara"
                    className="min-h-14 w-full rounded-2xl border border-white/10 bg-slate-900 pl-12 pr-3 text-base text-slate-100 shadow-sm placeholder:text-slate-500" />
                </label>
                <button type="button" aria-haspopup="dialog" aria-label={filtreSayisi ? `Filtreler, ${filtreSayisi} etkin` : "Filtreler"} onClick={() => setPencere({ tur: "filtre" })}
                  className={`relative flex h-14 min-w-14 shrink-0 items-center justify-center gap-2 rounded-2xl border shadow-sm sm:px-5 ${filtreSayisi ? "border-cyan-300 bg-cyan-300/10 text-cyan-300" : "border-white/10 bg-slate-900 hover:bg-white/5"}`}>
                  <FiSliders aria-hidden="true" className="h-5 w-5" />
                  <span className="hidden text-sm font-semibold sm:inline">Filtrele</span>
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

              <nav aria-label="Kütüphane görünümü" className="mt-3 flex justify-between border-b border-white/10 sm:justify-start sm:gap-6 lg:hidden">
                {SEKMELER.map(([deger, etiket]) => (
                  <button key={deger} type="button" aria-pressed={sekme === deger} onClick={() => sekmeSec(deger)}
                    className={`-mb-px min-h-12 whitespace-nowrap border-b-2 px-1 text-[13px] font-semibold sm:text-sm ${sekme === deger ? "border-cyan-300 text-slate-100" : "border-transparent text-slate-400 hover:text-slate-100"}`}>
                    {etiket}
                  </button>
                ))}
              </nav>

              {acikKlasor && (
                <div className="mt-4 flex min-w-0 items-center gap-1">
                  <button type="button" onClick={() => setAcikKlasor("")} className="-ml-2 inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl px-2 text-sm font-medium text-cyan-300 hover:bg-white/5">
                    <FiChevronLeft aria-hidden="true" /> Klasörler
                  </button>
                  <h2 className="min-w-0 flex-1 truncate text-lg font-bold">/ {acikKlasor}</h2>
                  <button type="button" aria-label={`${acikKlasor} klasörü için işlemler`} aria-haspopup="dialog" onClick={() => setPencere({ tur: "klasorMenu", ad: acikKlasor })}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-white/5">
                    <FiMoreHorizontal aria-hidden="true" className="h-5 w-5" />
                  </button>
                </div>
              )}

              {sekme === "tumu" && !suzuluyor && klasorListesi.length > 0 && (
                <section aria-labelledby="klasor-baslik" className="mt-4 lg:mt-6">
                  <div className="flex min-h-11 items-center justify-between">
                    <h2 id="klasor-baslik" className="text-lg font-bold">Klasörler</h2>
                    {klasorListesi.length > 4 && <button type="button" onClick={() => sekmeSec("klasorler")} className="min-h-11 px-1 text-sm font-semibold text-cyan-300">Tümünü gör ({klasorListesi.length})</button>}
                  </div>
                  <ul className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:gap-4">
                    {klasorListesi.slice(0, 4).map(klasorKarti)}
                    {klasorListesi.length < 4 && <YeniKlasorKarti onClick={() => setPencere({ tur: "klasor" })} />}
                  </ul>
                </section>
              )}

              {klasorIzgarasi ? (
                <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:mt-6 lg:gap-4 xl:grid-cols-4">
                  {klasorListesi.map(klasorKarti)}
                  <YeniKlasorKarti onClick={() => setPencere({ tur: "klasor" })} />
                </ul>
              ) : (
                <>
                  {gruplar.map(([grup, liste]) => {
                    const baslik = grup || (suzuluyor ? "Sonuçlar" : sekme === "favoriler" ? "Favorilerin" : acikKlasor ? "" : "Dosyalar");
                    return (
                      <section key={grup || "liste"} aria-label={baslik || "Dosyalar"} className="mt-5 lg:mt-6">
                        <div className="mb-3 flex min-h-11 items-center justify-between gap-2">
                          <h2 className="flex items-baseline gap-2 text-lg font-bold">{baslik}{baslik && <span className="text-sm font-medium text-slate-500">{liste.length}</span>}</h2>
                          {liste === gruplar[0][1] && (secimModu
                            ? <span className="flex items-center">
                              <button type="button" onClick={() => setSecilenler(secilen().length === gorunen.length ? new Set() : new Set(gorunen.map((d) => d.id)))} className="min-h-11 px-2 text-sm font-semibold text-cyan-300">{secilen().length === gorunen.length ? "Seçimi kaldır" : "Tümünü seç"}</button>
                              <button type="button" onClick={secimiBitir} className="min-h-11 px-2 text-sm font-semibold text-cyan-300">Bitti</button>
                            </span>
                            : <button type="button" onClick={() => setSecimModu(true)} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-sm font-semibold text-cyan-300 hover:bg-white/5"><FiCheckSquare aria-hidden="true" /> Seç</button>)}
                        </div>
                        <DosyaListesi secim={secimModu ? secilenler : null} dosyalar={liste} onAc={secimModu ? sec : ac} onMenu={(d) => setPencere({ tur: "dosya", d })} onFavori={(d) => void favoriDegistir(d)} />
                      </section>
                    );
                  })}
                  {!gorunen.length && (
                    <div className="mt-5">
                      {suzuluyor ? (
                        <BosDurum simge={FiSearch} baslik="Sonuç bulunamadı" metin="Başka bir kelime dene ya da filtreleri kaldır.">
                          <button type="button" className={ikincilDugme} onClick={temizle}>Aramayı ve filtreleri temizle</button>
                        </BosDurum>
                      ) : sekme === "favoriler" ? (
                        <BosDurum simge={FiStar} baslik="Henüz favorin yok" metin="Sık açtığın dosyanın menüsünden favorilere ekle." />
                      ) : acikKlasor ? (
                        <BosDurum simge={FiFolder} baslik="Bu klasör boş" metin="Bir dosyayı açıp Klasör alanından buraya taşıyabilirsin." />
                      ) : (
                        <BosDurum simge={FiUploadCloud} baslik="Henüz dosya yok" metin="PDF, görsel, Word ya da TXT ekleyebilirsin." />
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {suruklemede && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-3 z-40 flex items-center justify-center rounded-3xl border-2 border-dashed border-cyan-300 bg-slate-950/90 text-lg font-semibold text-cyan-300">
          Eklemek için bırak
        </div>
      )}

      {/* While a dialog is open the notice is rendered inside it, otherwise it would sit behind the backdrop. */}
      {!secili && pencere?.tur !== "klasorAd" && <div className={`pointer-events-none fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-[55] flex justify-center lg:bottom-6 ${secimModu ? "max-lg:-translate-y-[4.5rem] lg:-translate-y-[4.5rem]" : ""}`}>{bildirimKutusu}</div>}

      {secimModu && !secili && !pencere && (
        <div role="toolbar" aria-label="Seçili dosyalar" className="fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-[56] mx-auto flex max-w-xl items-center gap-1 rounded-2xl bg-slate-900 p-1.5 shadow-2xl ring-1 ring-white/10 lg:bottom-6">
          <span className="min-w-0 flex-1 truncate px-2 text-sm font-semibold" aria-live="polite">{secilen().length} seçili</span>
          {secilen().some(gorselMi) && (
            <button type="button" aria-label="Seçili görsellerden PDF yap" className="flex h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-cyan-300 hover:bg-white/5" onClick={() => setPencere({ tur: "pdf" })}><FiFileText aria-hidden="true" className="h-5 w-5" />PDF</button>
          )}
          <button type="button" aria-label="Seçilenleri taşı" disabled={!secilen().length} className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-white/5 disabled:opacity-40" onClick={() => setPencere({ tur: "topluTasi" })}><FiFolder aria-hidden="true" className="h-5 w-5" /></button>
          <button type="button" aria-label="Seçilenleri favorile" disabled={!secilen().length} className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-white/5 disabled:opacity-40" onClick={() => toplu({ favori: true }, "Favorilere eklendi.")}><FiStar aria-hidden="true" className="h-5 w-5" /></button>
          <button type="button" aria-label="Seçilenleri sil" disabled={!secilen().length} className="flex h-11 w-11 items-center justify-center rounded-xl text-red-400 hover:bg-white/5 disabled:opacity-40" onClick={() => setPencere({ tur: "topluSil" })}><FiTrash2 aria-hidden="true" className="h-5 w-5" /></button>
        </div>
      )}

      {pencere?.tur === "topluTasi" && (
        <Panel baslik={`${secilen().length} dosyayı taşı`} onKapat={() => setPencere(null)}>
          <button type="button" className={menuSatiri} onClick={() => toplu({ klasor: "" }, "Dosyalar klasörsüz bırakıldı.")}><FiFolder aria-hidden="true" /> Klasörsüz</button>
          {klasorler.map((k) => <button key={k} type="button" className={menuSatiri} onClick={() => toplu({ klasor: k }, `Dosyalar “${k}” klasörüne taşındı.`)}><FiFolder aria-hidden="true" /> <span className="min-w-0 truncate">{k}</span></button>)}
        </Panel>
      )}

      {pencere?.tur === "pdf" && (
        <PdfOlustur gorseller={secilen().filter(gorselMi)} atlanan={secilen().filter((d) => !gorselMi(d)).length} onHazir={(ad, pdf) => void pdfKaydet(ad, pdf)} onKapat={() => setPencere(null)} />
      )}

      {pencere?.tur === "topluSil" && (
        <Panel baslik={`${secilen().length} dosya silinsin mi?`} onKapat={() => setPencere(null)}>
          <p className="text-sm leading-6 text-slate-400">Seçili dosyalar bu cihazdan kalıcı olarak silinecek.</p>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <button type="button" autoFocus className={ikincilDugme} onClick={() => setPencere(null)}>Vazgeç</button>
            <button type="button" className="min-h-12 rounded-2xl bg-[#c62828] px-5 text-sm font-semibold text-on-accent hover:bg-[#a91f1f]" onClick={() => toplu(null, "Dosyalar silindi.")}>Sil</button>
          </div>
        </Panel>
      )}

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
          {yetkiler?.includes("toplu_aktarim") && (
            <button type="button" className={menuSatiri} disabled={!dosyalar.length} onClick={async () => {
              setPencere(null);
              setMesgul("Dosyalar hazırlanıyor…");
              await calistir(async () => { indir(await klasorluAktar(uid!), "dosyalarim.zip"); }, "Dosyalar indirildi.");
            }}><FiDownload aria-hidden="true" /> Klasörlere göre indir (Destekçi)</button>
          )}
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

      {pencere?.tur === "klasorMenu" && (
        <Panel baslik={pencere.ad} onKapat={() => setPencere(null)}>
          <button type="button" className={menuSatiri} onClick={() => { setBildirim(null); setPencere({ tur: "klasorAd", ad: pencere.ad }); }}><FiEdit2 aria-hidden="true" /> Yeniden adlandır</button>
          <button type="button" className={`${menuSatiri} text-red-400`} onClick={() => setPencere({ tur: "klasorSil", ad: pencere.ad })}><FiTrash2 aria-hidden="true" /> Klasörü sil</button>
        </Panel>
      )}

      {pencere?.tur === "klasorAd" && (
        <Panel baslik="Klasörü yeniden adlandır" onKapat={() => { setBildirim(null); setPencere(null); }}>
          <form onSubmit={(e) => {
            e.preventDefault();
            const yeni = String(new FormData(e.currentTarget).get("ad")).trim();
            if (yeni) klasorAdiDegistir(pencere.ad, yeni);
          }}>
            <input name="ad" required autoFocus aria-label="Klasörün yeni adı" defaultValue={pencere.ad} className={girdi} />
            <button type="submit" className={`${birincilDugme} mt-3 w-full`}>Kaydet</button>
          </form>
          {bildirim?.tur === "hata" && <p role="alert" className="mt-3 text-sm text-orange-400">{bildirim.metin}</p>}
        </Panel>
      )}

      {pencere?.tur === "klasorSil" && (
        <Panel baslik="Klasör silinsin mi?" onKapat={() => setPencere(null)}>
          <p className="text-sm leading-6 text-slate-400 [overflow-wrap:anywhere]">
            <strong className="text-slate-100">{pencere.ad}</strong> klasörü silinecek. İçindeki dosyalar <strong className="text-slate-100">silinmez</strong>, klasörsüz olarak kalır.
          </p>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <button type="button" autoFocus className={ikincilDugme} onClick={() => setPencere(null)}>Vazgeç</button>
            <button type="button" className="min-h-12 rounded-2xl bg-[#c62828] px-5 text-sm font-semibold text-on-accent hover:bg-[#a91f1f]" onClick={() => klasorSil(pencere.ad)}>Klasörü sil</button>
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
