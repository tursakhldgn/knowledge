"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";

// "İşine yaradı mı?" under a KAI result. One answer per person and explanation; it can be changed.
export default function GeriBildirim({ anlatimId }: { anlatimId: string }) {
  const [cevap, setCevap] = useState<boolean | null>(null);
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState(false);

  async function gonder(yaradi: boolean) {
    setMesgul(true);
    setHata(false);
    const { error } = await supabase.from("kai_geri_bildirimleri")
      .upsert({ anlatim_id: anlatimId, yaradi }, { onConflict: "kullanici_id,anlatim_id" });
    if (error) setHata(true);
    else setCevap(yaradi);
    setMesgul(false);
  }

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3" role="group" aria-label="İşine yaradı mı?">
      <span className="mr-auto text-xs text-slate-400" aria-live="polite">
        {hata ? "Kaydedilemedi, tekrar dene." : cevap === null ? "İşine yaradı mı?" : "Teşekkürler, kaydedildi."}
      </span>
      {([[true, "Evet"], [false, "Hayır"]] as const).map(([deger, ad]) => (
        <button key={ad} type="button" disabled={mesgul} aria-pressed={cevap === deger} onClick={() => void gonder(deger)}
          className={`min-h-10 min-w-16 rounded-full border px-4 text-xs font-semibold transition disabled:opacity-60 ${cevap === deger ? "border-cyan-300 bg-cyan-300/15 text-cyan-200" : "border-white/10 text-slate-200 hover:bg-white/5"}`}>
          {ad}
        </button>
      ))}
    </div>
  );
}
