import { createClient } from "@supabase/supabase-js";

export type PaylasilanSoru = { id: string; ders: string; konu: string; baslik: string; anlatim_sayisi: number };

// Server-side lookup for shared links. Uses the public anon key and a
// database function that returns only a question's title, subject, topic
// and answer count, so people who aren't signed in can open the link.
export async function paylasilanSoruGetir(id: string): Promise<PaylasilanSoru | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  });
  const { data, error } = await supabase.rpc("paylasilan_soru", { p_soru_id: id });
  if (error || !Array.isArray(data) || data.length === 0) return null;
  return data[0] as PaylasilanSoru;
}
