import type { Kisit } from "./tipler";

export default function AnlatimKisitiUyarisi({ anlatimKisiti, itirazTaslagi, setItirazTaslagi, itirazEt }: {
  anlatimKisiti: Kisit;
  itirazTaslagi: string;
  setItirazTaslagi: (v: string) => void;
  itirazEt: () => unknown;
}) {
  return (
      <section role="status" className="col-span-full rounded-2xl border border-amber-300/30 bg-amber-300/10 p-4 text-sm text-amber-100">
        <h2 className="font-semibold">Geçici anlatım kısıtı · Seviye {anlatimKisiti.seviye}/3</h2>
        <p className="mt-1">{anlatimKisiti.neden} Kısıt {new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(anlatimKisiti.bitis))} tarihinde sona erecek.</p>
        {anlatimKisiti.itiraz_bekliyor ? <p className="mt-2">İtirazın inceleme bekliyor.</p> : <div className="mt-3 grid gap-2">
          <label htmlFor="anlatim-itiraz" className="font-medium">Karara itiraz et</label>
          <textarea id="anlatim-itiraz" maxLength={2000} value={itirazTaslagi} onChange={(e) => setItirazTaslagi(e.target.value)} className="w-full rounded-xl border border-amber-200/20 bg-slate-950/60 px-3 py-2 text-slate-100" rows={3} placeholder="Neden yeniden incelenmesini istediğini açıkla (en az 10 karakter)" />
          <button type="button" onClick={() => void itirazEt()} className="min-h-10 justify-self-start rounded-lg bg-amber-200 px-4 font-semibold text-slate-950">İtirazı gönder</button>
        </div>}
      </section>
  );
}
