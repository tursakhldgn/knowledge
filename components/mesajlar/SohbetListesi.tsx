import Avatar from "./Avatar";
import { zamanYaz, type Kisi, type Mesaj } from "./tipler";

export default function SohbetListesi({ arama, setArama, hata, secilenKisi, aramaSonuclari, sonSohbetler, tumMesajlar, benimId, cevrimiciKullanicilar, yukleniyor, sohbetAc, secilenId }: {
  arama: string;
  setArama: (v: string) => void;
  hata: string;
  secilenKisi?: Kisi;
  aramaSonuclari: Kisi[];
  sonSohbetler: { kisi: Kisi; mesaj: Mesaj }[];
  tumMesajlar: Mesaj[];
  benimId: string;
  cevrimiciKullanicilar: Set<string>;
  yukleniyor: boolean;
  sohbetAc: (kisi: Kisi) => unknown;
  secilenId: string;
}) {
  return (
        <aside className={`flex min-h-0 flex-col border-b border-white/10 lg:border-r lg:border-b-0 ${secilenKisi ? "hidden lg:flex" : ""}`}>
          <div className="border-b border-white/10 px-3 py-4">
            <h2 className="font-semibold">Sohbetler</h2>
            <label className="mt-3 block">
              <span className="sr-only">Kullanıcı adıyla sohbet ara</span>
              <input
                value={arama}
                onChange={(e) => setArama(e.target.value)}
                placeholder="Kullanıcı adı ara…"
                className="w-full rounded-full border border-white/10 bg-slate-900 px-4 py-2.5 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-cyan-400"
              />
            </label>
          </div>

          <div className="max-h-[26rem] flex-1 overflow-y-auto lg:max-h-none">
            {hata && !secilenKisi && <p role="alert" className="m-2 rounded-xl bg-rose-300/10 p-3 text-xs text-rose-200">{hata}</p>}
            {arama.trim() ? (
              aramaSonuclari.length ? aramaSonuclari.map((kisi) => (
                <button key={kisi.kullanici_id} onClick={() => void sohbetAc(kisi)} className="flex w-full items-center gap-3 border-b border-white/10 px-3 py-3 text-left transition hover:bg-white/5">
                  <Avatar kisi={kisi} />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">@{kisi.takma_ad}</span>
                  {cevrimiciKullanicilar.has(kisi.kullanici_id) && <span className="flex items-center gap-1.5 text-xs text-emerald-300"><span className="h-2 w-2 rounded-full bg-emerald-500" />Çevrimiçi</span>}
                </button>
              )) : <p className="px-3 py-5 text-sm text-slate-500">Bu kullanıcı adı bulunamadı.</p>
            ) : sonSohbetler.length ? sonSohbetler.map(({ kisi, mesaj }) => (
              <button key={kisi.kullanici_id} onClick={() => void sohbetAc(kisi)} className={`flex w-full items-center gap-3 border-b border-white/10 px-3 py-3 text-left transition ${secilenId === kisi.kullanici_id ? "bg-cyan-300/10" : "hover:bg-white/5"}`}>
                <Avatar kisi={kisi} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 truncate text-sm font-semibold">{cevrimiciKullanicilar.has(kisi.kullanici_id) && <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />}@{kisi.takma_ad}</span>
                  <span className="mt-1 block truncate text-xs text-slate-500">{mesaj.sifreli ? "🔒 Şifreli mesaj" : mesaj.icerik}</span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1">
                  <span className="text-[10px] text-slate-500">{zamanYaz(mesaj.olusturma_tarihi)}</span>
                  {tumMesajlar.some((item) => item.gonderen_id === kisi.kullanici_id && item.alici_id === benimId && !item.okundu_at) && <span className="h-2 w-2 rounded-full bg-cyan-300" aria-label="Okunmamış mesaj" />}
                </span>
              </button>
            )) : (
              <p className="px-3 py-5 text-sm leading-6 text-slate-500">Henüz sohbetin yok. Kullanıcı adını arayıp yeni sohbet başlat.</p>
            )}
            {yukleniyor && <p className="px-3 py-5 text-sm text-slate-500">Yükleniyor…</p>}
          </div>
        </aside>
  );
}
