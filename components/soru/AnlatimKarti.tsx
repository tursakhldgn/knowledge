import Yazar from "./Yazar";
import { KUTU, type Anlatim, type AnlatimItibari, type Oy, type Profil } from "./tipler";

export default function AnlatimKarti({ a, oylar, benimId, profil, itibarlar, duzenleniyor, duzenlemeyiAc, duzenlemeyiKapat, anlatimTaslak, setAnlatimTaslak, anlatimGuncelle, anlatimSil, siliniyor, oylaniyor, oyVer, sikayetEt, enIyi = false, thread = false }: {
  a: Anlatim;
  oylar: Oy[];
  benimId: string;
  profil?: Profil;
  itibarlar: Record<string, AnlatimItibari>;
  duzenleniyor: boolean;
  duzenlemeyiAc: () => void;
  duzenlemeyiKapat: () => void;
  anlatimTaslak: string;
  setAnlatimTaslak: (v: string) => void;
  anlatimGuncelle: (id: string) => unknown;
  anlatimSil: (id: string) => unknown;
  siliniyor: boolean;
  oylaniyor: boolean;
  oyVer: (id: string, suAnki: string | null, yeni: string | null) => unknown;
  sikayetEt: (tur: "soru" | "anlatim", id: string) => void;
  enIyi?: boolean;
  thread?: boolean;
}) {
  const benimki = a.kullanici_id === benimId;
  const benimOy = oylar.find((o) => o.kullanici_id === benimId)?.oy_turu ?? null;
  const toplamOy = oylar.length;
  return (
                    <div
                      id={`anlatim-${a.id}`}
                      className={thread ? "relative py-4 text-sm" : `rounded-xl border bg-slate-950/70 p-4 text-sm ${enIyi ? "border-cyan-300/30" : "border-white/5"}`}
                    >
                      {enIyi && <p className="mb-3 text-xs font-semibold text-cyan-200">Öne çıkan anlatım</p>}
                      <Yazar p={profil} itibarlar={itibarlar} />
                      <div className={thread ? "ml-12 mt-3" : ""}>
                      {duzenleniyor ? (
                        <div className="mt-3 flex flex-col gap-3">
                          <textarea className={KUTU} rows={4} maxLength={5000} value={anlatimTaslak} onChange={(e) => setAnlatimTaslak(e.target.value)} aria-label="Anlatım içeriği" />
                          <div className="flex flex-wrap gap-3">
                            <button onClick={() => void anlatimGuncelle(a.id)} className="min-h-10 rounded-lg bg-cyan-300 px-4 py-2 font-semibold text-slate-950">Değişiklikleri kaydet</button>
                            <button onClick={() => duzenlemeyiKapat()} className="min-h-10 rounded-lg border border-white/10 px-4 py-2 text-slate-300">Vazgeç</button>
                          </div>
                        </div>
                      ) : <p className="whitespace-pre-wrap break-words">{a.icerik}</p>}
                      <div className="mt-2 flex items-center gap-3">
                        {benimki ? (
                          <>
                            <span className="text-slate-400">
                              👍 {toplamOy} · senin anlatımın
                            </span>
                            <button onClick={() => { duzenlemeyiAc(); }} className="min-h-10 text-cyan-200 underline">Düzenle</button>
                            <button
                              onClick={() => anlatimSil(a.id)}
                              disabled={siliniyor}
                              className="text-red-400 underline"
                            >
                              Sil
                            </button>
                          </>
                        ) : (
                          <>
                            <div className="flex flex-wrap gap-2" role="group" aria-label="Anlatımı değerlendir">
                              <div className="flex shrink-0 gap-2">
                                {([["faydali", "Faydalı", "👍"], ["yetersiz", "Yeterince faydalı değil", "👎"]] as const).map(([tur, etiket, simge]) => <button
                                  key={tur}
                                  type="button"
                                  onClick={() => void oyVer(a.id, benimOy, tur)}
                                  disabled={oylaniyor}
                                  aria-label={`${etiket}: ${oylar.filter((o) => o.oy_turu === tur).length} oy`}
                                  aria-pressed={benimOy === tur}
                                  className={`min-h-10 min-w-14 rounded-full border px-3 text-xs font-semibold transition disabled:opacity-60 ${benimOy === tur ? "border-cyan-300 bg-cyan-300/15 text-cyan-100" : "border-white/10 text-slate-300 hover:border-white/30"}`}
                                >{simge} {oylar.filter((o) => o.oy_turu === tur).length}</button>)}
                              </div>
                              <button
                                type="button"
                                onClick={() => void oyVer(a.id, benimOy, "yanlis")}
                                disabled={oylaniyor}
                                aria-label={`Yanlış bilgi: ${oylar.filter((o) => o.oy_turu === "yanlis").length} oy`}
                                aria-pressed={benimOy === "yanlis"}
                                className={`min-h-10 rounded-full border px-3 text-xs font-semibold transition disabled:opacity-60 ${benimOy === "yanlis" ? "border-cyan-300 bg-cyan-300/15 text-cyan-100" : "border-white/10 text-slate-300 hover:border-white/30"}`}
                              >⚠ {oylar.filter((o) => o.oy_turu === "yanlis").length}</button>
                              {benimOy && <button type="button" onClick={() => void oyVer(a.id, benimOy, null)} disabled={oylaniyor} className="min-h-10 px-2 text-xs text-slate-400 underline">Oyumu kaldır</button>}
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
                    </div>
  );
}
