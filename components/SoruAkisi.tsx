"use client";

import { etiketleriAyir } from "@/lib/etiket";
import Hikayeler from "@/components/hikaye/Hikayeler";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useYetkilerDurumu } from "@/lib/abonelik";
import { DERSLER, DERS_LISTESI } from "@/lib/dersler";
import { tumSatirlar } from "@/lib/tum-satirlar";
import AcilisEkrani from "@/components/AcilisEkrani";
import { parcala } from "@/lib/parcala";
import { akisOnbellegi, akisiSakla } from "@/lib/akis-onbellek";
import SoruKarti from "@/components/soru/SoruKarti";
import AnlatimKisitiUyarisi from "@/components/soru/AnlatimKisitiUyarisi";
import SikayetPenceresi from "@/components/soru/SikayetPenceresi";
import SoruSorFormu from "@/components/soru/SoruSorFormu";
import { type Soru, type Anlatim, type Oy, type AnlatimItibari, type Kisit, type Profil, type SikayetHedef } from "@/components/soru/tipler";
import PaylasPaneli from "@/components/PaylasPaneli";
import SoruFiltreleri from "@/components/SoruFiltreleri";
import type { SoruSablonu } from "@/lib/soru-sablonlari";


const ILK_SEBEP = "Yanlış veya yanıltıcı bilgi";
const SAYFA_BOYUTU = 20;

export default function Sorular({ mode = "home" }: { mode?: "home" | "discover" | "create" }) {
  const router = useRouter();
  const { yetkiler, hata: soruSablonHatasi } = useYetkilerDurumu();
  const soruSablonYetkisi = !!yetkiler?.includes("soru_sablonlari");
  const [ilk] = useState(akisOnbellegi);
  // True only when the app itself is opening on this page, not on later tab switches.
  const [acilista] = useState(() => typeof window === "undefined" || performance.now() < 8000);
  const [sorular, setSorular] = useState<Soru[]>(ilk?.sorular ?? []);
  const [anlatimlar, setAnlatimlar] = useState<Anlatim[]>(ilk?.anlatimlar ?? []);
  const [oylar, setOylar] = useState<Oy[]>(ilk?.oylar ?? []);
  const [itibarlar, setItibarlar] = useState<Record<string, AnlatimItibari>>(ilk?.itibarlar ?? {});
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
  const [etiketMetni, setEtiketMetni] = useState("");
  const [yeniAnlatim, setYeniAnlatim] = useState<Record<string, string>>({});
  const [mesaj, setMesaj] = useState("");
  const [profilEksik, setProfilEksik] = useState(false);
  const [profiller, setProfiller] = useState<Record<string, Profil>>(ilk?.profiller ?? {});
  const [anlatimHata, setAnlatimHata] = useState<Record<string, string>>({});
  const [duzenlenenSoruId, setDuzenlenenSoruId] = useState("");
  const [soruDersTaslak, setSoruDersTaslak] = useState("");
  const [soruKonuTaslak, setSoruKonuTaslak] = useState("");
  const [soruBaslikTaslak, setSoruBaslikTaslak] = useState("");
  const [soruAciklamaTaslak, setSoruAciklamaTaslak] = useState("");
  const [soruSablonu, setSoruSablonu] = useState<SoruSablonu | "">("");
  const [duzenlenenAnlatimId, setDuzenlenenAnlatimId] = useState("");
  const [anlatimTaslak, setAnlatimTaslak] = useState("");
  const deepLinkRef = useRef("");
  const [mesajTuru, setMesajTuru] = useState<"hata" | "bilgi">("hata");
  const [yukleniyor, setYukleniyor] = useState(!ilk);
  const [kaydedilenler, setKaydedilenler] = useState<Set<string>>(ilk?.kaydedilenler ?? new Set());
  const [paylasilan, setPaylasilan] = useState<Soru | null>(null);
  const [islemde, setIslemde] = useState<Record<string, boolean>>({});
  const islemdeRef = useRef<Set<string>>(new Set());
  const [sikayetHedef, setSikayetHedef] = useState<SikayetHedef | null>(null);
  const [sikayetSebebi, setSikayetSebebi] = useState(ILK_SEBEP);
  const [sikayetAciklamasi, setSikayetAciklamasi] = useState("");
  const [sayfa, setSayfa] = useState({ anahtar: "", adet: SAYFA_BOYUTU });
  const [dahaVar, setDahaVar] = useState(false);
  const istekNoRef = useRef(0);
  const uygulananRef = useRef(0);
  const sonAramaRef = useRef("");

  // A changed filter starts again from the first page.
  const filtreAnahtari = JSON.stringify([filtreDers, filtreKonu, filtreZaman, filtreDurum, sirala, arama.trim()]);
  const adet = sayfa.anahtar === filtreAnahtari ? sayfa.adet : SAYFA_BOYUTU;
  const sorguRef = useRef({ filtreDers, filtreKonu, filtreZaman, filtreDurum, sirala, arama, adet });
  const anlatimOyDagilimi = useMemo(() => {
    const dagilim = new Map<string, { faydali: number; yetersiz: number; yanlis: number }>();
    for (const oy of oylar) {
      const sayilar = dagilim.get(oy.anlatim_id) ?? { faydali: 0, yetersiz: 0, yanlis: 0 };
      sayilar[oy.oy_turu] += 1;
      dagilim.set(oy.anlatim_id, sayilar);
    }
    return dagilim;
  }, [oylar]);

  const bildir = useCallback((metin: string, tur: "hata" | "bilgi" = "hata") => {
    setMesaj(metin);
    setMesajTuru(tur);
  }, []);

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

  // KAI Koç can send a question here already filled in (?baslik=...&ders=...).
  useEffect(() => {
    if (mode !== "create") return;
    const p = new URLSearchParams(window.location.search);
    const b = p.get("baslik");
    const d = p.get("ders");
    // The address bar is only readable in the browser, so the fields are filled after the first render.
    queueMicrotask(() => {
      if (b) setBaslik(b.slice(0, 200));
      if (d && DERSLER[d]) { setDers(d); setKonu(DERSLER[d][0]); }
    });
  }, [mode]);

  // Messages on the feed pages show as a toast and fade after a few seconds.
  useEffect(() => {
    if (!mesaj || mode === "create") return;
    const zamanlayici = setTimeout(() => setMesaj(""), 5000);
    return () => clearTimeout(zamanlayici);
  }, [mesaj, mode]);
  
  const verileriGetir = useCallback(async () => {
    const istekNo = ++istekNoRef.current;
    const kisitSorgusu = supabase.rpc("anlatim_kisit_durumu");
    if (mode === "create") {
      const kisit = await kisitSorgusu;
      setAnlatimKisiti(((kisit.data ?? []) as Kisit[])[0] ?? null);
      return;
    }

    // Read through the ref: realtime callbacks keep the first render's closure.
    const q = sorguRef.current;
    const sorguAnahtari = JSON.stringify(q);
    // Drop a result only if the query changed or a newer one already arrived. A realtime
    // refresh must not throw away the first load that is still on its way.
    const eskidi = () => istekNo < uygulananRef.current || JSON.stringify(sorguRef.current) !== sorguAnahtari;
    const gun = q.filtreZaman === "gun" ? 1 : q.filtreZaman === "hafta" ? 7 : q.filtreZaman === "ay" ? 30 : 0;
    const [s, kisit, engelSonucu] = await Promise.all([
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
      // Blocked authors: akis_sorulari skips them, this covers shared links and answers.
      supabase.from("dm_engellemeleri").select("engellenen_id"),
    ]);
    if (eskidi()) return;
    setAnlatimKisiti(((kisit.data ?? []) as Kisit[])[0] ?? null);
    if (s.error) {
      bildir("Sorular yüklenemedi. Sayfayı yenileyip tekrar dene.");
      setYukleniyor(false);
      return;
    }
    const gelen = (s.data ?? []) as Soru[];
    let liste = gelen.slice(0, q.adet);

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

    const engelliler = new Set((engelSonucu.data ?? []).map((x) => x.engellenen_id as string));
    liste = liste.filter((x) => !engelliler.has(x.kullanici_id));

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
          supabase.from("profil_kartlari").select("kullanici_id, takma_ad, avatar_url, avatar_cerceve_yolu").in("kullanici_id", idler)
            .order("kullanici_id")
            .range(bas, son))),
      parcala(kisiIdleri, (idler) =>
        tumSatirlar<AnlatimItibari>((bas, son) =>
          supabase.from("profil_anlatim_itibari").select("kullanici_id, anlatim_sayisi, oy_sayisi, faydali_sayisi, yetersiz_sayisi, yanlis_sayisi, guven_yuzdesi, rozet, olumsuz_rozet").in("kullanici_id", idler)
            .order("kullanici_id")
            .range(bas, son))),
    ]);
    if (eskidi()) return;
    uygulananRef.current = istekNo;

    setSorular(liste);
    setDahaVar(gelen.length > q.adet);
    if (a.data) setAnlatimlar(a.data.filter((x) => !engelliler.has(x.kullanici_id)));
    if (o.data) setOylar(o.data);
    if (r.data) setItibarlar(Object.fromEntries(r.data.map((item) => [item.kullanici_id, item])));
    if (p.data) setProfiller(Object.fromEntries(p.data.map((x) => [x.kullanici_id, x])));
    if (k.data) setKaydedilenler(new Set(k.data.map((x) => x.soru_id)));
    setYukleniyor(false);

    const { data: oturum } = await supabase.auth.getSession();
    if (filtresiz && oturum.session && a.data && o.data && p.data && r.data && k.data) {
      akisiSakla({
        benimId: oturum.session.user.id,
        sorular: liste,
        anlatimlar: a.data.filter((x) => !engelliler.has(x.kullanici_id)),
        oylar: o.data,
        profiller: Object.fromEntries(p.data.map((x) => [x.kullanici_id, x])),
        itibarlar: Object.fromEntries(r.data.map((x) => [x.kullanici_id, x])),
        kaydedilenler: new Set(k.data.map((x) => x.soru_id)),
      });
    }
  }, [bildir, mode]);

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
      const { data: oturum } = await supabase.auth.getSession();
      const data = { user: oturum.session?.user };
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
  }, [router, verileriGetir]);

  // First load, filter changes and "load more". Short delay while typing.
  useEffect(() => {
    sorguRef.current = { filtreDers, filtreKonu, filtreZaman, filtreDurum, sirala, arama, adet };
    if (!benimId) return;
    // Wait only while the user is typing a search.
    const bekle = arama !== sonAramaRef.current ? 250 : 0;
    sonAramaRef.current = arama;
    const zamanlayici = setTimeout(() => void verileriGetir(), bekle);
    return () => clearTimeout(zamanlayici);
  }, [benimId, filtreDers, filtreKonu, filtreZaman, filtreDurum, sirala, arama, adet, verileriGetir]);

  async function soruEkle() {
    await tekSeferde("soru-ekle", async () => {
      bildir("");
      if (baslik.trim().length < 5) {
        bildir("Başlık en az 5 karakter olmalı.");
        return;
      }
      const etiketler = etiketleriAyir(etiketMetni);
      const { data, error } = await supabase
        .from("sorular")
        // Only sent when written, so asking keeps working before the database update.
        .insert({ ders, konu, baslik, aciklama, ...(soruSablonYetkisi && soruSablonu ? { soru_sablonu: soruSablonu } : {}), ...(etiketler.length ? { etiketler } : {}) })
        .select("id")
        .single();
      if (error) {
        bildir(error.message.includes("DESTEKCI_GEREKLI")
          ? "Soru şablonlarını kullanmak için aktif Destekçi üyeliği gerekli."
          : "Soru paylaşılamadı, tekrar dene.");
        return;
      }
      setBaslik("");
      setAciklama("");
      setEtiketMetni("");
      setSoruSablonu("");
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
      const { error } = await supabase.from("sorular").update({
        ders: soruDersTaslak,
        konu: soruKonuTaslak,
        baslik: baslikYeni,
        aciklama: soruAciklamaTaslak.trim() || null,
        ...(soruSablonYetkisi ? { soru_sablonu: soruSablonu || null } : {}),
      }).eq("id", soruId);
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
    setSikayetSebebi(ILK_SEBEP);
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
      if (error) bildir("Şikâyet gönderilemedi. Biraz sonra tekrar dene.");
      else { setSikayetHedef(null); bildir("Şikâyetin yönetici incelemesine gönderildi.", "bilgi"); }
    });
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

  
  return (
    <main data-app-theme="light" className={`mx-auto grid min-h-dvh w-full grid-cols-1 content-start gap-5 px-4 pt-6 pb-28 text-slate-100 sm:px-6 sm:pt-8 xl:px-8 xl:pt-10 ${mode === "create" ? "max-w-3xl" : "max-w-xl"}`}>
      {yukleniyor && acilista && mode !== "create" && <AcilisEkrani azami={2500} />}
      {anlatimKisiti && <AnlatimKisitiUyarisi {...{ anlatimKisiti, itirazTaslagi, setItirazTaslagi, itirazEt }} />}
      {mode === "home" && <header className="col-span-full flex items-center justify-between border-b border-white/10 pb-4">
        <div><h1 className="text-xl font-bold text-slate-100">Akış</h1><p className="mt-0.5 text-sm text-slate-400">Topluluğun paylaştığı sorular</p></div>
        <Link href="/soru-ekle" aria-label="Soru paylaş" className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-blue-600 text-2xl font-medium text-on-accent transition hover:bg-blue-500">+</Link>
      </header>}
      {mode === "home" && <Hikayeler />}
   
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
            .sort((x, y) => {
              const xOy = anlatimOyDagilimi.get(x.id) ?? { faydali: 0, yetersiz: 0, yanlis: 0 };
              const yOy = anlatimOyDagilimi.get(y.id) ?? { faydali: 0, yetersiz: 0, yanlis: 0 };
              return yOy.faydali - xOy.faydali
                || xOy.yanlis - yOy.yanlis
                || xOy.yetersiz - yOy.yetersiz
                || new Date(y.olusturma_tarihi).getTime() - new Date(x.olusturma_tarihi).getTime();
            });

          return (
            <SoruKarti
              key={s.id}
              profil={profiller[s.kullanici_id]}
              kayitli={kaydedilenler.has(s.id)}
              paylas={() => setPaylasilan(s)}
              duzenleniyor={duzenlenenSoruId === s.id}
              duzenlemeyiAc={() => { setDuzenlenenSoruId(s.id); setSoruDersTaslak(s.ders); setSoruKonuTaslak(s.konu); setSoruBaslikTaslak(s.baslik); setSoruAciklamaTaslak(s.aciklama ?? ""); setSoruSablonu(s.soru_sablonu ?? ""); }}
              duzenlemeyiKapat={() => setDuzenlenenSoruId("")}
              soruSablonu={soruSablonu}
              setSoruSablonu={setSoruSablonu}
              soruSablonYetkisi={soruSablonYetkisi}
              kisitli={!!anlatimKisiti}
              taslak={yeniAnlatim[s.id] ?? ""}
              setTaslak={(v) => setYeniAnlatim((x) => ({ ...x, [s.id]: v }))}
              anlatimHatasi={anlatimHata[s.id]}
              {...{ s, buSorununAnlatimlari, oylar, profiller, itibarlar, benimId, islemde, kaydetDegistir, soruDersTaslak, setSoruDersTaslak, soruKonuTaslak, setSoruKonuTaslak, soruBaslikTaslak, setSoruBaslikTaslak, soruAciklamaTaslak, setSoruAciklamaTaslak, soruGuncelle, soruSil, sikayetEt, duzenlenenAnlatimId, setDuzenlenenAnlatimId, anlatimTaslak, setAnlatimTaslak, anlatimGuncelle, anlatimSil, oyVer, anlatimEkle }}
            />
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

      {mode === "create" && <SoruSorFormu paylasiliyor={!!islemde["soru-ekle"]} {...{ ders, setDers, konu, setKonu, baslik, setBaslik, aciklama, setAciklama, etiketMetni, setEtiketMetni, soruSablonu, setSoruSablonu, soruSablonYetkisi, soruSablonHatasi, soruEkle, mesaj, mesajTuru }} />}
      {sikayetHedef && <SikayetPenceresi kapat={() => setSikayetHedef(null)} gonderiliyor={!!islemde[`sikayet-${sikayetHedef.id}`]} {...{ sikayetHedef, sikayetGonder, sikayetSebebi, setSikayetSebebi, sikayetAciklamasi, setSikayetAciklamasi }} />}
    </main>
  );
}
