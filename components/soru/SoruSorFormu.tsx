import { DERSLER, DERS_LISTESI } from "@/lib/dersler";
import type { SoruSablonu } from "@/lib/soru-sablonlari";
import { KUTU } from "./tipler";
import SoruSablonuSecici from "./SoruSablonuSecici";

export default function SoruSorFormu({ ders, setDers, konu, setKonu, baslik, setBaslik, aciklama, setAciklama, etiketMetni, setEtiketMetni, soruSablonu, setSoruSablonu, soruSablonYetkisi, soruSablonHatasi, soruEkle, paylasiliyor, mesaj, mesajTuru }: {
  ders: string;
  setDers: (v: string) => void;
  konu: string;
  setKonu: (v: string) => void;
  baslik: string;
  setBaslik: (v: string) => void;
  aciklama: string;
  setAciklama: (v: string) => void;
  etiketMetni: string;
  setEtiketMetni: (v: string) => void;
  soruSablonu: SoruSablonu | "";
  setSoruSablonu: (v: SoruSablonu | "") => void;
  soruSablonYetkisi: boolean;
  soruSablonHatasi: string | null;
  soruEkle: () => unknown;
  paylasiliyor: boolean;
  mesaj: string;
  mesajTuru: "hata" | "bilgi";
}) {
  return (
      <section id="soru-paylas" className="flex min-w-0 flex-col gap-3 px-1 py-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-cyan-300">Topluluğa katkıda bulun</p>
          <h2 className="mt-1 text-xl font-semibold">Neyi anlamadın?</h2>
          <p className="mt-2 text-sm leading-6 text-slate-400">Sorunu paylaş, birlikte bir yanıt bulalım.</p>
        </div>
        <select
  className={KUTU}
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
  className={KUTU}
  value={konu}
  onChange={(e) => setKonu(e.target.value)}
>
  {DERSLER[ders].map((k) => (
    <option key={k}>{k}</option>
  ))}
</select>

        <input
          className={KUTU}
          placeholder="Kısaca neyi anlamadın? (en az 5 karakter)"
          value={baslik}
          onChange={(e) => setBaslik(e.target.value)}
        />
        <textarea
          className={KUTU}
          rows={3}
          placeholder="Detay (isteğe bağlı)"
          value={aciklama}
          onChange={(e) => setAciklama(e.target.value)}
        />
        <input
          className={KUTU}
          placeholder="Konu etiketleri (isteğe bağlı): limit, türev"
          aria-label="Konu etiketleri, virgülle ayır, en fazla 3"
          maxLength={100}
          value={etiketMetni}
          onChange={(e) => setEtiketMetni(e.target.value)}
        />
        {soruSablonHatasi
          ? <p role="alert" className="text-sm text-rose-300">{soruSablonHatasi}</p>
          : <SoruSablonuSecici value={soruSablonu} onChange={setSoruSablonu} destekci={soruSablonYetkisi} />}
        <button
          onClick={soruEkle}
          disabled={paylasiliyor}
          className="rounded-xl bg-cyan-300 px-4 py-3 font-semibold text-slate-950 transition hover:bg-cyan-200 disabled:opacity-50"
        >
          {paylasiliyor ? "Paylaşılıyor…" : "Soruyu paylaş"}
        </button>
        {mesaj && (
          <p role={mesajTuru === "hata" ? "alert" : "status"} className={mesajTuru === "hata" ? "text-red-400" : "text-emerald-400"}>
            {mesaj}
          </p>
        )}
        <p className="text-sm text-slate-400">
          Telefon numarası, Instagram adı gibi kişisel bilgi paylaşma.
        </p>
      </section>
  );
}
