import { FiAlertTriangle, FiAward, FiEdit2, FiFlag, FiThumbsDown, FiThumbsUp, FiTrash2 } from "react-icons/fi";
import Yazar from "./Yazar";
import { KUTU, type Anlatim, type AnlatimItibari, type Oy, type Profil } from "./tipler";

const hap = "flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition disabled:opacity-60";
const sade = "flex min-h-10 min-w-10 items-center justify-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition disabled:opacity-60";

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
  const sayi = (tur: Oy["oy_turu"]) => oylar.filter((o) => o.oy_turu === tur).length;
  // Tapping the chosen vote again takes it back.
  const oyDugmesi = (tur: Oy["oy_turu"], etiket: string) => ({
    onClick: () => void oyVer(a.id, benimOy, benimOy === tur ? null : tur),
    disabled: oylaniyor,
    "aria-label": `${etiket}: ${sayi(tur)} oy`,
    "aria-pressed": benimOy === tur,
  });
  return (
                    <div
                      id={`anlatim-${a.id}`}
                      className={thread ? "relative py-4 text-sm" : `rounded-2xl border p-4 text-sm ${enIyi ? "border-cyan-300/40 bg-cyan-300/5" : "border-white/10 bg-slate-950/50"}`}
                    >
                      {enIyi && <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-cyan-200"><FiAward aria-hidden="true" className="h-4 w-4" />Öne çıkan anlatım</p>}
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
                      ) : <p className="mt-3 whitespace-pre-wrap break-words leading-7 text-slate-200">{a.icerik}</p>}
                      {benimki ? (
                        <div className="mt-3 flex flex-wrap items-center gap-x-1 gap-y-2">
                          <span className="mr-auto text-xs text-slate-400">Senin anlatımın · {sayi("faydali")} faydalı{toplamOy > sayi("faydali") ? ` · ${toplamOy - sayi("faydali")} eleştiri` : ""}</span>
                          <button type="button" onClick={() => duzenlemeyiAc()} className={`${sade} text-slate-300 hover:bg-white/5`}><FiEdit2 aria-hidden="true" className="h-4 w-4" />Düzenle</button>
                          <button type="button" onClick={() => anlatimSil(a.id)} disabled={siliniyor} className={`${sade} text-red-400 hover:bg-red-400/10`}><FiTrash2 aria-hidden="true" className="h-4 w-4" />Sil</button>
                        </div>
                      ) : (
                        <div className="mt-3 flex items-center gap-2">
                          <div className="flex items-center gap-2" role="group" aria-label="Anlatımı değerlendir">
                            <button type="button" {...oyDugmesi("faydali", "Faydalı")}
                              className={`${hap} ${benimOy === "faydali" ? "border-cyan-300 bg-cyan-300/15 text-cyan-200" : "border-white/10 text-slate-200 hover:bg-white/5"}`}>
                              <FiThumbsUp aria-hidden="true" className={`h-4 w-4 ${benimOy === "faydali" ? "fill-current" : ""}`} />
                              Faydalı{sayi("faydali") > 0 && <span className="tabular-nums">{sayi("faydali")}</span>}
                            </button>
                            <button type="button" {...oyDugmesi("yetersiz", "Yeterince faydalı değil")} title="Yeterince faydalı değil"
                              className={`${hap} ${benimOy === "yetersiz" ? "border-amber-300 bg-amber-300/15 text-amber-200" : "border-white/10 text-slate-300 hover:bg-white/5"}`}>
                              <FiThumbsDown aria-hidden="true" className={`h-4 w-4 ${benimOy === "yetersiz" ? "fill-current" : ""}`} />
                              {sayi("yetersiz") > 0 && <span className="tabular-nums">{sayi("yetersiz")}</span>}
                            </button>
                          </div>
                          <button type="button" {...oyDugmesi("yanlis", "Yanlış bilgi")} title="Yanlış bilgi içeriyor"
                            className={`${sade} ml-auto ${benimOy === "yanlis" ? "bg-red-400/10 text-red-400" : "text-slate-400 hover:bg-white/5"}`}>
                            <FiAlertTriangle aria-hidden="true" className="h-4 w-4" />
                            <span className="max-[379px]:sr-only">Yanlış bilgi</span>{sayi("yanlis") > 0 && <span className="tabular-nums">{sayi("yanlis")}</span>}
                          </button>
                          <button type="button" onClick={() => sikayetEt("anlatim", a.id)} aria-label="Şikâyet et" title="Şikâyet et" className={`${sade} text-slate-400 hover:bg-white/5`}>
                            <FiFlag aria-hidden="true" className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                      </div>
                    </div>
  );
}
