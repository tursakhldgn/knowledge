"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { supabase } from "@/lib/supabase";

type Profil = { kullanici_id: string; takma_ad: string | null; avatar_url: string | null; biyografi?: string | null; ad?: string | null };
type Soru = { id: string; ders: string; konu: string; baslik: string; aciklama: string | null; olusturma_tarihi: string };
type Anlatim = { id: string; soru_id: string; icerik: string; olusturma_tarihi: string };
type AnlatimItibari = { anlatim_sayisi: number; oy_sayisi: number; faydali_sayisi: number; yetersiz_sayisi: number; yanlis_sayisi: number; guven_yuzdesi: number; rozet: string | null; olumsuz_rozet: string | null };
const ROZETLER = ["Yardımsever", "Katkıcı", "Açıklayıcı", "Öğretici", "Güvenilir", "Usta Anlatıcı", "Uzman", "Rehber", "Üstat", "Bilge"];

export default function ProfilKatkilari({ kullaniciId }: { kullaniciId: string }) {
  const router = useRouter();
  const [benimId, setBenimId] = useState("");
  const [profil, setProfil] = useState<Profil | null>(null);
  const [sorular, setSorular] = useState<Soru[]>([]);
  const [anlatimlar, setAnlatimlar] = useState<Anlatim[]>([]);
  const [soruToplami, setSoruToplami] = useState(0);
  const [anlatimToplami, setAnlatimToplami] = useState(0);
  const [takipciSayisi, setTakipciSayisi] = useState(0);
  const [takipEdilenSayisi, setTakipEdilenSayisi] = useState(0);
  const [itibar, setItibar] = useState<AnlatimItibari | null>(null);
  const [takipEdiyor, setTakipEdiyor] = useState(false);
  const [takipIslemi, setTakipIslemi] = useState(false);
  const [qrAcik, setQrAcik] = useState(false);
  const [aktifSekme, setAktifSekme] = useState<"anlatimlar" | "sorular">("anlatimlar");
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hata, setHata] = useState("");
  const icerikRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let aktif = true;
    async function getir() {
      const { data: oturum } = await supabase.auth.getUser();
      if (!oturum.user) { router.replace("/giris"); return; }
      const uid = oturum.user.id;
      setBenimId(uid);
      const [profilSonucu, soruSonucu, anlatimSonucu, takipciler, takipEdilenler, benimTakibim, itibarSonucu] = await Promise.all([
        supabase.from("profil_kartlari").select("kullanici_id, takma_ad, avatar_url, biyografi, ad").eq("kullanici_id", kullaniciId).maybeSingle(),
        supabase.from("sorular").select("id, ders, konu, baslik, aciklama, olusturma_tarihi", { count: "exact" }).eq("kullanici_id", kullaniciId).order("olusturma_tarihi", { ascending: false }).limit(100),
        supabase.from("anlatimlar").select("id, soru_id, icerik, olusturma_tarihi", { count: "exact" }).eq("kullanici_id", kullaniciId).order("olusturma_tarihi", { ascending: false }).limit(100),
        supabase.from("profil_takipleri").select("takip_eden_id", { count: "exact", head: true }).eq("takip_edilen_id", kullaniciId),
        supabase.from("profil_takipleri").select("takip_edilen_id", { count: "exact", head: true }).eq("takip_eden_id", kullaniciId),
        supabase.from("profil_takipleri").select("takip_eden_id").eq("takip_eden_id", uid).eq("takip_edilen_id", kullaniciId).maybeSingle(),
        supabase.from("profil_anlatim_itibari").select("anlatim_sayisi, oy_sayisi, faydali_sayisi, yetersiz_sayisi, yanlis_sayisi, guven_yuzdesi, rozet, olumsuz_rozet").eq("kullanici_id", kullaniciId).maybeSingle(),
      ]);
      if (!aktif) return;
      if (profilSonucu.error || soruSonucu.error || anlatimSonucu.error) { setHata("Profil yüklenemedi. Gerekli veritabanı migration'larının çalıştırıldığını kontrol et."); setYukleniyor(false); return; }
      if (!profilSonucu.data) { setHata("Bu kullanıcı profili bulunamadı."); setYukleniyor(false); return; }
      setProfil(profilSonucu.data as Profil);
      setSorular((soruSonucu.data ?? []) as Soru[]);
      setAnlatimlar((anlatimSonucu.data ?? []) as Anlatim[]);
      setSoruToplami(soruSonucu.count ?? 0);
      setAnlatimToplami(anlatimSonucu.count ?? 0);
      setTakipciSayisi(takipciler.count ?? 0);
      setTakipEdilenSayisi(takipEdilenler.count ?? 0);
      setTakipEdiyor(!!benimTakibim.data);
      if (!itibarSonucu.error && itibarSonucu.data) setItibar(itibarSonucu.data as AnlatimItibari);
      setYukleniyor(false);
    }
    void getir();
    return () => { aktif = false; };
  }, [kullaniciId, router]);

  async function takipDegistir() {
    if (!benimId || benimId === kullaniciId || takipIslemi) return;
    setTakipIslemi(true);
    const onceki = takipEdiyor;
    setTakipEdiyor(!onceki);
    setTakipciSayisi((n) => n + (onceki ? -1 : 1));
    const sonuc = onceki
      ? await supabase.from("profil_takipleri").delete().eq("takip_eden_id", benimId).eq("takip_edilen_id", kullaniciId)
      : await supabase.from("profil_takipleri").insert({ takip_eden_id: benimId, takip_edilen_id: kullaniciId });
    if (sonuc.error) { setTakipEdiyor(onceki); setTakipciSayisi((n) => n + (onceki ? 1 : -1)); setHata("Takip işlemi kaydedilemedi. Migration'ın uygulanmış olduğunu kontrol et."); }
    setTakipIslemi(false);
  }

  const profilUrl = typeof window === "undefined" ? "" : `${window.location.origin}/profil/${kullaniciId}`;

  function sekmeyeGit(sekme: "anlatimlar" | "sorular") {
    setAktifSekme(sekme);
    const alan = icerikRef.current;
    if (alan) alan.scrollTo({ left: sekme === "anlatimlar" ? 0 : alan.clientWidth, behavior: "smooth" });
  }

  const tarihYaz = (tarih: string) => new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium" }).format(new Date(tarih));
  const benimProfilim = benimId === kullaniciId;

  return <main data-app-theme="light" className="mx-auto min-h-dvh w-full max-w-2xl px-4 pt-4 pb-28 text-slate-100 sm:px-6">
    {yukleniyor ? <p className="py-16 text-center text-slate-400">Profil yükleniyor…</p> : hata && !profil ? <p role="alert" className="rounded-2xl border border-rose-300/20 bg-rose-300/10 p-5 text-rose-200">{hata}</p> : profil && <>
      <header className="flex items-center gap-5 py-5 sm:gap-10">
        <span className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-blue-500 bg-slate-800 text-3xl font-bold text-white sm:h-32 sm:w-32">
          {profil.avatar_url ? <img src={profil.avatar_url} alt={`${profil.takma_ad ?? "Kullanıcı"} profil fotoğrafı`} className="h-full w-full object-cover" /> : profil.takma_ad?.[0]?.toLocaleUpperCase("tr-TR") ?? "?"}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-3"><h1 className="truncate text-xl font-semibold">{profil.ad || "İsimsiz"}</h1>{benimProfilim && <span className="rounded-full bg-white/5 px-3 py-1 text-xs text-slate-400">Profilim</span>}</div>
          <div className="mt-4 flex justify-between gap-2 text-center text-xs sm:max-w-md sm:justify-start sm:gap-8 sm:text-sm">
            <span><strong className="block text-base text-white sm:inline">{anlatimToplami}</strong><span className="sm:ml-1">anlatım</span></span>
            <span><strong className="block text-base text-white sm:inline">{takipciSayisi}</strong><span className="sm:ml-1">takipçi</span></span>
            <span><strong className="block text-base text-white sm:inline">{takipEdilenSayisi}</strong><span className="sm:ml-1">takip</span></span>
          </div>
        </div>
      </header>

      <section className="pb-5">
        {profil.biyografi && <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-300">{profil.biyografi}</p>}
        <p className="mt-2 text-xs text-slate-500">{soruToplami} soru · Topluluğa katkıları</p>
      </section>
      <section aria-labelledby="itibar-baslik" className="mb-5 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><h2 id="itibar-baslik" className="font-semibold">Anlatım itibarı</h2><p className="mt-1 text-xs text-slate-400">Rozetler oy sayısı, anlatım sayısı ve örneklem güveniyle kazanılır.</p></div>
          {itibar?.rozet && <span className="rounded-full border border-cyan-300/30 bg-cyan-300/10 px-3 py-1.5 text-sm font-semibold text-cyan-100">✦ {itibar.rozet}</span>}
          {itibar?.olumsuz_rozet && <span className="rounded-full border border-amber-300/30 bg-amber-300/10 px-3 py-1.5 text-sm font-semibold text-amber-100">⚑ {itibar.olumsuz_rozet}</span>}
        </div>
        {itibar ? <><div className="mt-4 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4"><span className="rounded-lg bg-white/5 p-2">Anlatım <strong className="block text-sm">{itibar.anlatim_sayisi}</strong></span><span className="rounded-lg bg-white/5 p-2">Değerlendirme <strong className="block text-sm">{itibar.oy_sayisi}</strong></span><span className="rounded-lg bg-white/5 p-2">Faydalı <strong className="block text-sm">{itibar.faydali_sayisi}</strong></span><span className="rounded-lg bg-white/5 p-2">Güven göstergesi <strong className="block text-sm">%{itibar.guven_yuzdesi}</strong></span></div>
          <ol aria-label="Anlatım rozetleri" className="mt-3 flex flex-wrap gap-2">{ROZETLER.map((rozet) => { const kazanildi = ROZETLER.indexOf(itibar.rozet ?? "") >= ROZETLER.indexOf(rozet); return <li key={rozet} title={kazanildi ? "Kazanıldı" : "Henüz kazanılmadı"} className={`rounded-full border px-2.5 py-1 text-xs ${kazanildi ? "border-cyan-300/30 bg-cyan-300/10 text-cyan-100" : "border-white/10 text-slate-500"}`}>{kazanildi ? "✓ " : "· "}{rozet}</li>; })}</ol>
          <p className="mt-3 text-xs leading-5 text-slate-500">Faydalı oy güveni artırır; “yeterince faydalı değil” ve “yanlış bilgi” puanı düşürür. Rozet için en az örneklem koşulu aranır. Bilge rozeti 150 anlatım, 1.500 değerlendirme ve en az %90 güven alt sınırı gerektirir.</p>
        </> : <p className="mt-3 text-sm text-slate-400">Henüz rozet için yeterli değerlendirme yok. İlk rozet için 1 anlatım, 3 oy ve en az %50 güven gerekir.</p>}
      </section>
      <div className="grid grid-cols-2 gap-2 pb-5">
        {benimProfilim ? <>
          <Link href="/profil/duzenle" className="flex min-h-10 items-center justify-center rounded-lg bg-blue-600 px-3 text-sm font-semibold text-on-accent">Düzenle</Link>
          <button onClick={() => setQrAcik(true)} className="min-h-10 rounded-lg bg-white/10 px-3 text-sm font-semibold text-white">Profili paylaş</button>
        </> : <>
          <button disabled={takipIslemi} onClick={() => void takipDegistir()} className={`min-h-10 rounded-lg px-3 text-sm font-semibold ${takipEdiyor ? "bg-white/10 text-on-accent" : "bg-blue-600 text-on-accent"}`}>{takipEdiyor ? "Takip ediliyor" : "Takip et"}</button>
          <Link href={`/mesajlar?kullanici=${profil.kullanici_id}`} className="flex min-h-10 items-center justify-center rounded-lg bg-white/10 px-3 text-sm font-semibold text-white">Mesaj</Link>
        </>}
      </div>

      <div role="tablist" aria-label="Profil içerikleri" className="grid grid-cols-2 border-y border-white/10">
        <button role="tab" aria-selected={aktifSekme === "anlatimlar"} onClick={() => sekmeyeGit("anlatimlar")} className={`min-h-12 border-b-2 text-sm font-semibold ${aktifSekme === "anlatimlar" ? "border-blue-400 text-blue-300" : "border-transparent text-slate-500"}`}>Anlatımlar</button>
        <button role="tab" aria-selected={aktifSekme === "sorular"} onClick={() => sekmeyeGit("sorular")} className={`min-h-12 border-b-2 text-sm font-semibold ${aktifSekme === "sorular" ? "border-blue-400 text-blue-300" : "border-transparent text-slate-500"}`}>Sorular</button>
      </div>
      <div ref={icerikRef} onScroll={(e) => { const el=e.currentTarget; setAktifSekme(el.scrollLeft >= el.clientWidth / 2 ? "sorular" : "anlatimlar"); }} className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <section role="tabpanel" className="w-full shrink-0 snap-center divide-y divide-white/10">
          {anlatimlar.length ? anlatimlar.map((anlatim) => <Link key={anlatim.id} href={`/sorular?anlatim=${anlatim.id}#anlatim-${anlatim.id}`} className="block py-4 hover:bg-white/[0.03]"><p className="text-xs text-slate-500">{tarihYaz(anlatim.olusturma_tarihi)}</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-200">{anlatim.icerik}</p></Link>) : <p className="py-10 text-center text-sm text-slate-500">Henüz anlatım paylaşılmamış.</p>}
        </section>
        <section role="tabpanel" className="w-full shrink-0 snap-center divide-y divide-white/10">
          {sorular.length ? sorular.map((soru) => <Link key={soru.id} href={`/sorular?soru=${soru.id}#soru-${soru.id}`} className="block py-4 hover:bg-white/[0.03]"><p className="text-xs text-blue-300">{soru.ders} · {soru.konu} · {tarihYaz(soru.olusturma_tarihi)}</p><h2 className="mt-2 font-semibold">{soru.baslik}</h2>{soru.aciklama && <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-slate-400">{soru.aciklama}</p>}</Link>) : <p className="py-10 text-center text-sm text-slate-500">Henüz soru paylaşılmamış.</p>}
        </section>
      </div>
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
