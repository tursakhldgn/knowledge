"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import SosyalGiris from "@/components/giris/SosyalGiris";
import Image from "next/image";
import { supabase } from "@/lib/supabase";
import { cihazKimliginiSakla, yeniDmKimligiOlustur } from "@/lib/dm-encryption";

const SIMDIKI_YIL = new Date().getFullYear();
const CIHAZ_KAYIT_ANAHTARI = "knowledge-cihaz-kaydi-v1";

// Supabase returns English messages; show the common ones in Turkish.
function hataCevir(mesaj: string) {
  if (/invalid login credentials/i.test(mesaj)) return "E-posta veya şifre hatalı.";
  if (/email not confirmed/i.test(mesaj)) return "E-posta adresin henüz onaylanmamış. Gelen kutunu kontrol et.";
  if (/rate limit|too many|security purposes/i.test(mesaj)) return "Çok fazla deneme yaptın. Biraz bekleyip tekrar dene.";
  if (/password/i.test(mesaj)) return "Şifre kabul edilmedi. Daha uzun ve tahmin edilmesi zor bir şifre dene.";
  if (/fetch|network/i.test(mesaj)) return "Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.";
  if (/email/i.test(mesaj)) return "E-posta adresi kabul edilmedi. Adresi kontrol et.";
  return "İşlem tamamlanamadı. Biraz sonra tekrar dene.";
}

export default function Giris() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [sifre, setSifre] = useState("");
  const [sifirlamaGonderiliyor, setSifirlamaGonderiliyor] = useState(false);
  const [dmKurtarmaParolasi, setDmKurtarmaParolasi] = useState("");
  const [dmKurtarmaParolasiTekrar, setDmKurtarmaParolasiTekrar] = useState("");
  const [dogumYili, setDogumYili] = useState("");
  const [onay, setOnay] = useState(false);
  const [mesaj, setMesaj] = useState("");
  const [epostaOnerileri, setEpostaOnerileri] = useState<string[]>([]);
  const [aktifSekme, setAktifSekme] = useState<"giris" | "kayit">("giris");
  const [kayitIsleniyor, setKayitIsleniyor] = useState(false);
  const [girisIsleniyor, setGirisIsleniyor] = useState(false);
  const [sifreGorunur, setSifreGorunur] = useState(false);

  function epostaOnerileriniHazirla(adres: string) {
    const [kullanici, alan] = adres.trim().toLowerCase().split("@");
    if (!kullanici || !alan) return [];
    const kok = kullanici.replace(/[+._-]?\d+$/, "");
    return [1, 2, 3].map((sira) => `${kok || kullanici}${sira}@${alan}`);
  }

  async function kayitOl() {
    if (kayitIsleniyor) return;
    setMesaj("");
    const yil = Number(dogumYili);
    if (!yil || yil < 1900 || yil > SIMDIKI_YIL) {
      setMesaj("Geçerli bir doğum yılı yaz.");
      return;
    }
    if (SIMDIKI_YIL - yil < 15) {
      setMesaj("Bu uygulama 15 yaş ve üzeri içindir.");
      return;
    }
    if (!onay) {
      setMesaj("15 yaşından büyük olduğunu onaylamalısın.");
      return;
    }
    try {
      if (localStorage.getItem(CIHAZ_KAYIT_ANAHTARI)) {
        setMesaj("Bu cihazdan daha önce hesap oluşturulmuş. Mevcut hesabına giriş yapabilirsin.");
        return;
      }
    } catch {
      setMesaj("Bu tarayıcı cihaz kayıt bilgisini saklayamıyor. Gizli modu kapatıp tekrar dene.");
      return;
    }
    if (dmKurtarmaParolasi.length < 12) {
      setMesaj("DM kurtarma parolası en az 12 karakter olmalı.");
      return;
    }
    if (dmKurtarmaParolasi !== dmKurtarmaParolasiTekrar) {
      setMesaj("DM kurtarma parolaları aynı değil.");
      return;
    }

    // Fast UI check; the database trigger remains the authoritative, race-safe limit.
    setKayitIsleniyor(true);
    const { data: kayitAcik, error: kapasiteHata } = await supabase.rpc("erken_erisim_acik_mi");
    if (kapasiteHata) {
      setMesaj("Erken erişim durumu kontrol edilemedi. Biraz sonra tekrar dene.");
      setKayitIsleniyor(false);
      return;
    }
    if (!kayitAcik) {
      setMesaj("100 kişilik erken erişim kontenjanı doldu. İlgin için teşekkürler!");
      setKayitIsleniyor(false);
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password: sifre,
      options: {
        data: { dogum_yili: yil, yas_onayi: true },
      },
    });
    if (error) {
      // A concurrent signup may take the final slot between the check and signUp.
      const { data: halaAcik } = await supabase.rpc("erken_erisim_acik_mi");
      const tekrarKullanildi = /already registered|already exists|user already|email.*(taken|registered|exists)/i.test(error.message);
      if (tekrarKullanildi) {
        setEpostaOnerileri(epostaOnerileriniHazirla(email));
        setMesaj("Bu e-posta daha önce kullanılmış, başka bir e-posta adı dene. Şunları deneyebilirsin:");
      } else {
        setMesaj(halaAcik === false
          ? "100 kişilik erken erişim kontenjanı doldu. İlgin için teşekkürler!"
          : hataCevir(error.message));
      }
      setKayitIsleniyor(false);
      return;
    }
    if (data.user && data.user.identities?.length === 0) {
      setEpostaOnerileri(epostaOnerileriniHazirla(email));
      setMesaj("Bu e-posta daha önce kullanılmış, başka bir e-posta adı dene. Şunları deneyebilirsin:");
      setKayitIsleniyor(false);
      return;
    }
    if (data.user) {
      try {
        localStorage.setItem(CIHAZ_KAYIT_ANAHTARI, data.user.id);
      } catch {
        setMesaj("Hesap açıldı ancak bu tarayıcı cihaz kayıt bilgisini saklayamadı. Başka hesap açmamak için bu cihazda kayıt sekmesini kullanma.");
      }
    }
    if (data.session && data.user) {
      const { error: profilHata } = await supabase
        .from("profiller")
        .upsert(
          {
            kullanici_id: data.user.id,
            dogum_yili: yil,
            yas_onayi: true,
          },
          { onConflict: "kullanici_id" }
        );
      if (profilHata) {
        setMesaj("Hesabın açıldı ama profil kaydedilemedi. Giriş yapıp tekrar dene.");
        setKayitIsleniyor(false);
        return;
      }

      try {
        const { kimlik, yedek } = await yeniDmKimligiOlustur(dmKurtarmaParolasi);
        const { error: anahtarHata } = await supabase.rpc("dm_anahtar_kur", {
          p_acik_anahtar: kimlik.publicKey,
          p_tuz: yedek.salt,
          p_iv: yedek.iv,
          p_sifreli_ozel_anahtar: yedek.encryptedPrivateKey,
        });
        if (anahtarHata) throw anahtarHata;
        await cihazKimliginiSakla(data.user.id, kimlik);
      } catch {
        setMesaj("Hesabın oluşturuldu ama DM şifrelemesi bu tarayıcıda kurulamadı. Profilini tamamladıktan sonra Mesajlar sayfasından kurtarma parolanla bir kez kurabilirsin.");
        setKayitIsleniyor(false);
        return;
      }

      setKayitIsleniyor(false);
      router.push("/profil");
    } else {
      setMesaj("Kayıt oldun! E-postanı onayla, sonra giriş yap. DM şifrelemesini giriş yaptıktan sonra Mesajlar sayfasından kurabilirsin.");
      setKayitIsleniyor(false);
    }
  }

  async function sifremiUnuttum() {
    if (sifirlamaGonderiliyor) return;
    const adres = email.trim();
    if (!adres) {
      setMesaj("Önce hesabına kayıtlı e-posta adresini yaz, sonra “Şifremi unuttum”a bas.");
      return;
    }
    setSifirlamaGonderiliyor(true);
    setMesaj("");
    const { error } = await supabase.auth.resetPasswordForEmail(adres, {
      redirectTo: `${window.location.origin}/sifre-yenile`,
    });
    setSifirlamaGonderiliyor(false);
    if (error) {
      setMesaj("Sıfırlama bağlantısı gönderilemedi. Biraz sonra tekrar dene.");
      return;
    }
    setMesaj("Bu adrese kayıtlı bir hesap varsa şifre sıfırlama bağlantısı gönderdik. Gelen kutunu (ve gereksiz klasörünü) kontrol et; bağlantıyı bu cihazda, bu tarayıcıda aç.");
  }

  async function girisYap() {
    if (girisIsleniyor) return;
    setGirisIsleniyor(true);
    setMesaj("");
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password: sifre,
    });
    if (error) {
      setMesaj(hataCevir(error.message));
      setGirisIsleniyor(false);
      return;
    }

    const { data: profil, error: profilOkumaHata } = await supabase
      .from("profiller")
      .select("kullanici_id")
      .eq("kullanici_id", data.user.id)
      .maybeSingle();

    if (profilOkumaHata) {
      setMesaj("Profil kontrol edilemedi. Tekrar dene.");
      setGirisIsleniyor(false);
      return;
    }

    if (!profil) {
      const yil = Number(data.user.user_metadata?.dogum_yili);
      if (yil && data.user.user_metadata?.yas_onayi === true) {
        const { error: profilHata } = await supabase.from("profiller").upsert(
          {
            kullanici_id: data.user.id,
            dogum_yili: yil,
            yas_onayi: true,
          },
          { onConflict: "kullanici_id" }
        );

        if (profilHata) {
          setMesaj("Profil oluşturulamadı. Tekrar dene.");
          setGirisIsleniyor(false);
          return;
        }
      }
      router.push("/profil");
      return;
    }

    router.push("/sorular");
  }

  const kutu =
    "mt-2 w-full rounded-2xl border border-white/10 bg-slate-950 px-4 py-3.5 text-base text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-blue-400 focus:ring-2 focus:ring-blue-400/25";
  const baglanti = "font-semibold text-blue-300 hover:underline disabled:opacity-60";
  const kayitModu = aktifSekme === "kayit";

  return (
    <main data-app-theme="light" className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-slate-950 px-3 py-10 text-slate-100">
      {/* Faceted background */}
      <div aria-hidden="true" className="absolute inset-0">
        <div className="absolute inset-x-0 top-0 h-72 bg-blue-500/10 [clip-path:polygon(0_0,62%_0,46%_72%,0_55%)]" />
        <div className="absolute inset-x-0 top-0 h-80 bg-blue-600/15 [clip-path:polygon(64%_0,100%_0,100%_100%,47%_62%)]" />
      </div>

      <section className="relative w-full max-w-md rounded-[2rem] border border-white/10 bg-slate-900/95 px-7 py-11 shadow-2xl backdrop-blur-xl sm:px-9">
        <Image src="/knowledge-mark.png" alt="Knowledge logosu" width={720} height={508} priority className="mx-auto h-auto w-28" />
        <h1 className="mt-5 text-center text-3xl font-bold">{kayitModu ? "Hesabını oluştur" : "Tekrar hoş geldin"}</h1>
        <p className="mt-2 text-center text-slate-400">{kayitModu ? "Ücretsiz katıl" : "Devam etmek için giriş yap"}</p>
        {kayitModu && <p className="mt-3 text-center text-xs leading-5 text-slate-400">Erken erişim 100 kişiyle sınırlı. Bu cihazdan yalnızca bir hesap oluşturulabilir.</p>}

        <form className="mt-9 flex flex-col gap-6 text-sm font-semibold text-slate-300" onSubmit={(e) => { e.preventDefault(); if (kayitModu) void kayitOl(); else void girisYap(); }}>
          <label>E-posta
            <input className={kutu} type="email" autoComplete="email" placeholder="ornek@eposta.com" value={email} onChange={(e) => { setEmail(e.target.value); setEpostaOnerileri([]); setMesaj(""); }} required />
          </label>
          <div>
            <label htmlFor="sifre">Şifre</label>
            <div className="relative">
              <input id="sifre" className={kutu + " pr-20"} type={sifreGorunur ? "text" : "password"} autoComplete={kayitModu ? "new-password" : "current-password"} placeholder="En az 6 karakter" minLength={6} value={sifre} onChange={(e) => setSifre(e.target.value)} required />
              <button type="button" onClick={() => setSifreGorunur(!sifreGorunur)} aria-pressed={sifreGorunur} className="absolute inset-y-0 right-0 mt-2 px-4 text-xs text-slate-400">{sifreGorunur ? "Gizle" : "Göster"}</button>
            </div>
          </div>
          {!kayitModu && (
            <button type="button" onClick={() => void sifremiUnuttum()} disabled={sifirlamaGonderiliyor} className={baglanti + " -mt-2 self-end"}>
              {sifirlamaGonderiliyor ? "Gönderiliyor…" : "Şifremi unuttum"}
            </button>
          )}

          {kayitModu && <>
            <label>DM kurtarma parolası
              <input className={kutu} type="password" autoComplete="new-password" placeholder="En az 12 karakter" minLength={12} value={dmKurtarmaParolasi} onChange={(e) => setDmKurtarmaParolasi(e.target.value)} required />
              <span className="mt-1.5 block text-xs font-normal leading-5 text-slate-400">Mesajlarını korur, Knowledge bunu kaydetmez. Yeni cihazda eski mesajlar için gerekebilir.</span>
            </label>
            <label>DM kurtarma parolasını tekrar gir
              <input className={kutu} type="password" autoComplete="new-password" placeholder="Parolanı tekrar yaz" minLength={12} value={dmKurtarmaParolasiTekrar} onChange={(e) => setDmKurtarmaParolasiTekrar(e.target.value)} required />
            </label>
            <label>Doğum yılı
              <input className={kutu} type="number" min="1900" max={SIMDIKI_YIL - 15} placeholder="Örn. 2005" value={dogumYili} onChange={(e) => setDogumYili(e.target.value)} required />
            </label>
            <label className="flex items-center gap-2 font-normal">
              <input type="checkbox" checked={onay} onChange={(e) => setOnay(e.target.checked)} />
              15 yaşından büyük olduğumu onaylıyorum.
            </label>
          </>}

          <button type="submit" disabled={kayitIsleniyor || girisIsleniyor} className="mt-2 min-h-14 rounded-2xl bg-gradient-to-r from-blue-500 to-blue-600 text-base font-bold text-on-accent shadow-lg transition hover:brightness-110 disabled:opacity-60">
            {kayitModu ? (kayitIsleniyor ? "Hesap hazırlanıyor…" : "Hesap oluştur") : girisIsleniyor ? "Giriş yapılıyor…" : "Giriş yap"}
          </button>
        </form>

        {mesaj && <p role="alert" className="mt-4 text-center text-sm text-orange-400">{mesaj}</p>}
        {epostaOnerileri.length > 0 && <div aria-label="E-posta önerileri" className="mt-3 flex flex-wrap justify-center gap-2">
          {epostaOnerileri.map((oneri) => <button key={oneri} type="button" className="rounded-full border border-white/10 px-3 py-1.5 text-xs" onClick={() => { setEmail(oneri); setEpostaOnerileri([]); setMesaj(""); }}>{oneri}</button>)}
        </div>}

        <SosyalGiris />

        <p className="mt-9 text-center text-sm text-slate-400">
          {kayitModu ? "Zaten hesabın var mı? " : "Hesabın yok mu? "}
          <button type="button" className={baglanti} onClick={() => { setAktifSekme(kayitModu ? "giris" : "kayit"); setMesaj(""); }}>{kayitModu ? "Giriş yap" : "Kayıt ol"}</button>
        </p>
        <p className="mt-6 text-center text-xs leading-5 text-slate-500">
          Devam ederek topluluk kurallarını ve <a href="/gizlilik" target="_blank" rel="noopener" className="underline">Gizlilik ve KVKK Aydınlatma Metni</a>’ni kabul edersin.
        </p>
      </section>
    </main>
  );
}
