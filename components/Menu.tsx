"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { KaiTuyuCizgisi } from "@/components/KaiTuyu";

export default function Menu() {
  const pathname = usePathname();
  const router = useRouter();
  const [kullaniciId, setKullaniciId] = useState("");
  const [kullaniciAdi, setKullaniciAdi] = useState("");
  const [okunmamis, setOkunmamis] = useState(0);
  const [ayarMenusuAcik, setAyarMenusuAcik] = useState(false);
  const [titretmeIzni, setTitretmeIzni] = useState(false);
  const [ayarSekmesi, setAyarSekmesi] = useState("");
  const [bildirimIzni, setBildirimIzni] = useState("");
  const [tema, setTema] = useState<"light" | "dark" | "system">(() => {
    if (typeof window === "undefined") return "light";
    try {
      const kayitli = localStorage.getItem("knowledge-tema");
      return kayitli === "dark" || kayitli === "system" ? kayitli : "light";
    } catch { return "light"; }
  });
  const [titretmeUyarisi, setTitretmeUyarisi] = useState(false);
  const titretmeUyarisiZamanlayici = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let etkin = true;
    supabase.auth.getUser().then(({ data }) => { if (etkin) setKullaniciId(data.user?.id ?? ""); });
    const { data: dinleyici } = supabase.auth.onAuthStateChange(
      (_olay, oturum) => {
        setKullaniciId(oturum?.user?.id ?? "");
        if (!oturum?.user) setOkunmamis(0);
      }
    );
    return () => {
      etkin = false;
      dinleyici.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!kullaniciId) {
      return;
    }
    let etkin = true;
    const sayiyiGetir = async () => {
      const { count } = await supabase
        .from("bildirimler")
        .select("id", { count: "exact", head: true })
        .is("okundu_at", null);
      if (etkin) setOkunmamis(count ?? 0);
    };
    void sayiyiGetir();
    const kanal = supabase
      .channel(`bildirim-sayaci-${kullaniciId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "bildirimler", filter: `alici_id=eq.${kullaniciId}` }, () => {
        void sayiyiGetir();
      })
      .subscribe();
    return () => {
      etkin = false;
      void supabase.removeChannel(kanal);
    };
  }, [kullaniciId]);

  useEffect(() => {
    if (!kullaniciId) return;
    let etkin = true;
    const varlikKanali = supabase.channel("knowledge:dm:presence", {
      config: { private: true, presence: { key: kullaniciId } },
    }).on("presence", { event: "sync" }, () => {
      window.dispatchEvent(new CustomEvent("knowledge:dm-presence-sync", {
        detail: varlikKanali.presenceState(),
      }));
    });
    varlikKanali.subscribe(async (durum) => {
      if (durum === "SUBSCRIBED") {
        await varlikKanali.track({ kullanici_id: kullaniciId, son_gorulme: new Date().toISOString() });
        window.dispatchEvent(new CustomEvent("knowledge:dm-presence-sync", {
          detail: varlikKanali.presenceState(),
        }));
      }
    });

    const titretmeKanali = supabase
      .channel(`dm-titretme-db-${kullaniciId}`)
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "dm_titretmeler",
        filter: `alici_id=eq.${kullaniciId}`,
      }, () => {
        if (!etkin) return;
        let cihazTitredi = false;
        try {
          cihazTitredi = typeof navigator !== "undefined"
            && typeof navigator.vibrate === "function"
            && navigator.vibrate([300, 100, 300, 100, 500]);
        } catch {
          cihazTitredi = false;
        }

        if (!cihazTitredi) {
          setTitretmeUyarisi(true);
          if (titretmeUyarisiZamanlayici.current) clearTimeout(titretmeUyarisiZamanlayici.current);
          titretmeUyarisiZamanlayici.current = setTimeout(() => setTitretmeUyarisi(false), 8000);
          try {
            if ("Notification" in window && Notification.permission === "granted") {
              new Notification("Titretildin", { body: "Bir Knowledge üyesi sana titreşim gönderdi." });
            }
          } catch {
            // The in-app alert remains available when system notifications are blocked.
          }
        }
      })
      .subscribe();

    return () => {
      etkin = false;
      void varlikKanali.untrack();
      void supabase.removeChannel(varlikKanali);
      void supabase.removeChannel(titretmeKanali);
      if (titretmeUyarisiZamanlayici.current) clearTimeout(titretmeUyarisiZamanlayici.current);
    };
  }, [kullaniciId]);

  const girisVar = !!kullaniciId;
  const anaSayfa = pathname === "/" || pathname === "/sorular";
  const ustCubukGorunur = anaSayfa || pathname === "/profil";
  const acikTema = pathname !== "/giris";

  useEffect(() => {
    if (!kullaniciId) return;
    let aktif = true;
    void Promise.all([
      supabase.from("dm_titretme_izinleri").select("etkin").eq("kullanici_id", kullaniciId).maybeSingle(),
    ]).then(([izin]) => {
      if (!aktif) return;
      setTitretmeIzni(izin.data?.etkin === true);
      setBildirimIzni("Notification" in window ? Notification.permission : "unsupported");
    });
    return () => { aktif = false; };
  }, [kullaniciId]);

  useEffect(() => {
    if (!kullaniciId) return;
    void supabase.from("profiller").select("takma_ad").eq("kullanici_id", kullaniciId).maybeSingle()
      .then(({ data }) => setKullaniciAdi(data?.takma_ad ?? "Profilim"));
  }, [kullaniciId]);

  function temaSec(yeni: "light" | "dark" | "system") {
    setTema(yeni);
    try { localStorage.setItem("knowledge-tema", yeni); } catch { /* storage unavailable */ }
    const koyu = yeni === "dark" || (yeni === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.setAttribute("data-theme", koyu ? "dark" : "light");
  }

  // In "Sistem" mode, follow the phone's light/dark switch live.
  useEffect(() => {
    if (tema !== "system") return;
    const sorgu = matchMedia("(prefers-color-scheme: dark)");
    const uygula = () => document.documentElement.setAttribute("data-theme", sorgu.matches ? "dark" : "light");
    sorgu.addEventListener("change", uygula);
    return () => sorgu.removeEventListener("change", uygula);
  }, [tema]);

  async function izinGuncelle(etkin: boolean) {
    const onceki = titretmeIzni;
    setTitretmeIzni(etkin);
    if (etkin && "Notification" in window && Notification.permission === "default") {
      setBildirimIzni(await Notification.requestPermission());
    }
    const { error } = await supabase.from("dm_titretme_izinleri").upsert({ kullanici_id: kullaniciId, etkin }, { onConflict: "kullanici_id" });
    if (error) setTitretmeIzni(onceki);
  }

  async function bildirimIzniIste() {
    if (!("Notification" in window)) { setBildirimIzni("unsupported"); return; }
    setBildirimIzni(await Notification.requestPermission());
  }

  return (
    <>
      {ustCubukGorunur && <header className="sticky top-[env(safe-area-inset-top)] z-30 flex min-h-14 items-center justify-between border-b border-white/10 bg-slate-950/80 px-4 py-2 text-slate-100 backdrop-blur-2xl sm:px-6">
        {anaSayfa ? <Link href="/" className="absolute left-1/2 flex -translate-x-1/2 items-center gap-2 font-bold tracking-tight" aria-label="Knowledge ana sayfa">
              <Image
                src="/knowledge-mark.png"
                alt=""
                aria-hidden="true"
                width={720}
                height={508}
                className="h-8 w-11 object-contain sm:h-9 sm:w-12"
                priority
              />
              <span>Knowledge</span>
        </Link> : pathname === "/profil" ? <span className="absolute left-1/2 max-w-[60%] -translate-x-1/2 truncate font-semibold">{kullaniciAdi.startsWith("@") ? kullaniciAdi : `@${kullaniciAdi}`}</span> : pathname === "/giris" ? <Link href="/" className="font-bold">Knowledge</Link> : <span aria-hidden="true" />}
        {girisVar && anaSayfa && (
          <nav aria-label="Masaüstü menüsü" className="hidden items-center gap-1 rounded-2xl border border-white/10 bg-slate-900 p-1 lg:flex">
            {[
              { href: "/sorular", label: "Ana sayfa" },
              { href: "/kesfet", label: "Keşfet" },
              { href: "/mesajlar", label: "Mesajlar" },
              { href: "/siralama", label: "Katkı" },
              { href: "/kai-koc", label: "KAI Koç" },
              { href: "/profil", label: "Profil" },
            ].map((item) => {
              const aktif = pathname === item.href || (item.href !== "/sorular" && pathname.startsWith(`${item.href}/`));
              return (
                <Link key={item.href} href={item.href} aria-current={aktif ? "page" : undefined} className={`rounded-xl px-4 py-2 text-sm font-medium transition ${aktif ? "bg-slate-900 text-cyan-300 shadow-sm" : "text-slate-500 hover:bg-white/10 hover:text-slate-100"}`}>
                  {item.label}
                </Link>
              );
            })}
          </nav>
        )}
        <div className="flex items-center gap-3">
          {girisVar && anaSayfa && (
            <Link href="/bildirimler" aria-label={`Bildirimler${okunmamis ? `, ${okunmamis} okunmamış` : ""}`} className="absolute right-4 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-xl text-slate-300 transition hover:bg-white/10">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>
              {okunmamis > 0 && <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-rose-500 px-1 text-center text-[10px] font-bold leading-5 text-on-accent">{okunmamis > 99 ? "99+" : okunmamis}</span>}
            </Link>
          )}
          {girisVar && pathname === "/profil" && <div className="absolute right-4 top-1/2 -translate-y-1/2"><button type="button" aria-label="Ayarlar" aria-expanded={ayarMenusuAcik} onClick={() => setAyarMenusuAcik(!ayarMenusuAcik)} className="rounded-xl px-3 py-2 text-xl text-white hover:bg-white/10"><svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 6h16M4 12h16M4 18h16" /></svg></button>{ayarMenusuAcik && <div className="absolute right-0 top-12 z-50 w-80 rounded-2xl border border-white/10 bg-slate-900 p-4 text-sm shadow-2xl"><h2 className="mb-3 font-bold">Ayarlar</h2><Link href="/kutuphane" onClick={()=>setAyarMenusuAcik(false)} className="mb-2 block rounded-xl bg-blue-600/15 px-3 py-2 text-blue-200">Kütüphanem</Link><Link href="/abonelik" onClick={()=>setAyarMenusuAcik(false)} className="mb-2 block rounded-xl bg-blue-600/15 px-3 py-2 text-blue-200">Destekçi ol</Link><Link href="/gelisim" onClick={()=>setAyarMenusuAcik(false)} className="mb-2 block rounded-xl bg-blue-600/15 px-3 py-2 text-blue-200">Gelişim analizim</Link><Link href="/ayarlar/sifreleme" onClick={()=>setAyarMenusuAcik(false)} className="mb-2 block rounded-xl bg-blue-600/15 px-3 py-2 text-blue-200">U&ccedil;tan uca &scedil;ifreleme</Link>{["Hesap", "Gizlilik", "Bildirimler", "Görünüm"].map(x=><button key={x} onClick={()=>setAyarSekmesi(ayarSekmesi===x?"":x)} className="block w-full border-b border-white/10 py-3 text-left text-slate-200">{x}<span className="float-right">{ayarSekmesi===x?"-":"+"}</span></button>)}{ayarSekmesi==="Hesap"&&<div className="py-3"><Link href="/profil/duzenle" onClick={()=>setAyarMenusuAcik(false)} className="text-blue-300">Profil bilgilerini düzenle</Link><p className="mt-2 text-slate-400">Kullanıcı adı, biyografi ve fotoğrafını düzenle.</p><Link href="/ayarlar/hesap-sil" onClick={()=>setAyarMenusuAcik(false)} className="mt-3 block text-red-400">Hesabı sil</Link></div>}{ayarSekmesi==="Gizlilik"&&<Link href="/gizlilik" onClick={()=>setAyarMenusuAcik(false)} className="block pt-3 text-blue-300">Gizlilik ve KVKK Aydınlatma Metni</Link>}{ayarSekmesi==="Gizlilik"&&<Link href="/kosullar" onClick={()=>setAyarMenusuAcik(false)} className="block pt-3 text-blue-300">Kullanım Koşulları</Link>}{ayarSekmesi==="Gizlilik"&&<p className="pb-3 text-xs leading-5 text-slate-400">Profilin, soruların ve anlatımların diğer kullanıcılara görünür. E-posta adresin ve doğum yılın kimseye gösterilmez.</p>}{ayarSekmesi==="Bildirimler"&&<div className="py-3"><button onClick={()=>void bildirimIzniIste()} className="rounded-lg bg-blue-600 px-3 py-2 text-on-accent">Tarayıcı bildirim izni ver</button><p className="mt-2 text-slate-400">Durum: {bildirimIzni||"kontrol ediliyor"}</p><label className="mt-3 flex items-center justify-between">DM titreşim izni<input type="checkbox" checked={titretmeIzni} onChange={e=>void izinGuncelle(e.target.checked)} /></label></div>}{ayarSekmesi==="Görünüm"&&<fieldset className="py-3"><legend className="sr-only">Tema</legend><div className="grid grid-cols-3 gap-2">{([["light","Açık"],["dark","Koyu"],["system","Sistem"]] as const).map(([deger,etiket])=><button key={deger} type="button" aria-pressed={tema===deger} onClick={()=>temaSec(deger)} className={`min-h-11 rounded-xl border text-sm font-semibold transition ${tema===deger?"border-cyan-300 bg-cyan-300/10 text-cyan-300":"border-white/10 text-slate-300 hover:bg-white/5"}`}>{etiket}</button>)}</div><p className="mt-2 text-xs text-slate-400">Sistem, telefonunun açık/koyu ayarını takip eder.</p></fieldset>}<Link href="/kaydedilenler" onClick={()=>setAyarMenusuAcik(false)} className="mt-3 block font-semibold text-slate-100">🔖 Kaydedilenler</Link><Link href="/profil/duzenle" onClick={()=>setAyarMenusuAcik(false)} className="mt-3 block text-blue-300">Profili düzenle</Link><button onClick={async()=>{await supabase.auth.signOut();router.replace("/giris");}} className="mt-3 block text-orange-400">Çıkış yap</button></div>}</div>}
          {!girisVar && (
            <Link href="/giris" className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${acikTema ? "bg-blue-600 text-on-accent hover:bg-blue-500" : "bg-cyan-300 text-slate-950 hover:bg-cyan-200"}`}>
              Giriş / Kayıt
            </Link>
          )}
        </div>
      </header>}

      {girisVar && titretmeUyarisi && <div role="status" className="fixed right-4 top-20 z-[60] flex max-w-sm items-center gap-3 rounded-2xl border border-cyan-300/30 bg-slate-900 px-4 py-3 text-sm font-semibold text-slate-100 shadow-xl">
        <span aria-hidden="true" className="text-xl">📳</span>
        <span className="flex-1">Titretildin · Bir Knowledge üyesi sana titreşim gönderdi.</span>
        <button type="button" onClick={() => setTitretmeUyarisi(false)} className="rounded-full px-2 py-1 text-slate-500 hover:bg-white/5" aria-label="Titreşim uyarısını kapat">×</button>
      </div>}

      {girisVar && (
        <nav aria-label="Ana menü" style={{ left: "max(1rem, env(safe-area-inset-left))", right: "max(1rem, env(safe-area-inset-right))", bottom: "max(0.75rem, env(safe-area-inset-bottom))" }} className="fixed z-50 mx-auto max-w-md rounded-full border border-white/10 bg-slate-950/90 shadow-[0_10px_32px_rgba(0,0,0,0.2)] backdrop-blur-2xl backdrop-saturate-150 lg:hidden">
          <div className="grid grid-cols-6 px-2 py-1.5">
            {[
              { href: "/sorular", label: "Ana sayfa", icon: "home" },
              { href: "/kesfet", label: "Keşfet", icon: "discover" },
              { href: "/mesajlar", label: "DM", icon: "chat" },
              { href: "/siralama", label: "Katkı", icon: "rank" },
              { href: "/kai-koc", label: "KAI Koç", icon: "kai" },
              { href: "/profil", label: "Profil", icon: "profile" },
            ].map((item) => {
              const aktif = pathname === item.href || (item.href !== "/sorular" && pathname.startsWith(`${item.href}/`));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={aktif ? "page" : undefined}
                  aria-label={item.label === "DM" ? "Mesajlar" : item.label}
                  className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full transition ${aktif ? "bg-cyan-300/10 text-cyan-300" : "text-slate-100 hover:bg-white/5"}`}
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={aktif ? 2.3 : 1.8} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
                    {item.icon === "home" && <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-6h6v6" /></>}
                    {item.icon === "discover" && <><circle cx="11" cy="11" r="7" /><path d="m16.2 16.2 4.3 4.3M8.5 13.5l2-5 5-2-2 5-5 2Z" /></>}
                    {item.icon === "chat" && <><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-6.5A7.5 7.5 0 1 1 20 11.5Z" /><path d="M8 11h.01M12 11h.01M16 11h.01" /></>}
                    {item.icon === "rank" && <><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z" /><path d="M7 6H4v2a4 4 0 0 0 4 4M17 6h3v2a4 4 0 0 1-4 4" /></>}
                    {item.icon === "kai" && <KaiTuyuCizgisi />}
                    {item.icon === "profile" && <><circle cx="12" cy="8" r="3.5" /><path d="M5 21a7 7 0 0 1 14 0" /></>}
                  </svg>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </>
  );
}


