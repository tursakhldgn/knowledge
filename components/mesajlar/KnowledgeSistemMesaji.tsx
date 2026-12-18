"use client";

import { useState } from "react";

type Props = {
  /** Yeni üretilen kod. Yalnızca bu cihazın belleğinde tutulur, sunucuya gönderilmez. */
  yeniKod?: string;
  kapat?: () => void;
  /** Başka cihazda kilitliyse kodla açma. */
  kilitli?: boolean;
  ac?: (kod: string) => Promise<string | null>;
};

export default function KnowledgeSistemMesaji({ yeniKod, kapat, kilitli, ac }: Props) {
  const [kopyalandi, setKopyalandi] = useState(false);
  const [girilen, setGirilen] = useState("");
  const [hata, setHata] = useState("");
  const [islemde, setIslemde] = useState(false);

  if (!yeniKod && !kilitli) return null;

  async function kopyala() {
    try { await navigator.clipboard.writeText(yeniKod ?? ""); setKopyalandi(true); } catch { setKopyalandi(false); }
  }

  async function gonder(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!ac || islemde) return;
    setIslemde(true); setHata("");
    const sonuc = await ac(girilen);
    setIslemde(false);
    if (sonuc) setHata(sonuc);
  }

  return (
    <aside aria-label="Knowledge sistem mesajı" className="mb-4 flex gap-3 rounded-2xl border border-cyan-300/20 bg-cyan-300/5 p-4">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-600 text-sm font-bold text-white" aria-hidden="true">K</span>
      <div className="min-w-0 flex-1 text-sm leading-6 text-slate-200">
        <p className="font-semibold">Knowledge <span className="ml-1 text-xs font-normal text-slate-500">Sistem · yalnızca sana görünür</span></p>
        {yeniKod ? <>
          <p className="mt-1">Mesajların artık uçtan uca şifreli. Anahtarın bu cihazda otomatik oluşturuldu. Yeni bir cihazda mesajlarını açmak için aşağıdaki kurtarma kodu gerekir. Bir yere kaydet; sunucu bu kodu görmez ve kaybedersen biz de kurtaramayız.</p>
          <p className="mt-2 select-all break-all rounded-xl bg-slate-950 px-3 py-2 font-mono text-base tracking-wider text-cyan-200">{yeniKod}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => void kopyala()} className="min-h-10 rounded-full bg-white/10 px-4 text-xs font-semibold text-white">{kopyalandi ? "Kopyalandı" : "Kopyala"}</button>
            <button type="button" onClick={kapat} className="min-h-10 rounded-full bg-blue-600 px-4 text-xs font-semibold text-on-accent">Kaydettim</button>
          </div>
          <p className="mt-2 text-xs text-slate-500">Bu mesaj kapatıldığında kod tekrar gösterilemez.</p>
        </> : <>
          <p className="mt-1">Bu cihazda mesajlarını açmak için kurtarma kodunu gir.</p>
          <form onSubmit={gonder} className="mt-2 flex flex-col gap-2 sm:flex-row">
            <input value={girilen} onChange={(e) => setGirilen(e.target.value)} required autoComplete="off" spellCheck={false} placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX" className="min-h-11 min-w-0 flex-1 rounded-xl border border-white/10 bg-slate-950 px-3 font-mono text-sm" />
            <button disabled={islemde || !girilen.trim()} className="min-h-11 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-on-accent disabled:opacity-50">{islemde ? "Açılıyor…" : "Aç"}</button>
          </form>
          {hata && <p role="alert" className="mt-2 text-xs text-rose-300">{hata}</p>}
        </>}
      </div>
    </aside>
  );
}
