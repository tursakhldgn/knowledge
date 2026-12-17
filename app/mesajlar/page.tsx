"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import {
  cihazKimliginiOku,
  dmAnahtarParmakIzi,
  dmMesajiniCoz,
  dmMesajiniSifrele,
  MESSAGE_PREFIX,
} from "@/lib/dm-encryption";
import type { DmIdentity } from "@/lib/dm-encryption";
import SohbetListesi from "@/components/mesajlar/SohbetListesi";
import SohbetPenceresi from "@/components/mesajlar/SohbetPenceresi";
import SikayetPenceresi from "@/components/mesajlar/SikayetPenceresi";
import type { EngelDurumu, Kisi, Mesaj } from "@/components/mesajlar/tipler";

const MESAJ_SAYFA_BOYUTU = 20;

async function mesajlariCoz(mesajlar: Mesaj[], benimId: string, karsiId: string, kimlik: DmIdentity | null, karsiAnahtar: string) {
  return Promise.all(mesajlar.map(async (mesaj) => {
    if (!mesaj.icerik.startsWith(MESSAGE_PREFIX)) return { ...mesaj, sifreli: false };
    if (!kimlik || !karsiAnahtar) return { ...mesaj, icerik: "Şifreli mesaj · bu cihazda açılamıyor", sifreli: true };
    try {
      const cozulmus = await dmMesajiniCoz(mesaj.icerik, benimId, karsiId, kimlik, karsiAnahtar);
      return { ...mesaj, icerik: cozulmus.content, sifreli: cozulmus.encrypted };
    } catch {
      return { ...mesaj, icerik: "Şifre çözülemedi · kurtarma parolanı kontrol et", sifreli: true };
    }
  }));
}

export default function Mesajlar() {
  const router = useRouter();
  const [benimId, setBenimId] = useState("");
  const [kisiler, setKisiler] = useState<Kisi[]>([]);
  const [tumMesajlar, setTumMesajlar] = useState<Mesaj[]>([]);
  const [aktifMesajlar, setAktifMesajlar] = useState<Mesaj[]>([]);
  const [eskiMesajlarVar, setEskiMesajlarVar] = useState(false);
  const [eskiMesajlarYukleniyor, setEskiMesajlarYukleniyor] = useState(false);
  const [secilenId, setSecilenId] = useState("");
  const [arama, setArama] = useState("");
  const [taslak, setTaslak] = useState("");
  const [yukleniyor, setYukleniyor] = useState(true);
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [engelDurumu, setEngelDurumu] = useState<EngelDurumu>("yok");
  const [engelSistemiHazir, setEngelSistemiHazir] = useState(true);
  const [engelGuncelleniyor, setEngelGuncelleniyor] = useState(false);
  const [cevrimiciKullanicilar, setCevrimiciKullanicilar] = useState<Set<string>>(new Set());
  const [karsiYaziyor, setKarsiYaziyor] = useState(false);
  const [titretmeIzni, setTitretmeIzni] = useState(false);
  const [titretmeSonuc, setTitretmeSonuc] = useState("");
  const [titretmeGonderiliyor, setTitretmeGonderiliyor] = useState(false);
  const [sikayetMesajiId, setSikayetMesajiId] = useState("");
  const [sikayetNedeni, setSikayetNedeni] = useState("spam");
  const [sikayetAciklama, setSikayetAciklama] = useState("");
  const [sikayetGonderiliyor, setSikayetGonderiliyor] = useState(false);
  const [sikayetBilgisi, setSikayetBilgisi] = useState("");
  const [sifrelemeDurumu, setSifrelemeDurumu] = useState<"yukleniyor" | "kurulum" | "kilitli" | "hazir" | "hata">("yukleniyor");
  const [sifrelemeHatasi, setSifrelemeHatasi] = useState("");
  const [karsiAnahtar, setKarsiAnahtar] = useState("");
  const [karsiParmakIzi, setKarsiParmakIzi] = useState("");
  const [hata, setHata] = useState("");
  const mesajSonu = useRef<HTMLDivElement>(null);
  const mesajKutusu = useRef<HTMLDivElement>(null);
  const aktifMesajlarRef = useRef<Mesaj[]>([]);
  const eskiMesajlarVarRef = useRef(false);
  const eskiMesajlarYukleniyorRef = useRef(false);
  const mesajKaydirmaRef = useRef<{ height: number; top: number } | null>(null);
  const altaKaydirRef = useRef(false);
  const aktifSohbetRef = useRef("");
  const urlSohbetiAcildi = useRef(false);
  const dmKimligiRef = useRef<DmIdentity | null>(null);
  const karsiAnahtarRef = useRef("");
  const typingKanaliRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const typingKanaliHazirRef = useRef(false);
  const sonYaziyorSinyaliRef = useRef(0);
  const karsiYaziyorZamanlayiciRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const titretmeSonGonderimRef = useRef<Record<string, number>>({});


  useEffect(() => {
    let aktif = true;
    if (!karsiAnahtar) return;
    void dmAnahtarParmakIzi(karsiAnahtar).then((fingerprint) => {
      if (aktif) setKarsiParmakIzi(fingerprint);
    }).catch(() => {
      if (aktif) setKarsiParmakIzi("");
    });
    return () => { aktif = false; };
  }, [karsiAnahtar]);

  const secilenKisi = kisiler.find((kisi) => kisi.kullanici_id === secilenId);
  const sohbetBasladi = aktifMesajlar.length > 0;
  const karsiYaziyorGoster = karsiYaziyor && !!benimId && !!secilenId && sohbetBasladi && engelDurumu === "yok";

  useEffect(() => {
    if (!benimId) return;
    let etkin = true;
    void supabase
      .from("dm_titretme_izinleri")
      .select("etkin")
      .eq("kullanici_id", benimId)
      .maybeSingle()
      .then(({ data }) => {
        if (!etkin) return;
        setTitretmeIzni(data?.etkin ?? false);
      });
    return () => { etkin = false; };
  }, [benimId]);

  useEffect(() => {
    if (!benimId) return;
    const durumGuncelle = (event: Event) => {
      const durum = (event as CustomEvent<Record<string, { kullanici_id?: string }[]>>).detail ?? {};
      const cevrimiciler = new Set(
        Object.values(durum).flatMap((oturumlar) => oturumlar.map((oturum) => oturum.kullanici_id).filter((id): id is string => !!id))
      );
      setCevrimiciKullanicilar(cevrimiciler);
    };
    window.addEventListener("knowledge:dm-presence-sync", durumGuncelle);
    return () => window.removeEventListener("knowledge:dm-presence-sync", durumGuncelle);
  }, [benimId]);

  useEffect(() => {
    if (!benimId || !secilenId || !sohbetBasladi || engelDurumu !== "yok") {
      typingKanaliRef.current = null;
      typingKanaliHazirRef.current = false;
      return;
    }

    let etkin = true;
    const kanal = supabase
      .channel(`knowledge:dm:typing:${secilenId}`, { config: { private: true } })
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        if (!etkin || payload?.senderId !== secilenId) return;
        setKarsiYaziyor(true);
        if (karsiYaziyorZamanlayiciRef.current) clearTimeout(karsiYaziyorZamanlayiciRef.current);
        karsiYaziyorZamanlayiciRef.current = setTimeout(() => setKarsiYaziyor(false), 2500);
      })
      .subscribe((durum) => {
        typingKanaliHazirRef.current = durum === "SUBSCRIBED";
        if (durum === "SUBSCRIBED") typingKanaliRef.current = kanal;
      });

    return () => {
      etkin = false;
      if (typingKanaliRef.current === kanal) typingKanaliRef.current = null;
      typingKanaliHazirRef.current = false;
      if (karsiYaziyorZamanlayiciRef.current) clearTimeout(karsiYaziyorZamanlayiciRef.current);
      void supabase.removeChannel(kanal);
    };
  }, [benimId, secilenId, sohbetBasladi, engelDurumu]);

  async function titretmeGonder() {
    if (!benimId || !secilenKisi || !titretmeIzni || titretmeGonderiliyor) return;
    if (!cevrimiciKullanicilar.has(secilenKisi.kullanici_id)) {
      setTitretmeSonuc("Bu kişi şu anda çevrimiçi görünmüyor.");
      return;
    }
    const simdi = Date.now();
    const sonGonderim = titretmeSonGonderimRef.current[secilenKisi.kullanici_id] ?? 0;
    if (simdi - sonGonderim < 30_000) {
      setTitretmeSonuc("Aynı kişiye yeniden titreşim göndermek için 30 saniye bekle.");
      return;
    }

    setTitretmeGonderiliyor(true);
    setTitretmeSonuc("");
    const { error } = await supabase.rpc("dm_titretme_gonder", { p_alici_id: secilenKisi.kullanici_id });
    setTitretmeGonderiliyor(false);
    if (error) {
      const mesaj = error.message;
      setTitretmeSonuc(mesaj.includes("IKI_TARAF_ONAYI")
        ? "Bu özellik için ikinizin de titreşim iznini açması gerekiyor."
        : mesaj.includes("COK_SIK")
          ? "Aynı kişiye yeniden göndermek için 30 saniye bekle."
          : mesaj.includes("ALICI_LIMITI")
            ? "Bu kullanıcı son bir dakikada yeterince titreşim aldı. Daha sonra tekrar dene."
          : mesaj.includes("ONCE_SOHBET")
            ? "Titreşim göndermeden önce bu kişiyle en az bir mesajlaşma başlat."
            : mesaj.includes("ENGEL_VAR")
              ? "Engel bulunan sohbetlerde titreşim gönderilemez."
              : "Titreşim gönderilemedi. Biraz sonra tekrar dene.");
      return;
    }
    titretmeSonGonderimRef.current[secilenKisi.kullanici_id] = simdi;
    setTitretmeSonuc(`@${secilenKisi.takma_ad} kişisine titreşim gönderildi.`);
  }

  function taslakDegisti(yeniTaslak: string) {
    setTaslak(yeniTaslak);
    if (!yeniTaslak.trim() || !typingKanaliRef.current || !typingKanaliHazirRef.current) return;
    const simdi = Date.now();
    if (simdi - sonYaziyorSinyaliRef.current < 1500) return;
    sonYaziyorSinyaliRef.current = simdi;
    void typingKanaliRef.current.send({ type: "broadcast", event: "typing", payload: { senderId: benimId } });
  }

  const okunmayanlariIsaretle = useCallback(async (gonderenId: string, aliciId: string) => {
    if (!gonderenId || !aliciId || gonderenId === aliciId) return;
    const { error } = await supabase
      .from("mesajlar")
      .update({ okundu_at: new Date().toISOString() })
      .eq("gonderen_id", gonderenId)
      .eq("alici_id", aliciId)
      .is("okundu_at", null);
    if (error) setHata("Mesajların okundu bilgisi güncellenemedi.");
  }, []);

  const sonSohbetler = useMemo(() => {
    const sonlar = new Map<string, Mesaj>();
    [...tumMesajlar]
      .sort((a, b) => Date.parse(b.olusturma_tarihi) - Date.parse(a.olusturma_tarihi))
      .forEach((mesaj) => {
        const digerId = mesaj.gonderen_id === benimId ? mesaj.alici_id : mesaj.gonderen_id;
        if (!sonlar.has(digerId)) sonlar.set(digerId, mesaj);
      });
    return [...sonlar.entries()]
      .map(([kullaniciId, mesaj]) => ({ kisi: kisiler.find((k) => k.kullanici_id === kullaniciId), mesaj }))
      .filter((sohbet): sohbet is { kisi: Kisi; mesaj: Mesaj } => !!sohbet.kisi)
      .sort((a, b) => Date.parse(b.mesaj.olusturma_tarihi) - Date.parse(a.mesaj.olusturma_tarihi));
  }, [tumMesajlar, kisiler, benimId]);

  const aramaSonuclari = useMemo(() => {
    const sorgu = arama.trim().replace(/^@/, "").toLocaleLowerCase("tr-TR");
    if (!sorgu) return [];
    return kisiler.filter((kisi) => kisi.takma_ad.toLocaleLowerCase("tr-TR").includes(sorgu)).slice(0, 8);
  }, [arama, kisiler]);

  const sifrelemeAnahtarlariniYukle = useCallback(async (uid: string) => {
    setSifrelemeDurumu("yukleniyor");
    setSifrelemeHatasi("");
    try {
      const [publicResult, backupResult] = await Promise.all([
        supabase.from("dm_acik_anahtarlar").select("acik_anahtar").eq("kullanici_id", uid).maybeSingle(),
        supabase.from("dm_anahtar_yedekleri").select("tuz, iv, sifreli_ozel_anahtar").eq("kullanici_id", uid).maybeSingle(),
      ]);
      if (publicResult.error || backupResult.error) throw new Error("Şifreleme ayarları yüklenemedi. Biraz sonra tekrar dene.");
      if (!publicResult.data && !backupResult.data) {
        dmKimligiRef.current = null;
        setSifrelemeDurumu("kurulum");
        return;
      }
      if (!publicResult.data || !backupResult.data) throw new Error("Şifreleme anahtarı kaydı eksik. Destek için site yöneticisine bildir.");

      const localIdentity = await cihazKimliginiOku(uid);
      if (localIdentity?.publicKey === publicResult.data.acik_anahtar) {
        dmKimligiRef.current = localIdentity;
        setSifrelemeDurumu("hazir");
      } else {
        dmKimligiRef.current = null;
        setSifrelemeDurumu("kilitli");
      }
    } catch (error) {
      dmKimligiRef.current = null;
      setSifrelemeDurumu("hata");
      setSifrelemeHatasi(error instanceof Error ? error.message : "Şifreleme anahtarı yüklenemedi.");
    }
  }, []);

  const sohbetMesajlariniGetir = useCallback(async (uid: string, digerId: string, eski = false, engeliKontrolEt = true) => {
    if (eski && (!eskiMesajlarVarRef.current || eskiMesajlarYukleniyorRef.current)) return;
    if (eski) {
      eskiMesajlarYukleniyorRef.current = true;
      setEskiMesajlarYukleniyor(true);
    }

    if (engeliKontrolEt) {
      const { data: engel, error: engelHatasi } = await supabase.rpc("dm_engel_durumu", { p_kullanici_id: digerId });
      if (aktifSohbetRef.current !== digerId) return;
      if (!engelHatasi) {
        setEngelSistemiHazir(true);
        setEngelDurumu(engel as EngelDurumu);
        if (engel !== "yok") {
          setAktifMesajlar([]);
          aktifMesajlarRef.current = [];
          eskiMesajlarVarRef.current = false;
          setEskiMesajlarVar(false);
          if (eski) {
            eskiMesajlarYukleniyorRef.current = false;
            setEskiMesajlarYukleniyor(false);
          }
          return;
        }
      } else {
        setEngelSistemiHazir(false);
      }
    }

    const yukluMesajlar = aktifMesajlarRef.current;
    const ilkYuklenis = !eski && yukluMesajlar.length === 0;
    let sorgu = supabase
      .from("mesajlar")
      .select("id, gonderen_id, alici_id, icerik, olusturma_tarihi, okundu_at")
      .order("olusturma_tarihi", { ascending: false })
      .order("id", { ascending: false });

    if (eski) {
      const enEski = yukluMesajlar[0];
      if (!enEski) {
        eskiMesajlarVarRef.current = false;
        setEskiMesajlarVar(false);
        eskiMesajlarYukleniyorRef.current = false;
        setEskiMesajlarYukleniyor(false);
        return;
      }
      const { olusturma_tarihi: tarih, id } = enEski;
      sorgu = sorgu.or([
        `and(gonderen_id.eq.${uid},alici_id.eq.${digerId},olusturma_tarihi.lt.${tarih})`,
        `and(gonderen_id.eq.${digerId},alici_id.eq.${uid},olusturma_tarihi.lt.${tarih})`,
        `and(gonderen_id.eq.${uid},alici_id.eq.${digerId},olusturma_tarihi.eq.${tarih},id.lt.${id})`,
        `and(gonderen_id.eq.${digerId},alici_id.eq.${uid},olusturma_tarihi.eq.${tarih},id.lt.${id})`,
      ].join(","));
    } else {
      sorgu = sorgu.or(`and(gonderen_id.eq.${uid},alici_id.eq.${digerId}),and(gonderen_id.eq.${digerId},alici_id.eq.${uid})`);
    }

    const { data, error: mesajHatasi } = await sorgu.limit(MESAJ_SAYFA_BOYUTU + 1);
    if (aktifSohbetRef.current !== digerId) return;
    if (mesajHatasi) {
      setHata(eski ? "Eski mesajlar yüklenemedi. Yeniden dene." : "Bu sohbet yüklenemedi. Tekrar dene.");
      if (eski) {
        eskiMesajlarYukleniyorRef.current = false;
        setEskiMesajlarYukleniyor(false);
      }
      return;
    }

    const sayfa = data ?? [];
    const varMi = sayfa.length > MESAJ_SAYFA_BOYUTU;
    const gorunen = sayfa.slice(0, MESAJ_SAYFA_BOYUTU).reverse();
    const cozulen = await mesajlariCoz(gorunen, uid, digerId, dmKimligiRef.current, karsiAnahtarRef.current);
    if (aktifSohbetRef.current !== digerId) return;
    eskiMesajlarVarRef.current = varMi;
    setEskiMesajlarVar(varMi);

    if (eski) {
      const kutu = mesajKutusu.current;
      if (kutu) mesajKaydirmaRef.current = { height: kutu.scrollHeight, top: kutu.scrollTop };
      const guncelMesajlar = aktifMesajlarRef.current;
      const guncelIdler = new Set(guncelMesajlar.map((mesaj) => mesaj.id));
      const birlesik = [...cozulen.filter((mesaj) => !guncelIdler.has(mesaj.id)), ...guncelMesajlar];
      aktifMesajlarRef.current = birlesik;
      setAktifMesajlar(birlesik);
      eskiMesajlarYukleniyorRef.current = false;
      setEskiMesajlarYukleniyor(false);
    } else if (ilkYuklenis) {
      aktifMesajlarRef.current = cozulen;
      altaKaydirRef.current = true;
      setAktifMesajlar(cozulen);
    } else {
      const birlesik = new Map(yukluMesajlar.map((mesaj) => [mesaj.id, mesaj]));
      cozulen.forEach((mesaj) => birlesik.set(mesaj.id, mesaj));
      const guncelMesajlar = [...birlesik.values()].sort((a, b) =>
        Date.parse(a.olusturma_tarihi) - Date.parse(b.olusturma_tarihi) || a.id.localeCompare(b.id));
      aktifMesajlarRef.current = guncelMesajlar;
      setAktifMesajlar(guncelMesajlar);
    }
    void okunmayanlariIsaretle(digerId, uid);
  }, [okunmayanlariIsaretle]);


  useEffect(() => {
    let aktif = true;
    let kanal: ReturnType<typeof supabase.channel> | null = null;
    let yenileme: ReturnType<typeof setTimeout> | undefined;
    let kullaniciId = "";

    async function sohbetleriGetir(uid: string) {
      const [kisilerSonucu, mesajlarSonucu] = await Promise.all([
        supabase
          .from("profil_kartlari")
          .select("kullanici_id, takma_ad, avatar_url, avatar_cerceve_yolu")
          .not("takma_ad", "is", null)
          .neq("kullanici_id", uid)
          .order("takma_ad")
          .limit(1000),
        supabase
          .from("mesajlar")
          .select("id, gonderen_id, alici_id, icerik, olusturma_tarihi, okundu_at")
          .or(`gonderen_id.eq.${uid},alici_id.eq.${uid}`)
          .order("olusturma_tarihi", { ascending: false })
          .limit(500),
      ]);
      if (!aktif) return;
      if (kisilerSonucu.error || mesajlarSonucu.error) {
        setHata("Mesajlar yüklenemedi. Biraz sonra tekrar dene.");
        setYukleniyor(false);
        return;
      }

      setKisiler((kisilerSonucu.data ?? []).filter((kisi): kisi is Kisi => !!kisi.takma_ad));
      setTumMesajlar((mesajlarSonucu.data ?? []).map((mesaj) =>
        mesaj.icerik.startsWith(MESSAGE_PREFIX)
          ? { ...mesaj, icerik: "", sifreli: true }
          : { ...mesaj, sifreli: false }
      ));
      setHata("");
      setYukleniyor(false);
    }

    async function basla() {
      const { data } = await supabase.auth.getUser();
      if (!aktif) return;
      if (!data.user) {
        router.replace("/giris");
        return;
      }
      kullaniciId = data.user.id;
      setBenimId(kullaniciId);
      await sifrelemeAnahtarlariniYukle(kullaniciId);
      await sohbetleriGetir(kullaniciId);

      kanal = supabase
        .channel(`kullanici-dm-mesajlari-${kullaniciId}-${crypto.randomUUID()}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "mesajlar" }, () => {
          if (yenileme) clearTimeout(yenileme);
          yenileme = setTimeout(() => {
            void sohbetleriGetir(kullaniciId);
            if (aktifSohbetRef.current) void sohbetMesajlariniGetir(kullaniciId, aktifSohbetRef.current);
          }, 150);
        })
        .subscribe();
    }

    void basla();
    return () => {
      aktif = false;
      if (yenileme) clearTimeout(yenileme);
      if (kanal) void supabase.removeChannel(kanal);
    };
  }, [router, sifrelemeAnahtarlariniYukle, sohbetMesajlariniGetir]);

  useLayoutEffect(() => {
    const kutu = mesajKutusu.current;
    const onceki = mesajKaydirmaRef.current;
    if (kutu && onceki) {
      kutu.scrollTop = onceki.top + (kutu.scrollHeight - onceki.height);
      mesajKaydirmaRef.current = null;
      return;
    }
    if (altaKaydirRef.current) {
      mesajSonu.current?.scrollIntoView({ behavior: "smooth", block: "end" });
      altaKaydirRef.current = false;
    }
  }, [aktifMesajlar]);

  function mesajKutusuKaydi() {
    const kutu = mesajKutusu.current;
    if (!kutu) return;
    altaKaydirRef.current = kutu.scrollHeight - kutu.scrollTop - kutu.clientHeight < 120;
    if (kutu.scrollTop <= 80 && eskiMesajlarVarRef.current && !eskiMesajlarYukleniyorRef.current && secilenId) {
      eskiMesajlarYukleniyorRef.current = true;
      setEskiMesajlarYukleniyor(true);
      void sohbetMesajlariniGetir(benimId, secilenId, true);
    }
  }

  const sohbetAc = useCallback(async (kisi: Kisi) => {
    setSecilenId(kisi.kullanici_id);
    aktifSohbetRef.current = kisi.kullanici_id;
    setArama("");
    setTaslak("");
    setHata("");
    setTitretmeSonuc("");
    setKarsiYaziyor(false);
    setKarsiParmakIzi("");
    setSikayetBilgisi("");
    setAktifMesajlar([]);
    mesajKaydirmaRef.current = null;
    altaKaydirRef.current = true;
    aktifMesajlarRef.current = [];
    eskiMesajlarVarRef.current = false;
    setEskiMesajlarVar(false);
    eskiMesajlarYukleniyorRef.current = false;
    setEskiMesajlarYukleniyor(false);
    setEngelDurumu("yok");
    setKarsiAnahtar("");
    karsiAnahtarRef.current = "";
    setEngelGuncelleniyor(true);
    const { data: engel, error: engelHatasi } = await supabase.rpc("dm_engel_durumu", {
      p_kullanici_id: kisi.kullanici_id,
    });
    setEngelGuncelleniyor(false);
    if (aktifSohbetRef.current !== kisi.kullanici_id) return;
    if (engelHatasi) {
      setEngelSistemiHazir(false);
    } else {
      setEngelSistemiHazir(true);
      setEngelDurumu(engel as EngelDurumu);
      if (engel !== "yok") return;
    }
    const { data: publicKeyData, error: publicKeyError } = await supabase
      .from("dm_acik_anahtarlar")
      .select("acik_anahtar")
      .eq("kullanici_id", kisi.kullanici_id)
      .maybeSingle();
    if (aktifSohbetRef.current !== kisi.kullanici_id) return;
    if (publicKeyError) {
      setKarsiAnahtar("");
      karsiAnahtarRef.current = "";
      setSifrelemeHatasi("Şifreleme anahtarları yüklenemedi. Sohbeti yeniden aç.");
    } else {
      const publicKey = publicKeyData?.acik_anahtar ?? "";
      setKarsiAnahtar(publicKey);
      karsiAnahtarRef.current = publicKey;
    }
    await sohbetMesajlariniGetir(benimId, kisi.kullanici_id, false, false);
  }, [benimId, sohbetMesajlariniGetir]);

  useEffect(() => {
    if (!benimId || !kisiler.length || urlSohbetiAcildi.current) return;
    const hedefId = new URLSearchParams(window.location.search).get("kullanici");
    if (!hedefId) {
      urlSohbetiAcildi.current = true;
      return;
    }
    const kisi = kisiler.find((item) => item.kullanici_id === hedefId);
    if (!kisi) return;
    urlSohbetiAcildi.current = true;
    const zamanlayici = window.setTimeout(() => void sohbetAc(kisi), 0);
    return () => window.clearTimeout(zamanlayici);
  }, [benimId, kisiler, sohbetAc]);

  async function mesajGonder(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!secilenKisi || !taslak.trim() || gonderiliyor || engelGuncelleniyor || engelDurumu !== "yok") return;
    if (sifrelemeDurumu !== "hazir" || !dmKimligiRef.current) {
      setHata("Mesaj göndermeden önce uçtan uca şifrelemeyi kur veya kurtarma parolanla aç.");
      return;
    }
    if (!karsiAnahtarRef.current) {
      setHata("Bu kullanıcı henüz şifreli mesajlaşmayı etkinleştirmemiş.");
      return;
    }
    setGonderiliyor(true);
    setHata("");
    const icerik = taslak.trim();
    let sifreliIcerik: string;
    try {
      sifreliIcerik = await dmMesajiniSifrele(
        icerik,
        benimId,
        secilenKisi.kullanici_id,
        dmKimligiRef.current,
        karsiAnahtarRef.current
      );
    } catch {
      setGonderiliyor(false);
      setHata("Mesaj cihazında şifrelenemedi. Sayfayı yenileyip tekrar dene.");
      return;
    }
    const { error: gondermeHatasi } = await supabase.from("mesajlar").insert({
      gonderen_id: benimId,
      alici_id: secilenKisi.kullanici_id,
      icerik: sifreliIcerik,
    });
    setGonderiliyor(false);
    if (gondermeHatasi) {
      const { data: guncelEngel, error: engelHatasi } = await supabase.rpc("dm_engel_durumu", {
        p_kullanici_id: secilenKisi.kullanici_id,
      });
      if (!engelHatasi) {
        setEngelSistemiHazir(true);
        setEngelDurumu(guncelEngel as EngelDurumu);
        if (guncelEngel !== "yok") {
          setAktifMesajlar([]);
          aktifMesajlarRef.current = [];
          eskiMesajlarVarRef.current = false;
          setEskiMesajlarVar(false);
        }
      }
      setHata("Mesaj gönderilemedi. Kullanıcı seni engellemiş olabilir; sohbeti yeniden açıp kontrol et.");
      return;
    }
    // The user may have opened another chat while this one was sending.
    if (aktifSohbetRef.current === secilenKisi.kullanici_id) setTaslak("");
    // Realtime is enabled through the migration; refresh immediately for the sender too.
    if (aktifSohbetRef.current === secilenKisi.kullanici_id) {
      await sohbetMesajlariniGetir(benimId, secilenKisi.kullanici_id, false, false);
    }
    setTumMesajlar((eski) => [
      {
        id: crypto.randomUUID(),
        gonderen_id: benimId,
        alici_id: secilenKisi.kullanici_id,
        icerik: "",
        olusturma_tarihi: new Date().toISOString(),
        okundu_at: null,
        sifreli: true,
      },
      ...eski,
    ]);
  }

  async function kullaniciyiEngelleVeyaAc() {
    if (!secilenKisi || !benimId || engelGuncelleniyor || !engelSistemiHazir) return;
    setEngelGuncelleniyor(true);
    setHata("");
    setSikayetBilgisi("");
    const engeliKaldir = engelDurumu === "ben_engelledim";
    const sonuc = engeliKaldir
      ? await supabase
          .from("dm_engellemeleri")
          .delete()
          .eq("engelleyen_id", benimId)
          .eq("engellenen_id", secilenKisi.kullanici_id)
      : await supabase.from("dm_engellemeleri").insert({
          engelleyen_id: benimId,
          engellenen_id: secilenKisi.kullanici_id,
        });
    setEngelGuncelleniyor(false);
    if (sonuc.error) {
      setHata("Engelleme işlemi yapılamadı. Biraz sonra tekrar dene.");
      return;
    }
    if (engeliKaldir) {
      void sohbetAc(secilenKisi);
      return;
    }
    setEngelDurumu("ben_engelledim");
    setAktifMesajlar([]);
    aktifMesajlarRef.current = [];
    mesajKaydirmaRef.current = null;
    eskiMesajlarVarRef.current = false;
    setEskiMesajlarVar(false);
    setTaslak("");
    setTumMesajlar((eski) => eski.filter((mesaj) =>
      !(
        (mesaj.gonderen_id === benimId && mesaj.alici_id === secilenKisi.kullanici_id) ||
        (mesaj.gonderen_id === secilenKisi.kullanici_id && mesaj.alici_id === benimId)
      )
    ));
  }

  async function dmSikayetGonder(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!secilenKisi || !sikayetMesajiId || !benimId || sikayetGonderiliyor) return;
    setSikayetGonderiliyor(true);
    setSikayetBilgisi("");
    const raporlananMesaj = aktifMesajlar.find((mesaj) => mesaj.id === sikayetMesajiId);
    const { error } = await supabase.from("dm_sikayetleri").insert({
      sikayet_eden_id: benimId,
      sikayet_edilen_id: secilenKisi.kullanici_id,
      mesaj_id: sikayetMesajiId,
      mesaj_icerigi: raporlananMesaj?.icerik ?? "",
      neden: sikayetNedeni,
      aciklama: sikayetAciklama.trim() || null,
    });
    setSikayetGonderiliyor(false);
    if (error) {
      setSikayetBilgisi(error.code === "23505"
        ? "Bu mesajı daha önce şikâyet ettin."
        : "Şikâyet gönderilemedi. Biraz sonra tekrar dene.");
      return;
    }
    setSikayetBilgisi("Şikâyetin moderasyon için iletildi.");
    setSikayetAciklama("");
  }

  return (
    <main data-app-theme="light" className="mx-auto flex min-h-[calc(100dvh-64px)] w-full max-w-screen-2xl flex-col px-3 pt-4 pb-28 text-slate-100 sm:px-6 sm:pt-7 xl:px-8">
      <header className="mb-5 border-b border-white/10 pb-4">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-300">Özel sohbetler</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">Mesajların</h1>
      </header>



      <section className="grid min-h-[65dvh] flex-1 overflow-hidden border-y border-white/10 bg-transparent lg:h-[calc(100dvh-15rem)] lg:min-h-[28rem] lg:grid-cols-[20rem_minmax(0,1fr)]">
        <SohbetListesi {...{ arama, setArama, hata, secilenKisi, aramaSonuclari, sonSohbetler, tumMesajlar, benimId, cevrimiciKullanicilar, yukleniyor, sohbetAc, secilenId }} />

        <div className={`min-h-[60dvh] min-w-0 flex-col lg:min-h-0 ${secilenKisi ? "flex" : "hidden lg:flex"}`}>
          {secilenKisi ? (
            <SohbetPenceresi
              listeyeDon={() => { setSecilenId(""); aktifSohbetRef.current = ""; }}
              sikayetAc={(mesajId) => { setSikayetMesajiId(mesajId); setSikayetNedeni("spam"); setSikayetAciklama(""); setSikayetBilgisi(""); }}
              mesajKutusuKaydi={mesajKutusuKaydi}
              {...{ secilenKisi, karsiYaziyorGoster, cevrimiciKullanicilar, sifrelemeDurumu, karsiAnahtar, karsiParmakIzi, titretmeIzni, titretmeGonder, titretmeGonderiliyor, titretmeSonuc, engelDurumu, engelSistemiHazir, kullaniciyiEngelleVeyaAc, engelGuncelleniyor, sifrelemeHatasi, aktifMesajlar, benimId, mesajSonu, mesajKutusu, eskiMesajlarVar, eskiMesajlarYukleniyor, mesajGonder, hata, taslak, taslakDegisti, gonderiliyor }}
            />
          ) : (
            <div className="m-auto max-w-sm px-6 py-16 text-center">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-cyan-300/10 text-cyan-200" aria-hidden="true">✉</span>
              <h2 className="mt-5 text-lg font-semibold">Bir sohbet seç</h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">Mevcut sohbetlerinden birini aç ya da kullanıcı adı arayarak yeni mesaj gönder.</p>
            </div>
          )}
        </div>
      </section>

      {sikayetMesajiId && secilenKisi && <SikayetPenceresi kapat={() => setSikayetMesajiId("")} {...{ secilenKisi, dmSikayetGonder, sikayetNedeni, setSikayetNedeni, sikayetAciklama, setSikayetAciklama, sikayetBilgisi, sikayetGonderiliyor }} />}
    </main>
  );
}
