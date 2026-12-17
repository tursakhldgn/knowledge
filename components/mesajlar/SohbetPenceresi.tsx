import type { FormEvent, RefObject } from "react";
import Avatar from "./Avatar";
import { zamanYaz, type EngelDurumu, type Kisi, type Mesaj } from "./tipler";

export default function SohbetPenceresi({ secilenKisi, listeyeDon, sikayetAc, karsiYaziyorGoster, cevrimiciKullanicilar, sifrelemeDurumu, karsiAnahtar, karsiParmakIzi, titretmeIzni, titretmeGonder, titretmeGonderiliyor, titretmeSonuc, engelDurumu, engelSistemiHazir, kullaniciyiEngelleVeyaAc, engelGuncelleniyor, sifrelemeHatasi, aktifMesajlar, benimId, mesajSonu, mesajKutusu, eskiMesajlarVar, eskiMesajlarYukleniyor, mesajKutusuKaydi, mesajGonder, hata, taslak, taslakDegisti, gonderiliyor }: {
  secilenKisi: Kisi;
  listeyeDon: () => void;
  sikayetAc: (mesajId: string) => void;
  karsiYaziyorGoster: boolean;
  cevrimiciKullanicilar: Set<string>;
  sifrelemeDurumu: string;
  karsiAnahtar: string;
  karsiParmakIzi: string;
  titretmeIzni: boolean;
  titretmeGonder: () => unknown;
  titretmeGonderiliyor: boolean;
  titretmeSonuc: string;
  engelDurumu: EngelDurumu;
  engelSistemiHazir: boolean;
  kullaniciyiEngelleVeyaAc: () => unknown;
  engelGuncelleniyor: boolean;
  sifrelemeHatasi: string;
  aktifMesajlar: Mesaj[];
  benimId: string;
  mesajSonu: RefObject<HTMLDivElement | null>;
  mesajKutusu: RefObject<HTMLDivElement | null>;
  eskiMesajlarVar: boolean;
  eskiMesajlarYukleniyor: boolean;
  mesajKutusuKaydi: () => void;
  mesajGonder: (e: FormEvent<HTMLFormElement>) => unknown;
  hata: string;
  taslak: string;
  taslakDegisti: (v: string) => void;
  gonderiliyor: boolean;
}) {
  return (
<>
              <header className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
                <button onClick={listeyeDon} className="rounded-lg px-2 py-1 text-slate-400 hover:bg-white/5 md:hidden" aria-label="Sohbet listesine dön">←</button>
                <Avatar kisi={secilenKisi} />
                <div className="min-w-0 flex-1"><p className="text-sm font-semibold">@{secilenKisi.takma_ad}</p><p className="text-xs text-slate-500">{karsiYaziyorGoster ? "yazıyor…" : cevrimiciKullanicilar.has(secilenKisi.kullanici_id) ? "Çevrimiçi" : "Çevrimdışı"} · {sifrelemeDurumu === "hazir" && karsiAnahtar ? "Uçtan uca şifreli sohbet" : "Knowledge üyesi"}</p>{karsiParmakIzi && <p className="mt-1 break-all font-mono text-[9px] leading-4 text-slate-500">Anahtar: {karsiParmakIzi}</p>}</div>
                {titretmeIzni && <button type="button" onClick={() => void titretmeGonder()} disabled={!cevrimiciKullanicilar.has(secilenKisi.kullanici_id) || titretmeGonderiliyor || engelDurumu !== "yok"} title={cevrimiciKullanicilar.has(secilenKisi.kullanici_id) ? "Karşılıklı izin varsa titreşim gönder" : "Titreşim için kullanıcının çevrimiçi olması gerekir"} className="min-h-10 shrink-0 rounded-full border border-cyan-300 px-2 text-xs font-semibold text-cyan-300 transition hover:bg-cyan-300/10 disabled:cursor-not-allowed disabled:opacity-40 sm:px-3">{titretmeGonderiliyor ? "…" : <><span className="hidden sm:inline">📳 Titret</span><span className="sm:hidden" aria-label="Titret">📳</span></>}</button>}
                {engelSistemiHazir && <button
                  type="button"
                  onClick={() => void kullaniciyiEngelleVeyaAc()}
                  disabled={engelGuncelleniyor}
                  className="ml-auto min-h-10 rounded-full border border-rose-300/30 px-3 text-xs font-semibold text-rose-300 transition hover:bg-rose-300/10 disabled:opacity-50"
                >
                  {engelGuncelleniyor ? "…" : engelDurumu === "ben_engelledim" ? "Engeli kaldır" : "Kullanıcıyı engelle"}
                </button>}
              </header>
              {titretmeSonuc && <p role="status" className="border-b border-white/10 px-4 py-2 text-xs text-cyan-300">{titretmeSonuc}</p>}

              <div ref={mesajKutusu} onScroll={mesajKutusuKaydi} className="flex flex-1 flex-col gap-3 overflow-y-auto p-4 sm:p-6">
                {eskiMesajlarVar && <p role="status" className="py-2 text-center text-xs text-slate-500">{eskiMesajlarYukleniyor ? "Eski mesajlar yükleniyor…" : "Yukarı kaydırarak eski mesajları yükle"}</p>}
                {sifrelemeHatasi && <p role="alert" className="rounded-xl border border-rose-300/20 bg-rose-300/5 p-3 text-xs leading-5 text-rose-200">{sifrelemeHatasi}</p>}
                {!engelSistemiHazir && <p role="status" className="rounded-xl border border-amber-200/20 bg-amber-200/5 p-3 text-xs leading-5 text-amber-100">Engelleme ve şikâyet özelliklerini açmak için yeni Supabase SQL ayarını çalıştır.</p>}
                {engelDurumu === "ben_engelledim" && <p role="status" className="m-auto max-w-sm py-12 text-center text-sm leading-6 text-slate-400">Bu kullanıcıyı engelledin. Engeli kaldırana kadar mesajlar gizlenir ve yeni mesaj gönderilemez.</p>}
                {engelDurumu === "beni_engelledi" && <p role="status" className="m-auto max-w-sm py-12 text-center text-sm leading-6 text-slate-400">Bu kullanıcı mesajlaşmayı engelledi. Yeni mesaj gönderemezsin.</p>}
                {aktifMesajlar.length ? aktifMesajlar.map((mesaj) => {
                  const benimMesajim = mesaj.gonderen_id === benimId;
                  return (
                    <div key={mesaj.id} className={`flex ${benimMesajim ? "justify-end" : "justify-start"}`}>
                      <article className={`max-w-[85%] rounded-2xl px-4 py-3 sm:max-w-[72%] ${benimMesajim ? "rounded-br-md bg-blue-600 text-on-accent" : "rounded-bl-md bg-slate-800 text-slate-100"}`}>
                        <p className="whitespace-pre-wrap break-words text-sm leading-6">{mesaj.icerik}</p>
                        <p className={`mt-1 flex items-center justify-end gap-2 text-[10px] ${benimMesajim ? "text-slate-100" : "text-slate-500"}`}>
                          {zamanYaz(mesaj.olusturma_tarihi)}
                          {mesaj.sifreli && <span>· Şifreli</span>}
                          {mesaj.sifreli === false && <span>· Eski, şifrelenmemiş mesaj</span>}
                          {benimMesajim && <span>{mesaj.okundu_at ? "· Görüldü" : "· Gönderildi"}</span>}
                          {!benimMesajim && engelSistemiHazir && <button type="button" onClick={() => sikayetAc(mesaj.id)} className="ml-2 underline decoration-rose-300/50 underline-offset-2 hover:text-rose-300">Şikâyet et</button>}
                        </p>
                      </article>
                    </div>
                  );
                }) : engelDurumu === "yok" ? (
                  <div className="m-auto max-w-xs py-12 text-center">
                    <p className="font-medium text-slate-300">Sohbeti başlat</p>
                    <p className="mt-2 text-sm leading-6 text-slate-500">İlk mesajını yazıp @{secilenKisi.takma_ad} ile konuşmaya başlayabilirsin.</p>
                  </div>
                ) : null}
                <div ref={mesajSonu} />
              </div>

              {engelDurumu !== "yok" ? (
                <div className="border-t border-white/10 px-4 py-4 text-center text-sm text-slate-500">Mesajlaşma şu anda kapalı.</div>
              ) : sifrelemeDurumu === "hazir" && karsiAnahtar ? (
                <form onSubmit={mesajGonder} className="border-t border-white/10 p-3 sm:p-4">
                  {hata && <p role="alert" className="mb-2 text-xs text-rose-200">{hata}</p>}
                  <div className="flex items-end gap-2">
                    <textarea value={taslak} onChange={(e) => taslakDegisti(e.target.value)} maxLength={2000} rows={1} placeholder="Mesaj yaz…" className="max-h-32 min-h-11 flex-1 resize-y rounded-full border border-white/15 bg-slate-900 px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-cyan-400" />
                    <button type="submit" disabled={!taslak.trim() || gonderiliyor || engelGuncelleniyor} className="rounded-full bg-blue-600 px-5 py-3 text-sm font-semibold text-on-accent transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50">{gonderiliyor ? "…" : "Gönder"}</button>
                  </div>
                </form>
              ) : (
                <div className="border-t border-white/10 px-4 py-4 text-center text-sm text-slate-500">
                  {sifrelemeDurumu !== "hazir" ? "Şifreleme anahtarını kurup açmadan mesaj gönderemezsin." : "Bu kullanıcı henüz şifreli mesajlaşmayı etkinleştirmemiş."}
                </div>
              )}
            </>
  );
}
