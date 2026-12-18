"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { FiArrowRight, FiAward, FiCheck, FiHeart, FiImage, FiX } from "react-icons/fi";
import ProfilGorseli from "@/components/ProfilGorseli";
import { AYLIK_UCRET, PROFIL_RENKLERI, useYetkilerDurumu } from "@/lib/abonelik";
import { SORU_SABLONLARI } from "@/lib/soru-sablonlari";
import { supabase } from "@/lib/supabase";

const UCRETSIZ = ["Soru sor, anlatım yaz ve mesajlaş", "Kütüphanem ve ZIP yedek", "KAI Koç ve “KAI ile İncele”"];
const DESTEKCI = [
  "Konu ve gelişim analizi",
  "Pomodoro görünümü: halka rengi, hazır şablonlar ve kendi çıkartmaların",
  "Destekçi rozeti ve profil rengi",
  "Kendi görselinle profil çerçevesi",
  "Sorular için 6 arka plan şablonu",
  "Kütüphaneyi klasörlere göre toplu indirme",
];
const CERCEVE_MAX_BOYUTU = 1024 * 1024;

async function cerceveyiIsle(file: File): Promise<File> {
  if (!["image/png", "image/webp"].includes(file.type)) {
    throw new Error("Şeffaf PNG veya WebP formatında kare bir çerçeve görseli seç.");
  }
  if (file.size > 8 * CERCEVE_MAX_BOYUTU) {
    throw new Error("Görsel 8 MB'dan küçük olmalı.");
  }

  const kaynak = URL.createObjectURL(file);
  try {
    const image = new window.Image();
    image.src = kaynak;
    await image.decode();
    if (Math.abs(image.naturalWidth - image.naturalHeight) > Math.max(image.naturalWidth, image.naturalHeight) * 0.1) {
      throw new Error("Çerçeve görseli kare olmalı.");
    }

    const boyut = Math.min(640, image.naturalWidth, image.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = boyut;
    canvas.height = boyut;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("Görsel işlenemedi. Başka bir dosya dene.");
    context.drawImage(image, 0, 0, boyut, boyut);
    const pikseller = context.getImageData(0, 0, boyut, boyut).data;
    let saydam = false;
    for (let i = 3; i < pikseller.length; i += 4) {
      if (pikseller[i] < 250) { saydam = true; break; }
    }
    if (!saydam) throw new Error("Fotoğrafın görünmesi için çerçeve görselinde şeffaf alan olmalı.");

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.88));
    if (!blob) throw new Error("Görsel WebP biçimine dönüştürülemedi.");
    if (blob.size > CERCEVE_MAX_BOYUTU) throw new Error("İşlenmiş çerçeve 1 MB sınırını aştı. Daha sade bir görsel dene.");
    return new File([blob], "cerceve.webp", { type: "image/webp", lastModified: Date.now() });
  } catch (error) {
    if (error instanceof Error && (error.message.includes("olmalı") || error.message.includes("şeffaf") || error.message.includes("sınırını"))) throw error;
    throw new Error("Görsel açılamadı. Şeffaf PNG veya WebP dosyası dene.");
  } finally {
    URL.revokeObjectURL(kaynak);
  }
}

function MaddeListesi({ maddeler, renk = "text-cyan-200" }: { maddeler: string[]; renk?: string }) {
  return (
    <ul className="mt-5 grid gap-3 text-sm text-slate-200 sm:grid-cols-2">
      {maddeler.map((madde) => <li key={madde} className="flex items-start gap-2.5">
        <FiCheck aria-hidden="true" className={`mt-0.5 h-4 w-4 shrink-0 ${renk}`} />
        <span className="leading-5">{madde}</span>
      </li>)}
    </ul>
  );
}

export default function Abonelik() {
  const { yetkiler, hata: yetkiHatasi } = useYetkilerDurumu();
  const [userId, setUserId] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [renk, setRenk] = useState("");
  const [cerceveYolu, setCerceveYolu] = useState<string | null>(null);
  const [cerceveOnizleme, setCerceveOnizleme] = useState<string | null>(null);
  const [mesaj, setMesaj] = useState("");
  const [mesajRolu, setMesajRolu] = useState<"alert" | "status">("alert");
  const [cerceveYukleniyor, setCerceveYukleniyor] = useState(false);
  const [profilYukleniyor, setProfilYukleniyor] = useState(true);
  const dosyaGirdisi = useRef<HTMLInputElement>(null);
  const yetkilerYukleniyor = yetkiler === null && !yetkiHatasi;
  const destekci = !!yetkiler?.includes("profil_cercevesi") && !!yetkiler?.includes("soru_sablonlari");
  const renkYetkisi = !!yetkiler?.includes("profil_rengi");

  useEffect(() => {
    let etkin = true;
    void (async () => {
      const { data: oturum, error: oturumHatasi } = await supabase.auth.getUser();
      if (oturumHatasi) {
        if (etkin) { setMesaj("Oturum bilgisi alınamadı. Sayfayı yenileyip tekrar dene."); setProfilYukleniyor(false); }
        return;
      }
      if (!oturum.user) {
        if (etkin) { setMesaj("Özelleştirme ayarlarını yönetmek için giriş yapmalısın."); setMesajRolu("status"); setProfilYukleniyor(false); }
        return;
      }
      const uid = oturum.user.id;
      const [sus, profil] = await Promise.all([
        supabase.from("profil_susleri").select("renk, cerceve_yolu").maybeSingle(),
        supabase.from("profiller").select("avatar_url").eq("kullanici_id", uid).maybeSingle(),
      ]);
      if (!etkin) return;
      if (sus.error || profil.error) {
        setMesaj("Profil özelleştirmeleri yüklenemedi. Sayfayı yenileyip tekrar dene.");
      } else {
        setUserId(uid);
        setRenk(sus.data?.renk ?? "");
        setCerceveYolu(sus.data?.cerceve_yolu ?? null);
        setAvatarUrl(profil.data?.avatar_url ?? null);
      }
      setProfilYukleniyor(false);
    })();
    return () => { etkin = false; };
  }, []);

  useEffect(() => () => {
    if (cerceveOnizleme) URL.revokeObjectURL(cerceveOnizleme);
  }, [cerceveOnizleme]);

  async function renkSec(yeni: string) {
    setMesaj("");
    const { error } = await supabase.from("profil_susleri").upsert({ renk: yeni }, { onConflict: "kullanici_id" });
    if (error) setMesaj("Profil rengi kaydedilemedi. Tekrar dene.");
    else setRenk(yeni);
  }

  async function cerceveSec(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!userId || !destekci) { setMesaj("Çerçeve yüklemek için aktif Destekçi üyeliği gerekli."); return; }
    setCerceveYukleniyor(true);
    setMesaj("");
    let yuklenenYol = "";
    try {
      const islenmis = await cerceveyiIsle(file);
      const oncekiYol = cerceveYolu;
      yuklenenYol = `${userId}/${Date.now()}-${crypto.randomUUID()}.webp`;
      const { error: yuklemeHatasi } = await supabase.storage
        .from("profil-cerceveleri")
        .upload(yuklenenYol, islenmis, { contentType: "image/webp", upsert: false });
      if (yuklemeHatasi) throw new Error("Çerçeve yüklenemedi. Tekrar dene.");

      const { error: kaydetmeHatasi } = await supabase.from("profil_susleri")
        .upsert({ renk: renk || "mavi", cerceve_yolu: yuklenenYol }, { onConflict: "kullanici_id" });
      if (kaydetmeHatasi) {
        await supabase.storage.from("profil-cerceveleri").remove([yuklenenYol]);
        yuklenenYol = "";
        throw new Error("Çerçeve profiline kaydedilemedi. Tekrar dene.");
      }
      setCerceveYolu(yuklenenYol);
      setCerceveOnizleme((onceki) => { if (onceki) URL.revokeObjectURL(onceki); return null; });
      if (oncekiYol) {
        const { error } = await supabase.storage.from("profil-cerceveleri").remove([oncekiYol]);
        if (error) setMesaj("Yeni çerçeven kaydedildi; eski görsel temizlenemedi.");
      }
    } catch (error) {
      setMesaj(error instanceof Error ? error.message : "Çerçeve kaydedilemedi.");
    } finally {
      setCerceveYukleniyor(false);
    }
  }

  async function cerceveyiKaldir() {
    if (!cerceveYolu || !userId || cerceveYukleniyor) return;
    setCerceveYukleniyor(true);
    setMesaj("");
    const oncekiYol = cerceveYolu;
    const { error: kaydetmeHatasi } = await supabase.from("profil_susleri")
      .update({ cerceve_yolu: null }).eq("kullanici_id", userId);
    if (kaydetmeHatasi) {
      setMesaj("Çerçeve kaldırılamadı. Tekrar dene.");
      setCerceveYukleniyor(false);
      return;
    }
    setCerceveYolu(null);
    const { error } = await supabase.storage.from("profil-cerceveleri").remove([oncekiYol]);
    setMesaj(error ? "Çerçeve profilden kaldırıldı; eski dosya temizlenemedi." : "Profil çerçeven kaldırıldı.");
    setCerceveYukleniyor(false);
  }

  return (
    <main data-app-theme="light" className="relative mx-auto min-h-dvh w-full max-w-5xl overflow-hidden px-4 py-6 pb-32 text-slate-100 sm:px-6 sm:py-10">
      <div aria-hidden="true" className="pointer-events-none absolute -top-32 left-1/2 h-80 w-[42rem] -translate-x-1/2 rounded-full bg-cyan-400/10 blur-3xl" />

      <header className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-gradient-to-br from-[#101827] via-[#17334b] to-[#352544] p-6 shadow-2xl shadow-cyan-950/20 sm:p-10">
        <div aria-hidden="true" className="absolute -right-10 -top-14 h-52 w-52 rounded-full border-[28px] border-cyan-200/10" />
        <div aria-hidden="true" className="absolute -bottom-20 right-28 h-48 w-48 rounded-full border border-fuchsia-200/15" />
        <div className="relative grid gap-8 md:grid-cols-[1fr_auto] md:items-center">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#cffafe]/20 bg-[#cffafe]/10 px-3 py-1.5 text-xs font-semibold tracking-wide text-[#cffafe]"><FiHeart aria-hidden="true" /> Knowledge topluluğuna destek</p>
            <h1 className="mt-5 text-3xl font-bold leading-tight tracking-tight text-[#f8fafc] sm:text-5xl">Daha özgün görün.<br /><span className="bg-gradient-to-r from-[#a5f3fc] via-[#bae6fd] to-[#f0abfc] bg-clip-text text-transparent">Daha fazlasını keşfet.</span></h1>
            <p className="mt-4 max-w-xl text-sm leading-6 text-[#cbd5e1] sm:text-base">Destekçi olarak topluluğun gelişmesine katkı sunarken profilini ve sorularını sana özel hale getir.</p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <span className="rounded-full border border-[#fef3c7]/20 bg-[#fef3c7]/10 px-3 py-1.5 text-xs font-semibold text-[#fef3c7]">Tek destekçi paketi</span>
              <span className="text-xs text-[#cbd5e1]">Temel özellikler herkes için ücretsiz kalır.</span>
            </div>
          </div>
          <div className="relative rounded-3xl border border-white/15 bg-[#0b1120]/70 p-5 text-center backdrop-blur sm:min-w-56">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#cbd5e1]">Destekçi</p>
          <p className="mt-2 text-4xl font-black tracking-tight text-[#ffffff]">{AYLIK_UCRET}</p>
          <p className="mt-1 text-sm text-[#cbd5e1]">aylık</p>
            <div className="my-4 h-px bg-white/10" />
            {yetkilerYukleniyor
              ? <p role="status" className="text-sm text-[#cbd5e1]">Üyelik bilgisi kontrol ediliyor…</p>
              : yetkiHatasi
                ? <p role="alert" className="text-sm text-[#fecdd3]">{yetkiHatasi}</p>
                : destekci
                  ? <p className="inline-flex items-center gap-2 text-sm font-semibold text-[#a7f3d0]"><FiCheck aria-hidden="true" /> Destekçi üyeliğin aktif</p>
                  : <button type="button" disabled className="min-h-11 w-full rounded-xl bg-[#334155] px-4 text-sm font-semibold text-[#e2e8f0]">Ödeme yakında açılacak</button>}
          </div>
        </div>
      </header>

      {mesaj && <p role={mesajRolu} className={`relative mt-5 rounded-2xl border p-4 text-sm ${mesajRolu === "alert" ? "border-amber-200/20 bg-amber-200/10 text-amber-100" : "border-cyan-200/20 bg-cyan-100/60 text-[#1e293b]"}`}>{mesaj}</p>}
      {!userId && !profilYukleniyor && mesajRolu === "status" && <Link href="/giris" className="relative mt-2 inline-flex items-center gap-1 text-sm font-semibold text-cyan-700 underline">Giriş yap <FiArrowRight aria-hidden="true" /></Link>}

      <section className="relative mt-7 grid gap-4 md:grid-cols-2">
        <article className="rounded-3xl border border-white/10 bg-slate-900/80 p-6 sm:p-7">
          <div className="flex items-center justify-between gap-4">
            <div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">Herkes için</p><h2 className="mt-2 text-2xl font-bold">Ücretsiz</h2></div>
            <span className="rounded-full bg-white/5 px-3 py-1.5 text-sm font-semibold text-slate-300">0 TL</span>
          </div>
          <p className="mt-3 text-sm leading-6 text-slate-400">Öğrenmek ve topluluğa katılmak için ihtiyaç duyduğun temel araçlar.</p>
          <MaddeListesi maddeler={UCRETSIZ} renk="text-slate-300" />
        </article>

        <article className="relative overflow-hidden rounded-3xl border border-[#b8c5ff] bg-gradient-to-br from-[#e0f7ff] via-[#e9edff] to-[#f9e8ff] p-6 shadow-xl shadow-indigo-950/10 sm:p-7">
          <div aria-hidden="true" className="absolute -right-16 -top-20 h-52 w-52 rounded-full bg-[#a5b4fc]/25 blur-2xl" />
          <div className="relative flex items-center justify-between gap-4">
            <div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#4f46e5]">Topluluğa güç ver</p><h2 className="mt-2 text-2xl font-bold text-slate-900">Destekçi</h2></div>
            <FiAward aria-hidden="true" className="h-8 w-8 text-[#d97706]" />
          </div>
          <p className="relative mt-3 text-sm leading-6 text-slate-700">Ek avantajlar açılır; sorular, anlatımlar ve temel araçlar herkese açık kalır.</p>
          <div className="relative"><MaddeListesi maddeler={DESTEKCI} /></div>
          {!destekci && !yetkilerYukleniyor && <p className="relative mt-5 rounded-2xl border border-amber-200/15 bg-amber-100/5 p-3 text-xs leading-5 text-amber-100/90">Otomatik ödeme henüz etkin değil. Destekçi üyeliği şimdilik yönetici tarafından tanımlanıyor.</p>}
        </article>
      </section>

      {destekci && (
        <section className="relative mt-7 grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
          <article className="rounded-3xl border border-white/10 bg-slate-900/80 p-6 sm:p-7">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-fuchsia-300/10 text-fuchsia-200"><FiImage aria-hidden="true" className="h-5 w-5" /></span>
              <div><p className="text-xs font-semibold uppercase tracking-wider text-fuchsia-200">Kişisel dokunuş</p><h2 className="mt-1 text-xl font-bold">Profil çerçeven</h2></div>
            </div>
            <p className="mt-3 text-sm leading-6 text-slate-400">Şeffaf PNG veya WebP görselini profil fotoğrafının çevresinde göster. Görsel kare olmalı ve 1 MB altında saklanır.</p>
            <div className="mt-6 flex items-center gap-4 rounded-2xl border border-white/10 bg-slate-950/45 p-4">
              <ProfilGorseli avatarUrl={avatarUrl} cerceveYolu={cerceveOnizleme ? null : cerceveYolu} cerceveUrl={cerceveOnizleme} ad="Profilim" boyut="h-20 w-20" sizes="80px" avatarCercevesi="border-2 border-cyan-200 bg-slate-800 text-xl text-white" />
              <div className="min-w-0">
                <p className="font-semibold">Canlı ön izleme</p>
                <p className="mt-1 text-xs leading-5 text-slate-400">Çerçeven akışta ve profil sayfanda görünür.</p>
              </div>
            </div>
            <input ref={dosyaGirdisi} type="file" accept="image/png,image/webp" className="sr-only" aria-label="Şeffaf profil çerçevesi seç" onChange={(event) => void cerceveSec(event)} />
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" disabled={cerceveYukleniyor || profilYukleniyor} onClick={() => dosyaGirdisi.current?.click()} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#a5f3fc] to-[#bae6fd] px-4 text-sm font-bold text-[#102033] transition hover:brightness-105 disabled:opacity-50">
                <FiImage aria-hidden="true" />{cerceveYukleniyor ? "İşleniyor…" : cerceveYolu ? "Görseli değiştir" : "Çerçeve görseli yükle"}
              </button>
              {cerceveYolu && <button type="button" disabled={cerceveYukleniyor} onClick={() => void cerceveyiKaldir()} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/10 px-4 text-sm font-semibold text-slate-300 hover:bg-white/5 disabled:opacity-50"><FiX aria-hidden="true" />Kaldır</button>}
            </div>
            {userId && !profilYukleniyor && !avatarUrl && <Link href="/profil/duzenle" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-cyan-200 underline">Önce profil fotoğrafı ekle <FiArrowRight aria-hidden="true" /></Link>}
            <Link href="/profil" className="mt-4 block text-xs text-slate-500 underline">Profilini görüntüle</Link>
          </article>

          <article className="rounded-3xl border border-white/10 bg-slate-900/80 p-6 sm:p-7">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-200/10 text-amber-100"><FiAward aria-hidden="true" className="h-5 w-5" /></span>
              <div><p className="text-xs font-semibold uppercase tracking-wider text-amber-100">6 hazır görünüm</p><h2 className="mt-1 text-xl font-bold">Sorularına renk kat</h2></div>
            </div>
            <p className="mt-3 text-sm leading-6 text-slate-400">Gönderirken her soruna farklı bir şablon seçebilirsin. Örnekler, paylaştığın görselden hazırlandı.</p>
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {SORU_SABLONLARI.map((sablon) => <div key={sablon.id} className="overflow-hidden rounded-2xl border border-white/10 bg-slate-950/60">
                <div className="relative aspect-[4/3]">
                  <Image src={sablon.gorsel} alt="" fill sizes="(max-width: 640px) 40vw, 180px" className="object-cover" />
                  <span className="absolute inset-0 bg-slate-950/25" />
                </div>
                <p className="px-3 py-2 text-xs font-semibold text-slate-200">{sablon.ad}</p>
              </div>)}
            </div>
            <Link href="/soru-ekle" className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-cyan-200 hover:text-cyan-100">Bir soru paylaş <FiArrowRight aria-hidden="true" /></Link>
          </article>

          <article className="rounded-3xl border border-white/10 bg-slate-900/80 p-6 sm:col-span-2 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><p className="text-xs font-semibold uppercase tracking-wider text-emerald-200">Son rötuş</p><h2 className="mt-1 text-xl font-bold">Profil rengin</h2></div>
              {!renkYetkisi && <span className="rounded-full border border-amber-100/20 bg-amber-100/5 px-3 py-1 text-xs text-amber-100">Bu pakette kapalı</span>}
            </div>
            <p className="mt-2 text-sm text-slate-400">Profil fotoğrafının çevresindeki vurgu rengini seç.</p>
            <div className="mt-4 flex flex-wrap gap-4">
              {PROFIL_RENKLERI.map((secenek) => (
                <button key={secenek.id} type="button" aria-label={secenek.ad} aria-pressed={renk === secenek.id} disabled={!renkYetkisi} onClick={() => void renkSec(secenek.id)}
                  className={`h-12 w-12 rounded-full border-2 border-white/10 transition hover:scale-105 disabled:cursor-not-allowed disabled:opacity-50 ${renk === secenek.id ? "ring-2 ring-white ring-offset-2 ring-offset-slate-900" : ""}`} style={{ background: secenek.kod }} />
              ))}
            </div>
          </article>
        </section>
      )}
    </main>
  );
}
