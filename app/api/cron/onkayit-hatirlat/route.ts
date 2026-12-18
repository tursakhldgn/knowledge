import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { epostaGonder, hatirlatmaSablonu } from "@/lib/onkayit-eposta";

export const maxDuration = 60;

/**
 * Günde bir çalışır (vercel.json). Site açıldıktan sonra (ONKAYIT_URL tanımsızken),
 * hâlâ üye olmamış ön kayıtlılara 3 günde bir, en fazla 5 kez hatırlatma gönderir.
 */
export async function GET(request: Request) {
  const sir = process.env.CRON_SECRET;
  if (!sir || request.headers.get("authorization") !== `Bearer ${sir}`) return NextResponse.json({ hata: "yetkisiz" }, { status: 401 });
  if (process.env.ONKAYIT_URL?.trim()) return NextResponse.json({ atlandi: "site henuz acilmadi (ONKAYIT_URL tanimli)" });
  const servisAnahtari = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!servisAnahtari) return NextResponse.json({ hata: "SUPABASE_SERVICE_ROLE_KEY tanimli degil" }, { status: 500 });

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, servisAnahtari, { auth: { persistSession: false } });
  const { data, error } = await supabase.rpc("onkayit_hatirlatma_adaylari", { p_limit: 80 });
  if (error) return NextResponse.json({ hata: "liste alinamadi" }, { status: 500 });

  let gonderilen = 0;
  for (const kisi of (data ?? []) as { id: string; eposta: string }[]) {
    try {
      if (!(await epostaGonder(kisi.eposta, hatirlatmaSablonu(kisi.eposta)))) continue;
      const { data: satir } = await supabase.from("onkayit").select("hatirlatma_sayisi").eq("id", kisi.id).single();
      await supabase.from("onkayit").update({ son_hatirlatma: new Date().toISOString(), hatirlatma_sayisi: (satir?.hatirlatma_sayisi ?? 0) + 1 }).eq("id", kisi.id);
      gonderilen++;
    } catch (e) {
      console.error("hatirlatma gonderilemedi", e);
    }
  }
  return NextResponse.json({ gonderilen, aday: data?.length ?? 0 });
}
