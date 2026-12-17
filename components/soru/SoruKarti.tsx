import { DERSLER, DERS_LISTESI } from "@/lib/dersler";
import type { SoruSablonu } from "@/lib/soru-sablonlari";
import { soruArkaPlanStili } from "@/lib/soru-sablonlari";
import { useEffect, useRef } from "react";
import Yazar from "./Yazar";
import AnlatimKarti from "./AnlatimKarti";
import SoruSablonuSecici from "./SoruSablonuSecici";
import { KUTU, type Soru, type Anlatim, type Oy, type AnlatimItibari, type Profil } from "./tipler";

export default function SoruKarti({ s, buSorununAnlatimlari, oylar, profil, profiller, itibarlar, benimId, islemde, kayitli, kaydetDegistir, paylas, duzenleniyor, duzenlemeyiAc, duzenlemeyiKapat, soruDersTaslak, setSoruDersTaslak, soruKonuTaslak, setSoruKonuTaslak, soruBaslikTaslak, setSoruBaslikTaslak, soruAciklamaTaslak, setSoruAciklamaTaslak, soruSablonu, setSoruSablonu, soruSablonYetkisi, soruGuncelle, soruSil, sikayetEt, duzenlenenAnlatimId, setDuzenlenenAnlatimId, anlatimTaslak, setAnlatimTaslak, anlatimGuncelle, anlatimSil, oyVer, kisitli, taslak, setTaslak, anlatimHatasi, anlatimEkle }: {
  s: Soru;
  buSorununAnlatimlari: Anlatim[];
  oylar: Oy[];
  profil?: Profil;
  profiller: Record<string, Profil>;
  itibarlar: Record<string, AnlatimItibari>;
  benimId: string;
  islemde: Record<string, boolean>;
  kayitli: boolean;
  kaydetDegistir: (id: string) => unknown;
  paylas: () => void;
  duzenleniyor: boolean;
  duzenlemeyiAc: () => void;
  duzenlemeyiKapat: () => void;
  soruDersTaslak: string;
  setSoruDersTaslak: (v: string) => void;
  soruKonuTaslak: string;
  setSoruKonuTaslak: (v: string) => void;
  soruBaslikTaslak: string;
  setSoruBaslikTaslak: (v: string) => void;
  soruAciklamaTaslak: string;
  setSoruAciklamaTaslak: (v: string) => void;
  soruSablonu: SoruSablonu | "";
  setSoruSablonu: (v: SoruSablonu | "") => void;
  soruSablonYetkisi: boolean;
  soruGuncelle: (id: string) => unknown;
  soruSil: (id: string) => unknown;
  sikayetEt: (tur: "soru" | "anlatim", id: string) => void;
  duzenlenenAnlatimId: string;
  setDuzenlenenAnlatimId: (v: string) => void;
  anlatimTaslak: string;
  setAnlatimTaslak: (v: string) => void;
  anlatimGuncelle: (id: string) => unknown;
  anlatimSil: (id: string) => unknown;
  oyVer: (id: string, suAnki: string | null, yeni: string | null) => unknown;
  kisitli: boolean;
  taslak: string;
  setTaslak: (v: string) => void;
  anlatimHatasi?: string;
  anlatimEkle: (soruId: string) => unknown;
}) {
  const digerAnlatimlarRef = useRef<HTMLDetailsElement>(null);
  const kaydediliyor = !!islemde[`kaydet-${s.id}`];
  const siliniyor = !!islemde[`sil-${s.id}`];
  const gonderiliyor = !!islemde[`anlatim-${s.id}`];
  const enIyiAnlatim = buSorununAnlatimlari[0];
  const digerAnlatimlar = buSorununAnlatimlari.slice(1);

  useEffect(() => {
    const anlatimId = new URLSearchParams(window.location.search).get("anlatim");
    if (anlatimId && buSorununAnlatimlari.some((anlatim) => anlatim.id === anlatimId)) {
      if (digerAnlatimlar.some((anlatim) => anlatim.id === anlatimId)) {
        digerAnlatimlarRef.current?.setAttribute("open", "");
      }
    }
  }, [buSorununAnlatimlari, digerAnlatimlar]);

  function anlatimKarti(a: Anlatim, oneCikan = false, thread = false) {
    return (
      <AnlatimKarti
        key={a.id}
        a={a}
        oylar={oylar.filter((o) => o.anlatim_id === a.id)}
        profil={profiller[a.kullanici_id]}
        duzenleniyor={duzenlenenAnlatimId === a.id}
        duzenlemeyiAc={() => { setDuzenlenenAnlatimId(a.id); setAnlatimTaslak(a.icerik); }}
        duzenlemeyiKapat={() => setDuzenlenenAnlatimId("")}
        siliniyor={!!islemde[`sil-${a.id}`]}
        oylaniyor={!!islemde[`oy-${a.id}`]}
        enIyi={oneCikan}
        thread={thread}
        {...{ benimId, itibarlar, anlatimTaslak, setAnlatimTaslak, anlatimGuncelle, anlatimSil, oyVer, sikayetEt }}
      />
    );
  }

  return (
            <article
              id={`soru-${s.id}`}
              className="border-b border-white/10 pb-6 sm:rounded-2xl sm:border sm:bg-slate-900 sm:p-5"
              style={soruArkaPlanStili(s.soru_sablonu)}
            >
              <div className="flex items-center justify-between gap-3">
                <Yazar p={profil} itibarlar={itibarlar} />
              </div>
              <p className="mt-2 text-xs font-semibold text-cyan-300">
                {s.ders} / {s.konu}
              </p>
              {duzenleniyor ? (
                <div className="mt-3 flex min-w-0 flex-col gap-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <select className={KUTU} value={soruDersTaslak} onChange={(e) => { setSoruDersTaslak(e.target.value); setSoruKonuTaslak(DERSLER[e.target.value][0]); }} aria-label="Ders">
                      {DERS_LISTESI.map((dersSecenegi) => <option key={dersSecenegi}>{dersSecenegi}</option>)}
                    </select>
                    <select className={KUTU} value={soruKonuTaslak} onChange={(e) => setSoruKonuTaslak(e.target.value)} aria-label="Konu">
                      {(DERSLER[soruDersTaslak] ?? []).map((konuSecenegi) => <option key={konuSecenegi}>{konuSecenegi}</option>)}
                    </select>
                  </div>
                  <input className={KUTU} maxLength={180} value={soruBaslikTaslak} onChange={(e) => setSoruBaslikTaslak(e.target.value)} aria-label="Soru başlığı" />
                  <textarea className={KUTU} rows={3} maxLength={2000} value={soruAciklamaTaslak} onChange={(e) => setSoruAciklamaTaslak(e.target.value)} placeholder="Açıklama (isteğe bağlı)" aria-label="Soru açıklaması" />
                  {soruSablonYetkisi && <SoruSablonuSecici value={soruSablonu} onChange={setSoruSablonu} destekci />}
                  <div className="flex flex-wrap gap-3">
                    <button onClick={() => void soruGuncelle(s.id)} className="min-h-10 rounded-lg bg-cyan-300 px-4 py-2 font-semibold text-slate-950">Değişiklikleri kaydet</button>
                    <button onClick={() => duzenlemeyiKapat()} className="min-h-10 rounded-lg border border-white/10 px-4 py-2 text-slate-300">Vazgeç</button>
                  </div>
                </div>
              ) : <>
                <h3 className="mt-1.5 text-lg font-semibold leading-snug">{s.baslik}</h3>
                {s.aciklama && <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-300">{s.aciklama}</p>}
                {!!s.etiketler?.length && (
                  <ul aria-label="Konu etiketleri" className="mt-2 flex flex-wrap gap-1.5">
                    {s.etiketler.map((etiketAdi) => <li key={etiketAdi} className="rounded-full bg-white/5 px-2.5 py-1 text-xs text-slate-300 [overflow-wrap:anywhere]">#{etiketAdi}</li>)}
                  </ul>
                )}
                <div className="-mx-2.5 mt-1 flex items-center">
                  <button
                    onClick={() => paylas()}
                    aria-label="Paylaş ve meydan oku"
                    className="flex h-11 items-center gap-1.5 rounded-full px-2.5 text-sm font-semibold text-slate-100 hover:bg-white/5"
                  >
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6"><path d="M21 3 10 14M21 3l-7 18-4-7-7-4z" /></svg>
                    Meydan oku
                  </button>
                  <button
                    onClick={() => void kaydetDegistir(s.id)}
                    disabled={kaydediliyor}
                    aria-pressed={kayitli}
                    aria-label={kayitli ? "Kaydedilenlerden çıkar" : "Kaydet"}
                    className="ml-auto flex h-11 w-11 items-center justify-center rounded-full text-slate-100 hover:bg-white/5"
                  >
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill={kayitli ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6"><path d="M6 3h12v18l-6-4-6 4z" /></svg>
                  </button>
                </div>
              </>}

              {s.kullanici_id === benimId ? (
                <div className="mt-2 flex flex-wrap gap-4">
                  <button onClick={() => { duzenlemeyiAc(); }} className="min-h-10 text-sm text-cyan-200 underline underline-offset-4">Düzenle</button>
                  <button onClick={() => soruSil(s.id)} disabled={siliniyor} className="min-h-10 text-sm text-red-400 underline underline-offset-4">Soruyu sil</button>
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

                {enIyiAnlatim && anlatimKarti(enIyiAnlatim, buSorununAnlatimlari.length > 1)}

                {digerAnlatimlar.length > 0 && (
                  <details ref={digerAnlatimlarRef} id={`diger-anlatimlar-${s.id}`} className="group">
                    <summary className="min-h-11 cursor-pointer list-none rounded-full px-3 py-3 text-sm font-semibold text-cyan-200 transition hover:bg-cyan-300/10">
                      {digerAnlatimlar.length} yanıtı daha göster
                    </summary>
                    <div className="relative mt-2 flex flex-col divide-y divide-white/5 before:absolute before:bottom-7 before:left-[17px] before:top-5 before:w-0.5 before:bg-cyan-300/20">
                        {digerAnlatimlar.map((a) => anlatimKarti(a, false, true))}
                    </div>
                  </details>
                )}

               {kisitli ? <p className="rounded-xl border border-amber-300/20 bg-amber-300/5 p-3 text-sm text-amber-100">Anlatım paylaşma özelliğin geçici olarak kısıtlandı. Yukarıdan itiraz edebilir veya süre bitince yeniden paylaşabilirsin.</p> : <><textarea
  className={KUTU}
  rows={3}
  placeholder="Bu konuyu nasıl anlatırsın? (en az 10 karakter)"
  value={taslak}
  onChange={(e) =>
    setTaslak(e.target.value)
  }
/>
{anlatimHatasi && (
  <p className="text-sm text-red-400">{anlatimHatasi}</p>
)}
<button
  onClick={() => anlatimEkle(s.id)}
  disabled={gonderiliyor}
  className="self-start rounded bg-gray-600 px-4 py-2 text-on-accent disabled:opacity-50"
>
  {gonderiliyor ? "Gönderiliyor…" : "Anlat"}
</button>
               </>}
              </div>
            </article>
  );
}
