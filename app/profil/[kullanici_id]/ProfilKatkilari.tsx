"use client";

import { PROFIL_RENKLERI } from "@/lib/abonelik";
import Link from "next/link";
import ProfilGorseli from "@/components/ProfilGorseli";
import { soruArkaPlanStili } from "@/lib/soru-sablonlari";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { supabase } from "@/lib/supabase";
import RozetGorseli from "@/components/RozetGorseli";

type Profil = { kullanici_id: string; takma_ad: string | null; avatar_url: string | null; avatar_cerceve_yolu?: string | null; biyografi?: string | null; ad?: string | null };
type Soru = { id: string; ders: string; konu: string; baslik: string; aciklama: string | null; soru_sablonu?: string | null; olusturma_tarihi: string };
type Anlatim = { id: string; soru_id: string; icerik: string; olusturma_tarihi: string };
type AnlatimItibari = { anlatim_sayisi: number; oy_sayisi: number; faydali_sayisi: number; yetersiz_sayisi: number; yanlis_sayisi: number; guven_yuzdesi: number; rozet: string | null; olumsuz_rozet: string | null; rozet_seviyesi?: number; askidaki_rozet?: string | null; son_donem_oy?: number; son_donem_guven_yuzdesi?: number };
// Badge ladder: name and what it takes (explanations, ratings, minimum confidence %).
const ROZET_BILGI = [
  { ad: "Yardımsever", anlatim: 1, oy: 3, guven: 50 },
  { ad: "Katkıcı", anlatim: 3, oy: 10, guven: 55 },
  { ad: "Açıklayıcı", anlatim: 5, oy: 25, guven: 60 },
  { ad: "Öğretici", anlatim: 10, oy: 50, guven: 65 },
  { ad: "Güvenilir", anlatim: 20, oy: 120, guven: 70 },
  { ad: "Usta Anlatıcı", anlatim: 35, oy: 250, guven: 74 },
  { ad: "Uzman", anlatim: 50, oy: 400, guven: 78 },
  { ad: "Rehber", anlatim: 75, oy: 600, guven: 82 },
  { ad: "Üstat", anlatim: 100, oy: 800, guven: 86 },
  { ad: "Bilge", anlatim: 150, oy: 1500, guven: 90 },
];
const ROZETLER = ROZET_BILGI.map((r) => r.ad);
type Sekme = "anlatimlar" | "sorular" | "rozetler";
const PROFIL_SAYFA_BOYUTU = 20;

export default function ProfilKatkilari({ kullaniciId }: { kullaniciId: string }) {
  const router = useRouter();
  const [benimId, setBenimId] = useState("");
  const [profil, setProfil] = useState<Profil | null>(null);
  const [sorular, setSorular] = useState<Soru[]>([]);
  const [anlatimlar, setAnlatimlar] = useState<Anlatim[]>([]);
  const [soruToplami, setSoruToplami] = useState(0);
  const [anlatimToplami, setAnlatimToplami] = useState(0);
  const [soruDahaVar, setSoruDahaVar] = useState(false);
  const [anlatimDahaVar, setAnlatimDahaVar] = useState(false);
  const [sayfaYukleniyor, setSayfaYukleniyor] = useState(false);
  const [sayfaHatasi, setSayfaHatasi] = useState("");
  const soruSonuRef = useRef<HTMLDivElement | null>(null);
  const anlatimSonuRef = useRef<HTMLDivElement | null>(null);
  const sayfaIstegiRef = useRef(false);
  const profilIdRef = useRef(kullaniciId);
  useEffect(() => {
    profilIdRef.current = kullaniciId;
  }, [kullaniciId]);
  const [takipciSayisi, setTakipciSayisi] = useState(0);
  const [takipEdilenSayisi, setTakipEdilenSayisi] = useState(0);
  const [itibar, setItibar] = useState<AnlatimItibari | null>(null);
  const [takipEdiyor, setTakipEdiyor] = useState(false);
  const [takipIslemi, setTakipIslemi] = useState(false);
  const [engelli, setEngelli] = useState(false);
  const [engelIslemi, setEngelIslemi] = useState(false);
  const [menuAcik, setMenuAcik] = useState(false);
  const [qrAcik, setQrAcik] = useState(false);
  const [aktifSekme, setAktifSekme] = useState<Sekme>("anlatimlar");
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hata, setHata] = useState("");

  useEffect(() => {
    let aktif = true;
    async function getir() {
      setYukleniyor(true);
      setHata("");
      setSorular([]);
      setAnlatimlar([]);
      setSoruDahaVar(false);
      setAnlatimDahaVar(false);
      const { data: oturum } = await supabase.auth.getUser();
      if (!oturum.user) { router.replace("/giris"); return; }
      const uid = oturum.user.id;
      setBenimId(uid);
      const engel = await supabase.from("dm_engellemeleri").select("engellenen_id").eq("engelleyen_id", uid).eq("engellenen_id", kullaniciId).maybeSingle();
      if (aktif) setEngelli(!!engel.data);
      const [profilSonucu, soruSonucu, anlatimSonucu, takipciler, takipEdilenler, benimTakibim] = await Promise.all([
        supabase.from("profil_kartlari").select("kullanici_id, takma_ad, avatar_url, avatar_cerceve_yolu, biyografi, ad").eq("kullanici_id", kullaniciId).maybeSingle(),
        supabase.from("sorular").select("id, ders, konu, baslik, aciklama, soru_sablonu, olusturma_tarihi", { count: "exact" }).eq("kullanici_id", kullaniciId).order("olusturma_tarihi", { ascending: false }).order("id", { ascending: false }).range(0, PROFIL_SAYFA_BOYUTU - 1),
        supabase.from("anlatimlar").select("id, soru_id, icerik, olusturma_tarihi", { count: "exact" }).eq("kullanici_id", kullaniciId).order("olusturma_tarihi", { ascending: false }).order("id", { ascending: false }).range(0, PROFIL_SAYFA_BOYUTU - 1),
        supabase.from("profil_takipleri").select("takip_eden_id", { count: "exact", head: true }).eq("takip_edilen_id", kullaniciId),
        supabase.from("profil_takipleri").select("takip_edilen_id", { count: "exact", head: true }).eq("takip_eden_id", kullaniciId),
        supabase.from("profil_takipleri").select("takip_eden_id").eq("takip_eden_id", uid).eq("takip_edilen_id", kullaniciId).maybeSingle(),
      ]);
      let itibarSonucu = await supabase.from("profil_anlatim_itibari").select("anlatim_sayisi, oy_sayisi, faydali_sayisi, yetersiz_sayisi, yanlis_sayisi, guven_yuzdesi, rozet, olumsuz_rozet, rozet_seviyesi, askidaki_rozet, son_donem_oy, son_donem_guven_yuzdesi").eq("kullanici_id", kullaniciId).maybeSingle();
      if (itibarSonucu.error?.code === "42703") {
        itibarSonucu = await supabase.from("profil_anlatim_itibari").select("anlatim_sayisi, oy_sayisi, faydali_sayisi, yetersiz_sayisi, yanlis_sayisi, guven_yuzdesi, rozet, olumsuz_rozet").eq("kullanici_id", kullaniciId).maybeSingle();
      }
      if (!aktif) return;
      if (profilSonucu.error || soruSonucu.error || anlatimSonucu.error) { setHata("Profil yüklenemedi. Biraz sonra tekrar dene."); setYukleniyor(false); return; }
      if (!profilSonucu.data) { setHata("Bu kullanıcı profili bulunamadı."); setYukleniyor(false); return; }
      setProfil(profilSonucu.data as Profil);
      const profilSorulari = (soruSonucu.data ?? []) as Soru[];
      const profilAnlatimlari = (anlatimSonucu.data ?? []) as Anlatim[];
      setSorular(profilSorulari);
      setAnlatimlar(profilAnlatimlari);
      setSoruToplami(soruSonucu.count ?? 0);
      setAnlatimToplami(anlatimSonucu.count ?? 0);
      setSoruDahaVar((soruSonucu.count ?? 0) > profilSorulari.length);
      setAnlatimDahaVar((anlatimSonucu.count ?? 0) > profilAnlatimlari.length);
      setTakipciSayisi(takipciler.count ?? 0);
      setTakipEdilenSayisi(takipEdilenler.count ?? 0);
      setTakipEdiyor(!!benimTakibim.data);
      if (!itibarSonucu.error && itibarSonucu.data) setItibar(itibarSonucu.data as AnlatimItibari);
      setYukleniyor(false);
    }
    void getir();
    return () => { aktif = false; };
  }, [kullaniciId, router]);

  const profilSayfasiGetir = useCallback(async (sekme: "sorular" | "anlatimlar") => {
    if (sayfaIstegiRef.current) return;
    sayfaIstegiRef.current = true;
    setSayfaYukleniyor(true);
    setSayfaHatasi("");
    const mevcutUzunluk = sekme === "sorular" ? sorular.length : anlatimlar.length;
    const sonuc = sekme === "sorular"
      ? await supabase.from("sorular")
        .select("id, ders, konu, baslik, aciklama, soru_sablonu, olusturma_tarihi")
        .eq("kullanici_id", kullaniciId)
        .order("olusturma_tarihi", { ascending: false }).order("id", { ascending: false })
        .range(mevcutUzunluk, mevcutUzunluk + PROFIL_SAYFA_BOYUTU - 1)
      : await supabase.from("anlatimlar")
        .select("id, soru_id, icerik, olusturma_tarihi")
        .eq("kullanici_id", kullaniciId)
        .order("olusturma_tarihi", { ascending: false }).order("id", { ascending: false })
        .range(mevcutUzunluk, mevcutUzunluk + PROFIL_SAYFA_BOYUTU - 1);
    if (profilIdRef.current !== kullaniciId) {
      sayfaIstegiRef.current = false;
      setSayfaYukleniyor(false);
      return;
    }
    if (sonuc.error) {
      setSayfaHatasi("Devamı yüklenemedi. Yeniden deneyebilirsin.");
    } else if (sekme === "sorular") {
      const yeniSorular = (sonuc.data ?? []) as Soru[];
      setSorular((oncekiler) => [...oncekiler, ...yeniSorular]);
      setSoruDahaVar(yeniSorular.length === PROFIL_SAYFA_BOYUTU && mevcutUzunluk + yeniSorular.length < soruToplami);
    } else {
      const yeniAnlatimlar = (sonuc.data ?? []) as Anlatim[];
      setAnlatimlar((oncekiler) => [...oncekiler, ...yeniAnlatimlar]);
      setAnlatimDahaVar(yeniAnlatimlar.length === PROFIL_SAYFA_BOYUTU && mevcutUzunluk + yeniAnlatimlar.length < anlatimToplami);
    }
    sayfaIstegiRef.current = false;
    setSayfaYukleniyor(false);
  }, [anlatimlar.length, anlatimToplami, kullaniciId, sorular.length, soruToplami]);

  const aktifListeDahaVar = aktifSekme === "sorular" ? soruDahaVar : aktifSekme === "anlatimlar" && anlatimDahaVar;
  useEffect(() => {
    const hedef = aktifSekme === "sorular" ? soruSonuRef.current : aktifSekme === "anlatimlar" ? anlatimSonuRef.current : null;
    if (!hedef || aktifSekme === "rozetler" || yukleniyor || sayfaYukleniyor || sayfaHatasi || !aktifListeDahaVar) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) void profilSayfasiGetir(aktifSekme);
    }, { rootMargin: "200px 0px" });
    observer.observe(hedef);
    return () => observer.disconnect();
  }, [aktifListeDahaVar, aktifSekme, profilSayfasiGetir, sayfaHatasi, sayfaYukleniyor, yukleniyor]);

  // Supporter badge and ring colour. Shows nothing before the database update is run.
  const [destek, setDestek] = useState<{ id: string; rozet: boolean; renk: string | null } | null>(null);
  useEffect(() => {
    void supabase.rpc("profil_destegi", { p_kullanici: kullaniciId }).then(({ data }) => {
      const satir = (data as { rozet: boolean; renk: string | null }[] | null)?.[0];
      setDestek(satir ? { id: kullaniciId, ...satir } : null);
    });
  }, [kullaniciId]);
  const benimDestek = destek?.id === kullaniciId ? destek : null;

  async function takipDegistir() {
    if (!benimId || benimId === kullaniciId || takipIslemi) return;
    setTakipIslemi(true);
    const onceki = takipEdiyor;
    setTakipEdiyor(!onceki);
    setTakipciSayisi((n) => n + (onceki ? -1 : 1));
    const sonuc = onceki
      ? await supabase.from("profil_takipleri").delete().eq("takip_eden_id", benimId).eq("takip_edilen_id", kullaniciId)
      : await supabase.from("profil_takipleri").insert({ takip_eden_id: benimId, takip_edilen_id: kullaniciId });
    if (sonuc.error) { setTakipEdiyor(onceki); setTakipciSayisi((n) => n + (onceki ? 1 : -1)); setHata("Takip işlemi kaydedilemedi. Biraz sonra tekrar dene."); }
    setTakipIslemi(false);
  }

  async function engelDegistir() {
    if (!benimId || benimId === kullaniciId || engelIslemi) return;
    if (!engelli && !window.confirm("Bu kullanıcının soruları, anlatımları ve mesajları sana görünmeyecek. Engellensin mi?")) return;
    setEngelIslemi(true);
    setHata("");
    const sonuc = engelli
      ? await supabase.from("dm_engellemeleri").delete().eq("engelleyen_id", benimId).eq("engellenen_id", kullaniciId)
      : await supabase.from("dm_engellemeleri").insert({ engelleyen_id: benimId, engellenen_id: kullaniciId });
    if (sonuc.error) setHata("Engelleme işlemi yapılamadı. Biraz sonra tekrar dene.");
    else setEngelli(!engelli);
    setEngelIslemi(false);
  }

  const profilUrl = typeof window === "undefined" ? "" : `${window.location.origin}/profil/${kullaniciId}`;

  function sekmeyeGit(sekme: Sekme) {
    setAktifSekme(sekme);
  }

  const tarihYaz = (tarih: string) => new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium" }).format(new Date(tarih));
  const benimProfilim = benimId === kullaniciId;

  return <main data-app-theme="light" className="relative mx-auto min-h-dvh min-w-0 w-full max-w-2xl overflow-x-hidden px-4 pt-4 pb-28 text-slate-100 sm:px-6">
    {profil && !benimProfilim && !yukleniyor && (
          <div className="absolute right-4 top-4 z-20 sm:right-6">
            <button type="button" aria-label="Diğer seçenekler" aria-haspopup="menu" aria-expanded={menuAcik} onClick={() => setMenuAcik((a) => !a)} className="flex min-h-10 min-w-10 items-center justify-center rounded-lg bg-white/10 px-3 text-lg font-bold text-white">⋯</button>
            {menuAcik && <div role="menu" className="absolute right-0 top-11 z-20 min-w-44 rounded-xl border border-white/10 bg-slate-900 p-1 shadow-xl">
              <button role="menuitem" type="button" disabled={engelIslemi} onClick={() => { setMenuAcik(false); void engelDegistir(); }} className="min-h-10 w-full rounded-lg px-3 text-left text-sm font-semibold text-rose-300 hover:bg-white/5 disabled:opacity-60">{engelli ? "Engeli kaldır" : "Kullanıcıyı engelle"}</button>
            </div>}
          </div>
    )}
    {yukleniyor ? <p className="py-16 text-center text-slate-400">Profil yükleniyor…</p> : hata && !profil ? <p role="alert" className="rounded-2xl border border-rose-300/20 bg-rose-300/10 p-5 text-rose-200">{hata}</p> : profil && <>
      <header className="flex items-center gap-5 py-5 pr-10 sm:gap-10">
        <ProfilGorseli avatarUrl={profil.avatar_url} cerceveYolu={profil.avatar_cerceve_yolu} ad={profil.takma_ad} boyut="h-24 w-24 sm:h-32 sm:w-32" sizes="128px" avatarCercevesi="border-2 border-blue-500 bg-slate-800 text-3xl text-white sm:text-4xl" cerceveRengi={PROFIL_RENKLERI.find((r) => r.id === benimDestek?.renk)?.kod} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-3"><h1 className="truncate text-xl font-semibold">{profil.ad || "İsimsiz"}</h1>{itibar?.rozet && <button type="button" onClick={() => sekmeyeGit("rozetler")} title={`${itibar.rozet} rozeti`} aria-label={`${itibar.rozet} rozeti, rozetleri gör`} className="-m-1 rounded-full p-1 hover:bg-white/5"><RozetGorseli seviye={ROZETLER.indexOf(itibar.rozet) + 1} boyut={26} /></button>}{benimDestek?.rozet && <span className="rounded-full border border-cyan-300/30 bg-cyan-300/10 px-3 py-1 text-xs font-semibold text-cyan-200">Destekçi</span>}{benimProfilim && <span className="rounded-full bg-white/5 px-3 py-1 text-xs text-slate-400">Profilim</span>}</div>
          <div className="mt-4 flex justify-between gap-2 text-center text-xs sm:max-w-md sm:justify-start sm:gap-8 sm:text-sm">
            <span><strong className="block text-base text-white sm:inline">{anlatimToplami}</strong><span className="sm:ml-1">anlatım</span></span>
            <span><strong className="block text-base text-white sm:inline">{takipciSayisi}</strong><span className="sm:ml-1">takipçi</span></span>
            <span><strong className="block text-base text-white sm:inline">{takipEdilenSayisi}</strong><span className="sm:ml-1">takip</span></span>
          </div>
        </div>
      </header>

      <section className="pb-5">
        {profil.biyografi && <p className="mt-1 break-words whitespace-pre-wrap text-sm leading-6 text-slate-300">{profil.biyografi}</p>}
        <p className="mt-2 text-xs text-slate-500">{soruToplami} soru · Topluluğa katkıları</p>
      </section>
      <div className="grid grid-cols-2 gap-2 pb-5">
        {benimProfilim ? <>
          <Link href="/profil/duzenle" className="flex min-h-10 items-center justify-center rounded-lg bg-blue-600 px-3 text-sm font-semibold text-on-accent">Düzenle</Link>
          <button onClick={() => setQrAcik(true)} className="min-h-10 rounded-lg bg-white/10 px-3 text-sm font-semibold text-white">Profili paylaş</button>
        </> : <>
          <button disabled={takipIslemi} onClick={() => void takipDegistir()} className={`min-h-10 rounded-lg px-3 text-sm font-semibold ${takipEdiyor ? "bg-white/10 text-white" : "bg-blue-600 text-on-accent"}`}>{takipEdiyor ? "Takip ediliyor" : "Takip et"}</button>
          <Link href={`/mesajlar?kullanici=${profil.kullanici_id}`} className="flex min-h-10 items-center justify-center rounded-lg bg-white/10 px-3 text-sm font-semibold text-white">Mesaj</Link>
        </>}
      </div>

      {engelli ? <p className="px-4 py-10 text-center text-sm text-slate-400">Bu kullanıcıyı engelledin. İçerikleri gizli.</p> : <>
      <div role="tablist" aria-label="Profil içerikleri" className="grid grid-cols-3 border-y border-white/10">
        <button role="tab" aria-selected={aktifSekme === "anlatimlar"} onClick={() => sekmeyeGit("anlatimlar")} className={`min-h-12 border-b-2 text-sm font-semibold ${aktifSekme === "anlatimlar" ? "border-blue-400 text-blue-300" : "border-transparent text-slate-500"}`}>Anlatımlar</button>
        <button role="tab" aria-selected={aktifSekme === "sorular"} onClick={() => sekmeyeGit("sorular")} className={`min-h-12 border-b-2 text-sm font-semibold ${aktifSekme === "sorular" ? "border-blue-400 text-blue-300" : "border-transparent text-slate-500"}`}>Sorular</button>
        <button role="tab" aria-selected={aktifSekme === "rozetler"} onClick={() => sekmeyeGit("rozetler")} className={`min-h-12 border-b-2 text-sm font-semibold ${aktifSekme === "rozetler" ? "border-blue-400 text-blue-300" : "border-transparent text-slate-500"}`}>Rozetler</button>
      </div>
      <div className="min-w-0 w-full max-w-full">
        <section role="tabpanel" hidden={aktifSekme !== "anlatimlar"} className="min-w-0 w-full divide-y divide-white/10">
          {anlatimlar.length ? anlatimlar.map((anlatim) => <Link key={anlatim.id} href={`/sorular?anlatim=${anlatim.id}#anlatim-${anlatim.id}`} className="block min-w-0 py-4 hover:bg-white/[0.03]"><p className="text-xs text-slate-500">{tarihYaz(anlatim.olusturma_tarihi)}</p><p className="mt-2 break-words whitespace-pre-wrap text-sm leading-6 text-slate-200">{anlatim.icerik}</p></Link>) : <p className="py-10 text-center text-sm text-slate-500">Henüz anlatım paylaşılmamış.</p>}
          {aktifSekme === "anlatimlar" && anlatimDahaVar && <div ref={anlatimSonuRef} role="status" className="py-4 text-center text-sm text-slate-400">{sayfaYukleniyor ? "20 anlatım daha yükleniyor…" : "Aşağı kaydırdıkça devamı yüklenir."}</div>}
        </section>
        <section role="tabpanel" hidden={aktifSekme !== "sorular"} className="min-w-0 w-full divide-y divide-white/10">
          {sorular.length ? <ul className="flex flex-col gap-3 py-3">{sorular.map((soru) => (
            <li key={soru.id} className="min-w-0">
              <Link href={`/sorular?soru=${soru.id}#soru-${soru.id}`} className="question-card block min-w-0 transition hover:-translate-y-0.5">
                <div className="question-card__surface">
                  <div className="question-card__prompt" style={soruArkaPlanStili(soru.soru_sablonu)}>
                    <div className="question-card__prompt-content">
                      <p className="question-card__meta line-clamp-1 break-words text-xs font-semibold">{soru.ders} · {soru.konu} · {tarihYaz(soru.olusturma_tarihi)}</p>
                      <h2 className="mt-2 line-clamp-2 break-words font-semibold leading-snug">{soru.baslik}</h2>
                      {soru.aciklama && <p className="mt-2 line-clamp-2 break-words whitespace-pre-wrap text-sm leading-6 text-slate-300">{soru.aciklama}</p>}
                    </div>
                  </div>
                </div>
              </Link>
            </li>
          ))}</ul> : <p className="py-10 text-center text-sm text-slate-500">Henüz soru paylaşılmamış.</p>}
          {aktifSekme === "sorular" && soruDahaVar && <div ref={soruSonuRef} role="status" className="py-4 text-center text-sm text-slate-400">{sayfaYukleniyor ? "20 soru daha yükleniyor…" : "Aşağı kaydırdıkça devamı yüklenir."}</div>}
        </section>
        <section role="tabpanel" aria-label="Rozetler" hidden={aktifSekme !== "rozetler"} className="min-w-0 w-full">
          <RozetlerBolumu itibar={itibar} kendiProfilim={benimProfilim} />
        </section>
      </div>
      {sayfaHatasi && aktifSekme !== "rozetler" && <div role="alert" className="mt-3 text-center text-sm text-rose-300">
        <p>{sayfaHatasi}</p>
        <button type="button" onClick={() => void profilSayfasiGetir(aktifSekme)} className="mt-2 min-h-10 underline underline-offset-4">Tekrar dene</button>
      </div>}
      </>}
      {hata && <p role="alert" className="mt-4 text-sm text-rose-300">{hata}</p>}
      {qrAcik && <div role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setQrAcik(false); }} className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4">
        <section role="dialog" aria-modal="true" aria-labelledby="profil-qr-baslik" className="w-full max-w-sm rounded-3xl border border-white/10 bg-slate-900 p-6 text-center shadow-2xl">
          <h2 id="profil-qr-baslik" className="text-xl font-bold">Profilini paylaş</h2>
          <p className="mt-2 text-sm text-slate-400">Bu QR kodu taratarak profiline ulaşabilirler.</p>
          <div className="mx-auto mt-5 inline-flex rounded-2xl bg-slate-900 p-4"><QRCodeSVG value={profilUrl} size={220} level="M" includeMargin /></div>
          <p className="mt-4 truncate text-xs text-slate-500">@{profil.takma_ad}</p>
          <button onClick={() => setQrAcik(false)} className="mt-5 min-h-11 w-full rounded-xl bg-blue-600 font-semibold text-on-accent">Kapat</button>
        </section>
      </div>}
    </>}
  </main>;
}

function RozetlerBolumu({ itibar, kendiProfilim }: { itibar: AnlatimItibari | null; kendiProfilim: boolean }) {
  const seviye = itibar?.rozet ? ROZETLER.indexOf(itibar.rozet) + 1 : 0;
  const askidakiSeviye = itibar?.askidaki_rozet ? ROZETLER.indexOf(itibar.askidaki_rozet) + 1 : 0;
  const sonraki = ROZET_BILGI[seviye];
  const ilerleme = (deger: number, hedef: number) => Math.min(100, Math.round((deger / hedef) * 100));

  return (
    <section aria-labelledby="rozetler-baslik" className="py-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="rozetler-baslik" className="sr-only">Rozetler</h2><p className="font-semibold">Anlatım itibarı</p>
          <p className="mt-0.5 text-xs text-slate-400">{seviye} / {ROZET_BILGI.length} rozet kazanıldı</p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-bold leading-none">{itibar ? `%${itibar.guven_yuzdesi}` : "–"}</p>
          <p className="mt-1 text-xs text-slate-400">itibar</p>
        </div>
      </div>

      {itibar?.olumsuz_rozet && (
        <p role="status" className="mt-3 rounded-xl border border-amber-300/30 bg-amber-300/10 px-3 py-2 text-sm text-amber-200">{itibar.olumsuz_rozet}: son anlatımların düşük değerlendirme alıyor.</p>
      )}
      {itibar?.askidaki_rozet && (
        <p role="status" className="mt-3 rounded-xl border border-rose-300/30 bg-rose-300/10 px-3 py-2 text-sm leading-5 text-rose-200">
          <strong>{itibar.askidaki_rozet}</strong> rozeti{kendiProfilim ? "n" : ""} son 60 gündeki anlatımlar{kendiProfilim ? "ın" : ""} nedeniyle askıya alındı.
          {kendiProfilim && " Yeni anlatımların faydalı bulundukça kendiliğinden geri gelir."}
        </p>
      )}

      <ol aria-label="Rozet listesi" className="mt-4 grid grid-cols-5 gap-x-1 gap-y-3">
        {ROZET_BILGI.map((r, i) => {
          const kazanildi = i < seviye;
          const askida = !kazanildi && i < askidakiSeviye;
          return (
            <li key={r.ad} className="flex flex-col items-center text-center" title={kazanildi ? `${r.ad}: kazanıldı` : askida ? `${r.ad}: askıda` : `${r.ad}: ${r.anlatim} anlatım, ${r.oy} değerlendirme, %${r.guven} güven`}>
              <RozetGorseli seviye={i + 1} durum={kazanildi ? "kazanildi" : askida ? "askida" : "kilitli"} boyut={52} />
              <span className={`mt-1.5 text-[11px] leading-tight ${kazanildi ? "font-semibold text-slate-100" : "text-slate-400"}`}>{r.ad}</span>
              <span className="sr-only">{kazanildi ? "kazanıldı" : askida ? "askıda" : "henüz kazanılmadı"}</span>
            </li>
          );
        })}
      </ol>

      {sonraki && (
        <div className="mt-4 rounded-xl bg-white/5 p-3">
          <p className="flex items-center gap-2 text-sm font-semibold"><RozetGorseli seviye={seviye + 1} durum="kilitli" boyut={28} /> Sonraki rozet: {sonraki.ad}</p>
          <div className="mt-2 grid gap-2 text-xs text-slate-300">
            {[
              ["Anlatım", itibar?.anlatim_sayisi ?? 0, sonraki.anlatim, ""],
              ["Değerlendirme", itibar?.oy_sayisi ?? 0, sonraki.oy, ""],
              ["İtibar", itibar?.guven_yuzdesi ?? 0, sonraki.guven, "%"],
            ].map(([etiket, deger, hedef, on]) => (
              <div key={etiket as string}>
                <div className="flex justify-between"><span>{etiket}</span><span>{on}{Math.min(deger as number, hedef as number)} / {on}{hedef}</span></div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-cyan-300" style={{ width: `${ilerleme(deger as number, hedef as number)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      <p className="mt-3 text-xs leading-5 text-slate-400">
        Rozetler kalıcı değildir: faydalı oylar itibarı artırır, “yeterince faydalı değil” ve “yanlış bilgi” oyları düşürür. Yeni anlatımlar eskilerden daha çok etkiler; son 60 günde kötü değerlendirme alan anlatımlar rozeti askıya alabilir.
      </p>
    </section>
  );
}
