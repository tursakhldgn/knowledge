"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { DERSLER, DERS_LISTESI } from "@/lib/dersler";
import { tumSatirlar } from "@/lib/tum-satirlar";
import { parcala } from "@/lib/parcala";
import PaylasPaneli from "@/components/PaylasPaneli";
import RozetGorseli from "@/components/RozetGorseli";
import SoruFiltreleri from "@/components/SoruFiltreleri";

const ROZET_SIRASI = ["Yardımsever", "Katkıcı", "Açıklayıcı", "Öğretici", "Güvenilir", "Usta Anlatıcı", "Uzman", "Rehber", "Üstat", "Bilge"];

type Soru = {
  id: string;
  ders: string;
  konu: string;
  baslik: string;
  aciklama: string | null;
  olusturma_tarihi: string;
  kullanici_id: string;
};

type Anlatim = {
  id: string;
  soru_id: string;
  kullanici_id: string;
  icerik: string;
  olusturma_tarihi: string;
};

type Oy = {
  anlatim_id: string;
  kullanici_id: string;
  oy_turu: "faydali" | "yetersiz" | "yanlis";
};

const SAYFA_BOYUTU = 20;

type AnlatimItibari = { kullanici_id: string; rozet: string | null; olumsuz_rozet: string | null };
type Kisit = { seviye: number; bitis: string; neden: string; itiraz_bekliyor: boolean };

type Profil = {
  kullanici_id: string;
  takma_ad: string | null;
  avatar_url: string | null;
};

type SikayetHedef = { tur: "soru" | "anlatim"; id: string };
const SIKAYET_SEBEPLERI = ["Yanlış veya yanıltıcı bilgi", "Hakaret ya da taciz", "Spam veya reklam", "Kişisel bilgi paylaşımı", "Diğer"];

export default function Sorular({ mode = "home" }: { mode?: "home" | "discover" | "create" }) {
  const router = useRouter();
  const [sorular, setSorular] = useState<Soru[]>([]);
  const [anlatimlar, setAnlatimlar] = useState<Anlatim[]>([]);
  const [oylar, setOylar] = useState<Oy[]>([]);
  const [itibarlar, setItibarlar] = useState<Record<string, AnlatimItibari>>({});
  const [anlatimKisiti, setAnlatimKisiti] = useState<Kisit | null>(null);
  const [itirazTaslagi, setItirazTaslagi] = useState("");
  const [benimId, setBenimId] = useState("");
  const [ders, setDers] = useState(DERS_LISTESI[1]);
  const [konu, setKonu] = useState(DERSLER[DERS_LISTESI[1]][0]);
  const [filtreDers, setFiltreDers] = useState("");
  const [filtreKonu, setFiltreKonu] = useState("");
  const [filtreZaman, setFiltreZaman] = useState("");
  const [filtreDurum, setFiltreDurum] = useState("hepsi");
  const [sirala, setSirala] = useState("yeni");
  const [arama, setArama] = useState("");
  const [filtrelerAcik, setFiltrelerAcik] = useState(false);
  const [baslik, setBaslik] = useState("");
  const [aciklama, setAciklama] = useState("");
  const [yeniAnlatim, setYeniAnlatim] = useState<Record<string, string>>({});
  const [mesaj, setMesaj] = useState("");
  const [profilEksik, setProfilEksik] = useState(false);
  const [profiller, setProfiller] = useState<Record<string, Profil>>({});
  const [anlatimHata, setAnlatimHata] = useState<Record<string, string>>({});
  const [duzenlenenSoruId, setDuzenlenenSoruId] = useState("");
  const [soruDersTaslak, setSoruDersTaslak] = useState("");
  const [soruKonuTaslak, setSoruKonuTaslak] = useState("");
  const [soruBaslikTaslak, setSoruBaslikTaslak] = useState("");
  const [soruAciklamaTaslak, setSoruAciklamaTaslak] = useState("");
  const [duzenlenenAnlatimId, setDuzenlenenAnlatimId] = useState("");
  const [anlatimTaslak, setAnlatimTaslak] = useState("");
  const deepLinkRef = useRef("");
  const [mesajTuru, setMesajTuru] = useState<"hata" | "bilgi">("hata");
  const [yukleniyor, setYukleniyor] = useState(true);
  const [kaydedilenler, setKaydedilenler] = useState<Set<string>>(new Set());
  const [paylasilan, setPaylasilan] = useState<Soru | null>(null);
  const [islemde, setIslemde] = useState<Record<string, boolean>>({});
  const islemdeRef = useRef<Set<string>>(new Set());
  const [sikayetHedef, setSikayetHedef] = useState<SikayetHedef | null>(null);
  const [sikayetSebebi, setSikayetSebebi] = useState(SIKAYET_SEBEPLERI[0]);
  const [sikayetAciklamasi, setSikayetAciklamasi] = useState("");
  const [sayfa, setSayfa] = useState({ anahtar: "", adet: SAYFA_BOYUTU });
  const [dahaVar, setDahaVar] = useState(false);
  const istekNoRef = useRef(0);

  // A changed filter starts again from the first page.
  const filtreAnahtari = JSON.stringify([filtreDers, filtreKonu, filtreZaman, filtreDurum, sirala, arama.trim()]);
  const adet = sayfa.anahtar === filtreAnahtari ? sayfa.adet : SAYFA_BOYUTU;
  const sorguRef = useRef({ filtreDers, filtreKonu, filtreZaman, filtreDurum, sirala, arama, adet });

  function bildir(metin: string, tur: "hata" | "bilgi" = "hata") {
    setMesaj(metin);
    setMesajTuru(tur);
  }

  // Runs an action once at a time per key, so a fast double tap can't
  // post the same question twice or send two votes.
  async function tekSeferde(anahtar: string, is: () => Promise<void>) {
    if (islemdeRef.current.has(anahtar)) return;
    islemdeRef.current.add(anahtar);
    setIslemde((x) => ({ ...x, [anahtar]: true }));
    try {
      await is();
    } finally {
      islemdeRef.current.delete(anahtar);
      setIslemde((x) => {
        const y = { ...x };
        delete y[anahtar];
        return y;
      });
    }
  }

  // Messages on the feed pages show as a toast and fade after a few seconds.
  useEffect(() => {
    if (!mesaj || mode === "create") return;
    const zamanlayici = setTimeout(() => setMesaj(""), 5000);
    return () => clearTimeout(zamanlayici);
  }, [mesaj, mode]);
  
  async function verileriGetir() {
    const istekNo = ++istekNoRef.current;
    const kisitSorgusu = supabase.rpc("anlatim_kisit_durumu");
    if (mode === "create") {
      const kisit = await kisitSorgusu;
      setAnlatimKisiti(((kisit.data ?? []) as Kisit[])[0] ?? null);
      return;
    }

    // Read through the ref: realtime callbacks keep the first render's closure.
    const q = sorguRef.current;
    const gun = q.filtreZaman === "gun" ? 1 : q.filtreZaman === "hafta" ? 7 : q.filtreZaman === "ay" ? 30 : 0;
    const [s, kisit] = await Promise.all([
      // One extra row tells us whether there is a next page.
      supabase.rpc("akis_sorulari", {
        p_ders: q.filtreDers,
        p_konu: q.filtreKonu,
        p_gun: gun,
        p_durum: q.filtreDurum,
        p_arama: q.arama,
        p_sirala: q.sirala,
        p_limit: q.adet + 1,
      }),
      kisitSorgusu,
    ]);
    if (istekNo !== istekNoRef.current) return;
    setAnlatimKisiti(((kisit.data ?? []) as Kisit[])[0] ?? null);
    if (s.error) {
      bildir("Sorular yüklenemedi. Sayfayı yenileyip tekrar dene.");
      setYukleniyor(false);
      return;
    }
    const gelen = (s.data ?? []) as Soru[];
    const liste = gelen.slice(0, q.adet);

    // A shared link may point at a question that is not on the first page.
    const filtresiz = !q.filtreDers && !q.filtreKonu && !gun && q.filtreDurum === "hepsi" && !q.arama.trim();
    const params = new URLSearchParams(window.location.search);
    let hedefSoruId = params.get("soru");
    const hedefAnlatimId = params.get("anlatim");
    if (filtresiz && hedefAnlatimId) {
      const { data } = await supabase.from("anlatimlar").select("soru_id").eq("id", hedefAnlatimId).maybeSingle();
      hedefSoruId = data?.soru_id ?? hedefSoruId;
    }
    if (filtresiz && hedefSoruId && !liste.some((x) => x.id === hedefSoruId)) {
      const { data } = await supabase.from("sorular").select("*").eq("id", hedefSoruId).maybeSingle();
      if (data) liste.unshift(data as Soru);
    }

    const soruIdleri = liste.map((x) => x.id);
    const [a, k] = await Promise.all([
      parcala(soruIdleri, (idler) =>
        tumSatirlar<Anlatim>((bas, son) =>
          supabase.from("anlatimlar").select("*").in("soru_id", idler)
            .order("olusturma_tarihi", { ascending: true }).order("id")
            .range(bas, son))),
      parcala(soruIdleri, (idler) =>
        tumSatirlar<{ soru_id: string }>((bas, son) =>
          supabase.from("kaydedilen_sorular").select("soru_id").in("soru_id", idler)
            .order("soru_id")
            .range(bas, son))),
    ]);
    const anlatimIdleri = (a.data ?? []).map((x) => x.id);
    const kisiIdleri = [...new Set([...liste, ...(a.data ?? [])].map((x) => x.kullanici_id))];
    const [o, p, r] = await Promise.all([
      parcala(anlatimIdleri, (idler) =>
        tumSatirlar<Oy>((bas, son) =>
          supabase.from("oylar").select("anlatim_id, kullanici_id, oy_turu").in("anlatim_id", idler)
            .order("anlatim_id").order("kullanici_id")
            .range(bas, son))),
      parcala(kisiIdleri, (idler) =>
        tumSatirlar<Profil>((bas, son) =>
          supabase.from("profil_kartlari").select("kullanici_id, takma_ad, avatar_url").in("kullanici_id", idler)
            .order("kullanici_id")
            .range(bas, son))),
      parcala(kisiIdleri, (idler) =>
        tumSatirlar<AnlatimItibari>((bas, son) =>
          supabase.from("profil_anlatim_itibari").select("kullanici_id, rozet, olumsuz_rozet").in("kullanici_id", idler)
            .order("kullanici_id")
            .range(bas, son))),
    ]);
    if (istekNo !== istekNoRef.current) return;

    setSorular(liste);
    setDahaVar(gelen.length > q.adet);
    if (a.data) setAnlatimlar(a.data);
    if (o.data) setOylar(o.data);
    if (r.data) setItibarlar(Object.fromEntries(r.data.map((item) => [item.kullanici_id, item])));
    if (p.data) setProfiller(Object.fromEntries(p.data.map((x) => [x.kullanici_id, x])));
    if (k.data) setKaydedilenler(new Set(k.data.map((x) => x.soru_id)));
    setYukleniyor(false);
  }

  async function kaydetDegistir(soruId: string) {
    if (!benimId) {
      bildir("Soruları kaydetmek için giriş yapmalısın.");
      return;
    }
    await tekSeferde(`kaydet-${soruId}`, async () => {
      const kayitli = kaydedilenler.has(soruId);
      // Update the icon right away; roll back if the request fails.
      setKaydedilenler((x) => {
        const y = new Set(x);
        if (kayitli) y.delete(soruId); else y.add(soruId);
        return y;
      });
      const { error } = kayitli
        ? await supabase.from("kaydedilen_sorular").delete().eq("soru_id", soruId).eq("kullanici_id", benimId)
        : await supabase.from("kaydedilen_sorular").insert({ soru_id: soruId });
      if (error) {
        setKaydedilenler((x) => {
          const y = new Set(x);
          if (kayitli) y.add(soruId); else y.delete(soruId);
          return y;
        });
        bildir("Kaydedilemedi, tekrar dene.");
        return;
      }
      bildir(kayitli ? "Kaydedilenlerden çıkarıldı." : "Kaydedildi! Profil menüsündeki Kaydedilenler’de bulabilirsin.", "bilgi");
    });
  }

  useEffect(() => {
    let aktif = true;
    let kanal: ReturnType<typeof supabase.channel> | null = null;
    let yenilemeZamani: ReturnType<typeof setTimeout> | undefined;

    function yenilemeyiPlanla() {
      if (yenilemeZamani) clearTimeout(yenilemeZamani);
      yenilemeZamani = setTimeout(() => {
        if (aktif) void verileriGetir();
      }, 150);
    }

    async function basla() {
      const { data } = await supabase.auth.getUser();
      if (!aktif) return;
      if (!data.user) {
        router.replace("/giris");
        return;
      }
      setBenimId(data.user.id);
      const { data: p } = await supabase
  .from("profiller")
  .select("takma_ad")
  .eq("kullanici_id", data.user.id)
  .maybeSingle();
const son = Number(localStorage.getItem("profilHatirlatma") ?? 0);
if (!p?.takma_ad && Date.now() - son > 3 * 24 * 60 * 60 * 1000) {
  setProfilEksik(true);
}
      if (!aktif) return;

      kanal = supabase
        .channel("sorular-anlik-akis")
        .on("postgres_changes", { event: "*", schema: "public", table: "sorular" }, yenilemeyiPlanla)
        .on("postgres_changes", { event: "*", schema: "public", table: "anlatimlar" }, yenilemeyiPlanla)
        .on("postgres_changes", { event: "*", schema: "public", table: "oylar" }, yenilemeyiPlanla)
        .on("postgres_changes", { event: "*", schema: "public", table: "profiller" }, yenilemeyiPlanla)
        .subscribe((durum) => {
          if (durum === "SUBSCRIBED") yenilemeyiPlanla();
        });
    }
    basla();

    return () => {
      aktif = false;
      if (yenilemeZamani) clearTimeout(yenilemeZamani);
      if (kanal) void supabase.removeChannel(kanal);
    };
  }, [router]);

  // First load, filter changes and "load more". Short delay while typing.
  useEffect(() => {
    sorguRef.current = { filtreDers, filtreKonu, filtreZaman, filtreDurum, sirala, arama, adet };
    if (!benimId) return;
    const zamanlayici = setTimeout(() => void verileriGetir(), 250);
    return () => clearTimeout(zamanlayici);
  }, [benimId, filtreDers, filtreKonu, filtreZaman, filtreDurum, sirala, arama, adet]);

  async function soruEkle() {
    await tekSeferde("soru-ekle", async () => {
      bildir("");
      if (baslik.trim().length < 5) {
        bildir("Başlık en az 5 karakter olmalı.");
        return;
      }
      const { data, error } = await supabase
        .from("sorular")
        .insert({ ders, konu, baslik, aciklama })
        .select("id")
        .single();
      if (error) {
        bildir("Soru paylaşılamadı, tekrar dene.");
        return;
      }
      setBaslik("");
      setAciklama("");
      bildir("Sorun paylaşıldı! Akışa yönlendiriliyorsun…", "bilgi");
      router.push(data?.id ? `/sorular?soru=${data.id}` : "/sorular");
    });
  }

  async function soruSil(id: string) {
    if (!window.confirm("Bu soruyu silmek istediğine emin misin? Bu işlem geri alınamaz.")) return;
    await tekSeferde(`sil-${id}`, async () => {
      const { error } = await supabase.from("sorular").delete().eq("id", id);
      if (error) bildir("Soru silinemedi, tekrar dene.");
      else bildir("Soru silindi.", "bilgi");
      await verileriGetir();
    });
  }

  async function anlatimEkle(soruId: string) {
    await tekSeferde(`anlatim-${soruId}`, async () => {
      bildir("");
      const icerik = yeniAnlatim[soruId] ?? "";
      if (icerik.trim().length < 10) {
        setAnlatimHata((x) => ({ ...x, [soruId]: "Anlatım en az 10 karakter olmalı." }));
        return;
      }
      setAnlatimHata((x) => ({ ...x, [soruId]: "" }));
      const { error } = await supabase
        .from("anlatimlar")
        .insert({ soru_id: soruId, icerik });
      if (error) {
        setAnlatimHata((x) => ({ ...x, [soruId]: error.message.includes("ANLATIM_KISITLI")
          ? "Topluluk değerlendirmeleri nedeniyle geçici anlatım kısıtın var. İtiraz edebilir veya süre bitince yeniden anlatım paylaşabilirsin."
          : "Anlatım kaydedilemedi, tekrar dene." }));
        return;
      }
      setYeniAnlatim((x) => ({ ...x, [soruId]: "" }));
      await verileriGetir();
    });
  }

  async function anlatimSil(id: string) {
    if (!window.confirm("Bu anlatımı silmek istediğine emin misin? Bu işlem geri alınamaz.")) return;
    await tekSeferde(`sil-${id}`, async () => {
      const { error } = await supabase.from("anlatimlar").delete().eq("id", id);
      if (error) bildir("Anlatım silinemedi, tekrar dene.");
      else bildir("Anlatım silindi.", "bilgi");
      await verileriGetir();
    });
  }

  async function soruGuncelle(soruId: string) {
    await tekSeferde(`guncelle-${soruId}`, async () => {
      const baslikYeni = soruBaslikTaslak.trim();
      if (baslikYeni.length < 5) {
        bildir("Başlık en az 5 karakter olmalı.");
        return;
      }
      const { error } = await supabase.from("sorular").update({ ders: soruDersTaslak, konu: soruKonuTaslak, baslik: baslikYeni, aciklama: soruAciklamaTaslak.trim() || null }).eq("id", soruId);
      if (error) {
        bildir("Soru güncellenemedi. Tekrar dene.");
        return;
      }
      setDuzenlenenSoruId("");
      bildir("Soru güncellendi.", "bilgi");
      await verileriGetir();
    });
  }

  async function anlatimGuncelle(anlatimId: string) {
    await tekSeferde(`guncelle-${anlatimId}`, async () => {
      const icerik = anlatimTaslak.trim();
      if (icerik.length < 10) {
        bildir("Anlatım en az 10 karakter olmalı.");
        return;
      }
      const { error } = await supabase.from("anlatimlar").update({ icerik }).eq("id", anlatimId);
      if (error) {
        bildir("Anlatım güncellenemedi. Tekrar dene.");
        return;
      }
      setDuzenlenenAnlatimId("");
      bildir("Anlatım güncellendi.", "bilgi");
      await verileriGetir();
    });
  }

  async function oyVer(anlatimId: string, suAnki: string | null, yeni: string | null) {
    await tekSeferde(`oy-${anlatimId}`, async () => {
      const { error } = await supabase.rpc("anlatim_oyu_ver", {
        p_anlatim_id: anlatimId,
        p_oy_turu: suAnki === yeni ? null : yeni,
      });
      if (error) bildir("Değerlendirmen kaydedilemedi, tekrar dene.");
      await verileriGetir();
    });
  }

  async function itirazEt() {
    const aciklama = itirazTaslagi.trim();
    if (aciklama.length < 10) { bildir("İtiraz açıklaması en az 10 karakter olmalı."); return; }
    const { error } = await supabase.from("anlatim_itirazlari").insert({ aciklama });
    if (error) { bildir("İtiraz gönderilemedi. Bekleyen bir itirazın olabilir."); return; }
    setAnlatimKisiti((x) => x ? { ...x, itiraz_bekliyor: true } : x);
    setItirazTaslagi("");
    bildir("İtirazın inceleme için gönderildi.", "bilgi");
  }

  function sikayetEt(tur: "soru" | "anlatim", id: string) {
    setSikayetHedef({ tur, id });
    setSikayetSebebi(SIKAYET_SEBEPLERI[0]);
    setSikayetAciklamasi("");
  }

  async function sikayetGonder(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!sikayetHedef) return;
    const aciklama = sikayetAciklamasi.trim();
    if (aciklama.length > 500) { bildir("Açıklama en fazla 500 karakter olabilir."); return; }
    await tekSeferde(`sikayet-${sikayetHedef.id}`, async () => {
      const { error } = await supabase.from("sikayetler").insert({
        sebep: aciklama ? `${sikayetSebebi}: ${aciklama}` : sikayetSebebi,
        ...(sikayetHedef.tur === "soru" ? { soru_id: sikayetHedef.id } : { anlatim_id: sikayetHedef.id }),
      });
      if (error) bildir("Şikâyet gönderilemedi. Oturumunu ve SQL ayarlarını kontrol edip tekrar dene.");
      else { setSikayetHedef(null); bildir("Şikâyetin yönetici incelemesine gönderildi.", "bilgi"); }
    });
  }

  function oySayisi(anlatimId: string) {
    return oylar.filter((o) => o.anlatim_id === anlatimId).length;
  }

  function oyTuruSayisi(anlatimId: string, tur: Oy["oy_turu"]) {
    return oylar.filter((o) => o.anlatim_id === anlatimId && o.oy_turu === tur).length;
  }

  function benimOyum(anlatimId: string) {
    return oylar.find((o) => o.anlatim_id === anlatimId && o.kullanici_id === benimId)?.oy_turu ?? null;
  }

  function Yazar({ p }: { p?: Profil }) {
  const icerik = (
    <span className="flex items-center gap-2.5 text-sm font-semibold text-slate-100">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white text-sm font-bold text-slate-950 ring-2 ring-cyan-300 ring-offset-2 ring-offset-slate-950">
        {p?.avatar_url ? (
          <img src={p.avatar_url} alt="" className="h-full w-full object-cover" />
        ) : (
          (p?.takma_ad?.[0] ?? "?").toLocaleUpperCase("tr-TR")
        )}
      </span>
      {p?.takma_ad ?? "isimsiz"}
      {p?.kullanici_id && itibarlar[p.kullanici_id]?.rozet && <span title="Topluluk değerlendirmeleri ve güven eşiğine göre" className="inline-flex items-center gap-1 rounded-full border border-cyan-300/30 bg-cyan-300/10 py-0.5 pl-0.5 pr-2 text-[11px] font-semibold text-cyan-200"><RozetGorseli seviye={ROZET_SIRASI.indexOf(itibarlar[p.kullanici_id].rozet ?? "") + 1} boyut={18} />{itibarlar[p.kullanici_id].rozet}</span>}
      {p?.kullanici_id && itibarlar[p.kullanici_id]?.olumsuz_rozet && <span title="Henüz az sayıda değerlendirme, temkinli ol" className="rounded-full border border-amber-300/30 bg-amber-300/10 px-2 py-1 text-[11px] text-amber-200">⚑ {itibarlar[p.kullanici_id].olumsuz_rozet}</span>}
    </span>
  );
  return p?.kullanici_id ? <Link href={`/profil/${p.kullanici_id}`} className="w-fit rounded-md outline-none hover:opacity-80 focus-visible:ring-2 focus-visible:ring-cyan-300">{icerik}</Link> : icerik;
}

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const anlatimId = params.get("anlatim");
    const soruId = params.get("soru");
    const hedef = anlatimId ? `anlatim-${anlatimId}` : soruId ? `soru-${soruId}` : "";
    const yuklendi = anlatimId ? anlatimlar.some((item) => item.id === anlatimId) : soruId ? sorular.some((item) => item.id === soruId) : false;
    if (!hedef || !yuklendi || deepLinkRef.current === hedef) return;
    deepLinkRef.current = hedef;
    const zamanlayici = setTimeout(() => document.getElementById(hedef)?.scrollIntoView({ behavior: "smooth", block: "center" }), 100);
    return () => clearTimeout(zamanlayici);
  }, [anlatimlar, sorular]);

  const kutu =
    "w-full rounded-xl border border-slate-700 bg-slate-950/70 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 outline-none transition focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20";

  return (
    <main data-app-theme="light" className={`mx-auto grid min-h-dvh w-full grid-cols-1 content-start gap-5 px-4 pt-6 pb-28 text-slate-100 sm:px-6 sm:pt-8 xl:px-8 xl:pt-10 ${mode === "create" ? "max-w-3xl" : "max-w-xl"}`}>
      {anlatimKisiti && <section role="status" className="col-span-full rounded-2xl border border-amber-300/30 bg-amber-300/10 p-4 text-sm text-amber-100">
        <h2 className="font-semibold">Geçici anlatım kısıtı · Seviye {anlatimKisiti.seviye}/3</h2>
        <p className="mt-1">{anlatimKisiti.neden} Kısıt {new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(anlatimKisiti.bitis))} tarihinde sona erecek.</p>
        {anlatimKisiti.itiraz_bekliyor ? <p className="mt-2">İtirazın inceleme bekliyor.</p> : <div className="mt-3 grid gap-2">
          <label htmlFor="anlatim-itiraz" className="font-medium">Karara itiraz et</label>
          <textarea id="anlatim-itiraz" maxLength={2000} value={itirazTaslagi} onChange={(e) => setItirazTaslagi(e.target.value)} className="w-full rounded-xl border border-amber-200/20 bg-slate-950/60 px-3 py-2 text-slate-100" rows={3} placeholder="Neden yeniden incelenmesini istediğini açıkla (en az 10 karakter)" />
          <button type="button" onClick={() => void itirazEt()} className="min-h-10 justify-self-start rounded-lg bg-amber-200 px-4 font-semibold text-slate-950">İtirazı gönder</button>
        </div>}
      </section>}
      {mode === "home" && <header className="col-span-full flex items-center justify-between border-b border-white/10 pb-4">
        <div><h1 className="text-xl font-bold text-slate-100">Akış</h1><p className="mt-0.5 text-sm text-slate-400">Topluluğun paylaştığı sorular</p></div>
        <Link href="/soru-ekle" aria-label="Soru paylaş" className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-blue-600 text-2xl font-medium text-on-accent transition hover:bg-blue-500">+</Link>
      </header>}
   
    {profilEksik && (
  <div className="col-span-full flex items-center justify-between gap-3 rounded-2xl border border-amber-300/20 bg-amber-300/10 p-4 text-sm text-amber-100">
    <span>Profilini tamamla: kullanıcı adı seç, istersen fotoğraf ekle.</span>
    <span className="flex shrink-0 gap-3">
    <Link href="/profil/duzenle" className="text-blue-400 underline">Tamamla</Link>
      <button
        onClick={() => {
          localStorage.setItem("profilHatirlatma", String(Date.now()));
          setProfilEksik(false);
        }}
        className="text-slate-400 underline"
      >
        Sonra
      </button>
    </span>
  </div>
)}
      {paylasilan && <PaylasPaneli soru={paylasilan} kapat={() => setPaylasilan(null)} />}
      {mode !== "create" && mesaj && (
        <div role={mesajTuru === "hata" ? "alert" : "status"} className={`fixed inset-x-4 bottom-28 z-[60] mx-auto max-w-md rounded-2xl border px-4 py-3 text-sm shadow-2xl ${mesajTuru === "hata" ? "border-red-400/40 bg-red-950/95 text-red-100" : "border-emerald-400/40 bg-emerald-950/95 text-emerald-100"}`}>
          {mesaj}
        </div>
      )}
      {mode === "discover" && <SoruFiltreleri
        arama={arama}
        setArama={setArama}
        filtrelerAcik={filtrelerAcik}
        setFiltrelerAcik={setFiltrelerAcik}
        filtreDers={filtreDers}
        setFiltreDers={setFiltreDers}
        filtreKonu={filtreKonu}
        setFiltreKonu={setFiltreKonu}
        filtreDurum={filtreDurum}
        setFiltreDurum={setFiltreDurum}
        sirala={sirala}
        setSirala={setSirala}
        filtreZaman={filtreZaman}
        setFiltreZaman={setFiltreZaman}
      />}


      {mode !== "create" && <section className="flex min-w-0 flex-col gap-4 xl:col-start-1">
       {yukleniyor && (
         <p role="status" className="py-12 text-center text-sm text-slate-400">Sorular yükleniyor…</p>
       )}
       {!yukleniyor && sorular.length === 0 && (
         <div className="rounded-2xl border border-dashed border-white/15 bg-slate-900/50 px-6 py-12 text-center">
           <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-300/10 text-2xl text-cyan-200">?</span>
           <h2 className="mt-4 text-lg font-semibold text-white">Henüz soru yok</h2>
           <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-400">Bu filtrede henüz soru bulunamadı. İstersen ilk soruyu paylaşarak sohbeti başlat.</p>
           <Link href="/soru-ekle" className="mt-5 inline-flex rounded-xl bg-cyan-300 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-200">Soru sor</Link>
         </div>
       )}
       {sorular.map((s) => {
          const buSorununAnlatimlari = anlatimlar
            .filter((a) => a.soru_id === s.id)
            .sort((x, y) => oySayisi(y.id) - oySayisi(x.id));

          return (
            <article
              key={s.id}
              id={`soru-${s.id}`}
              className="border-b border-white/10 pb-6 sm:rounded-2xl sm:border sm:bg-slate-900 sm:p-5"
            >
              <div className="flex items-center justify-between gap-3">
                <Yazar p={profiller[s.kullanici_id]} />
              </div>
              <p className="mt-2 text-xs font-semibold text-cyan-300">
                {s.ders} / {s.konu}
              </p>
              {duzenlenenSoruId === s.id ? (
                <div className="mt-3 flex min-w-0 flex-col gap-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <select className={kutu} value={soruDersTaslak} onChange={(e) => { setSoruDersTaslak(e.target.value); setSoruKonuTaslak(DERSLER[e.target.value][0]); }} aria-label="Ders">
                      {DERS_LISTESI.map((dersSecenegi) => <option key={dersSecenegi}>{dersSecenegi}</option>)}
                    </select>
                    <select className={kutu} value={soruKonuTaslak} onChange={(e) => setSoruKonuTaslak(e.target.value)} aria-label="Konu">
                      {(DERSLER[soruDersTaslak] ?? []).map((konuSecenegi) => <option key={konuSecenegi}>{konuSecenegi}</option>)}
                    </select>
                  </div>
                  <input className={kutu} maxLength={180} value={soruBaslikTaslak} onChange={(e) => setSoruBaslikTaslak(e.target.value)} aria-label="Soru başlığı" />
                  <textarea className={kutu} rows={3} maxLength={2000} value={soruAciklamaTaslak} onChange={(e) => setSoruAciklamaTaslak(e.target.value)} placeholder="Açıklama (isteğe bağlı)" aria-label="Soru açıklaması" />
                  <div className="flex flex-wrap gap-3">
                    <button onClick={() => void soruGuncelle(s.id)} className="min-h-10 rounded-lg bg-cyan-300 px-4 py-2 font-semibold text-slate-950">Değişiklikleri kaydet</button>
                    <button onClick={() => setDuzenlenenSoruId("")} className="min-h-10 rounded-lg border border-white/10 px-4 py-2 text-slate-300">Vazgeç</button>
                  </div>
                </div>
              ) : <>
                <h3 className="mt-1.5 text-lg font-semibold leading-snug">{s.baslik}</h3>
                {s.aciklama && <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-300">{s.aciklama}</p>}
                <div className="-mx-2.5 mt-1 flex items-center">
                  <button
                    onClick={() => setPaylasilan(s)}
                    aria-label="Paylaş ve meydan oku"
                    className="flex h-11 items-center gap-1.5 rounded-full px-2.5 text-sm font-semibold text-slate-100 hover:bg-white/5"
                  >
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6"><path d="M21 3 10 14M21 3l-7 18-4-7-7-4z" /></svg>
                    Meydan oku
                  </button>
                  <button
                    onClick={() => void kaydetDegistir(s.id)}
                    disabled={!!islemde[`kaydet-${s.id}`]}
                    aria-pressed={kaydedilenler.has(s.id)}
                    aria-label={kaydedilenler.has(s.id) ? "Kaydedilenlerden çıkar" : "Kaydet"}
                    className="ml-auto flex h-11 w-11 items-center justify-center rounded-full text-slate-100 hover:bg-white/5"
                  >
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill={kaydedilenler.has(s.id) ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6"><path d="M6 3h12v18l-6-4-6 4z" /></svg>
                  </button>
                </div>
              </>}

              {s.kullanici_id === benimId ? (
                <div className="mt-2 flex flex-wrap gap-4">
                  <button onClick={() => { setDuzenlenenSoruId(s.id); setSoruDersTaslak(s.ders); setSoruKonuTaslak(s.konu); setSoruBaslikTaslak(s.baslik); setSoruAciklamaTaslak(s.aciklama ?? ""); }} className="min-h-10 text-sm text-cyan-200 underline underline-offset-4">Düzenle</button>
                  <button onClick={() => soruSil(s.id)} disabled={!!islemde[`sil-${s.id}`]} className="min-h-10 text-sm text-red-400 underline underline-offset-4">Soruyu sil</button>
                </div>
              ) : (
                <button
                  onClick={() => sikayetEt("soru", s.id)}
                  className="mt-2 text-sm text-slate-400 underline"
                >
                  Şikâyet et
                </button>
              )}

              <div className="mt-5 flex flex-col gap-3 border-t border-white/10 pt-4">
                <p className="text-sm font-semibold text-slate-200">
                  Anlatımlar ({buSorununAnlatimlari.length})
                </p>

                {buSorununAnlatimlari.map((a) => {
                  const benimki = a.kullanici_id === benimId;
                  const benimOy = benimOyum(a.id);
                  return (
                    <div
                      key={a.id}
                      id={`anlatim-${a.id}`}
                      className="rounded-xl border border-white/5 bg-slate-950/70 p-4 text-sm"
                    >
                      <Yazar p={profiller[a.kullanici_id]} />
                      {duzenlenenAnlatimId === a.id ? (
                        <div className="mt-3 flex flex-col gap-3">
                          <textarea className={kutu} rows={4} maxLength={5000} value={anlatimTaslak} onChange={(e) => setAnlatimTaslak(e.target.value)} aria-label="Anlatım içeriği" />
                          <div className="flex flex-wrap gap-3">
                            <button onClick={() => void anlatimGuncelle(a.id)} className="min-h-10 rounded-lg bg-cyan-300 px-4 py-2 font-semibold text-slate-950">Değişiklikleri kaydet</button>
                            <button onClick={() => setDuzenlenenAnlatimId("")} className="min-h-10 rounded-lg border border-white/10 px-4 py-2 text-slate-300">Vazgeç</button>
                          </div>
                        </div>
                      ) : <p className="whitespace-pre-wrap break-words">{a.icerik}</p>}
                      <div className="mt-2 flex items-center gap-3">
                        {benimki ? (
                          <>
                            <span className="text-slate-400">
                              👍 {oySayisi(a.id)} · senin anlatımın
                            </span>
                            <button onClick={() => { setDuzenlenenAnlatimId(a.id); setAnlatimTaslak(a.icerik); }} className="min-h-10 text-cyan-200 underline">Düzenle</button>
                            <button
                              onClick={() => anlatimSil(a.id)}
                              disabled={!!islemde[`sil-${a.id}`]}
                              className="text-red-400 underline"
                            >
                              Sil
                            </button>
                          </>
                        ) : (
                          <>
                            <div className="flex flex-wrap gap-2" role="group" aria-label="Anlatımı değerlendir">
                              {([["faydali", "Faydalı", "👍"], ["yetersiz", "Yeterince faydalı değil", "👎"], ["yanlis", "Yanlış bilgi", "⚠"]] as const).map(([tur, etiket, simge]) => <button
                                key={tur}
                                type="button"
                                onClick={() => void oyVer(a.id, benimOy, tur)}
                                disabled={!!islemde[`oy-${a.id}`]}
                                aria-pressed={benimOy === tur}
                                className={`min-h-10 rounded-full border px-3 text-xs font-semibold transition disabled:opacity-60 ${benimOy === tur ? "border-cyan-300 bg-cyan-300/15 text-cyan-100" : "border-white/10 text-slate-300 hover:border-white/30"}`}
                              >{simge} {etiket} · {oyTuruSayisi(a.id, tur)}</button>)}
                              {benimOy && <button type="button" onClick={() => void oyVer(a.id, benimOy, null)} disabled={!!islemde[`oy-${a.id}`]} className="min-h-10 px-2 text-xs text-slate-400 underline">Oyumu kaldır</button>}
                            </div>
                            <button
                              onClick={() => sikayetEt("anlatim", a.id)}
                              className="text-slate-400 underline"
                            >
                              Şikâyet et
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}

               {anlatimKisiti ? <p className="rounded-xl border border-amber-300/20 bg-amber-300/5 p-3 text-sm text-amber-100">Anlatım paylaşma özelliğin geçici olarak kısıtlandı. Yukarıdan itiraz edebilir veya süre bitince yeniden paylaşabilirsin.</p> : <><textarea
  className={kutu}
  rows={3}
  placeholder="Bu konuyu nasıl anlatırsın? (en az 10 karakter)"
  value={yeniAnlatim[s.id] ?? ""}
  onChange={(e) =>
    setYeniAnlatim({ ...yeniAnlatim, [s.id]: e.target.value })
  }
/>
{anlatimHata[s.id] && (
  <p className="text-sm text-red-400">{anlatimHata[s.id]}</p>
)}
<button
  onClick={() => anlatimEkle(s.id)}
  disabled={!!islemde[`anlatim-${s.id}`]}
  className="self-start rounded bg-gray-600 px-4 py-2 text-on-accent disabled:opacity-50"
>
  {islemde[`anlatim-${s.id}`] ? "Gönderiliyor…" : "Anlat"}
</button>
               </>}
              </div>
            </article>
          );
        })}
       {dahaVar && (
         <button
           type="button"
           onClick={() => setSayfa({ anahtar: filtreAnahtari, adet: adet + SAYFA_BOYUTU })}
           className="min-h-11 self-center rounded-full border border-white/10 px-5 text-sm font-semibold text-slate-200 hover:border-white/30"
         >
           Daha fazla göster
         </button>
       )}
      </section>}

      {mode === "create" && <section id="soru-paylas" className="flex min-w-0 flex-col gap-3 px-1 py-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-cyan-300">Topluluğa katkıda bulun</p>
          <h2 className="mt-1 text-xl font-semibold">Neyi anlamadın?</h2>
          <p className="mt-2 text-sm leading-6 text-slate-400">Sorunu paylaş, birlikte bir yanıt bulalım.</p>
        </div>
        <select
  className={kutu}
  value={ders}
  onChange={(e) => {
    setDers(e.target.value);
    setKonu(DERSLER[e.target.value][0]);
  }}
>
  {DERS_LISTESI.map((d) => (
    <option key={d}>{d}</option>
  ))}
</select>
<select
  className={kutu}
  value={konu}
  onChange={(e) => setKonu(e.target.value)}
>
  {DERSLER[ders].map((k) => (
    <option key={k}>{k}</option>
  ))}
</select>

        <input
          className={kutu}
          placeholder="Kısaca neyi anlamadın? (en az 5 karakter)"
          value={baslik}
          onChange={(e) => setBaslik(e.target.value)}
        />
        <textarea
          className={kutu}
          rows={3}
          placeholder="Detay (isteğe bağlı)"
          value={aciklama}
          onChange={(e) => setAciklama(e.target.value)}
        />
        <button
          onClick={soruEkle}
          disabled={!!islemde["soru-ekle"]}
          className="rounded-xl bg-cyan-300 px-4 py-3 font-semibold text-slate-950 transition hover:bg-cyan-200 disabled:opacity-50"
        >
          {islemde["soru-ekle"] ? "Paylaşılıyor…" : "Soruyu paylaş"}
        </button>
        {mesaj && (
          <p role={mesajTuru === "hata" ? "alert" : "status"} className={mesajTuru === "hata" ? "text-red-400" : "text-emerald-400"}>
            {mesaj}
          </p>
        )}
        <p className="text-sm text-slate-400">
          Telefon numarası, Instagram adı gibi kişisel bilgi paylaşma.
        </p>
      </section>}
      {sikayetHedef && <div role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setSikayetHedef(null); }} className="fixed inset-0 z-[90] flex items-end justify-center bg-black/70 p-3 sm:items-center sm:p-5">
        <section role="dialog" aria-modal="true" aria-labelledby="sikayet-baslik" className="w-full max-w-lg rounded-3xl border border-white/10 bg-slate-900 p-5 text-slate-100 shadow-2xl sm:p-7">
          <h2 id="sikayet-baslik" className="text-xl font-bold">{sikayetHedef.tur === "soru" ? "Soruyu bildir" : "Anlatımı bildir"}</h2>
          <p className="mt-2 text-sm leading-6 text-slate-400">Bildirim yalnızca yönetici incelemesinde kullanılır. İçerik otomatik olarak kaldırılmaz.</p>
          <form className="mt-5 grid gap-4" onSubmit={(e) => void sikayetGonder(e)}>
            <label className="grid gap-2 text-sm font-semibold">Bildirim nedeni
              <select value={sikayetSebebi} onChange={(e) => setSikayetSebebi(e.target.value)} className={kutu}>{SIKAYET_SEBEPLERI.map((sebep) => <option key={sebep}>{sebep}</option>)}</select>
            </label>
            <label className="grid gap-2 text-sm font-semibold">Açıklama (isteğe bağlı)
              <textarea value={sikayetAciklamasi} onChange={(e) => setSikayetAciklamasi(e.target.value)} rows={3} maxLength={500} placeholder="Yöneticiye yardımcı olacak kısa bilgi" className={kutu} />
            </label>
            <div className="flex flex-wrap justify-end gap-3">
              <button type="button" onClick={() => setSikayetHedef(null)} className="min-h-11 rounded-xl border border-white/15 px-4 text-sm font-semibold text-slate-300">Vazgeç</button>
              <button type="submit" disabled={!!islemde[`sikayet-${sikayetHedef.id}`]} className="min-h-11 rounded-xl bg-rose-500 px-4 text-sm font-bold text-white disabled:opacity-50">{islemde[`sikayet-${sikayetHedef.id}`] ? "Gönderiliyor…" : "Yöneticiye gönder"}</button>
            </div>
          </form>
        </section>
      </div>}
    </main>
  );
}
