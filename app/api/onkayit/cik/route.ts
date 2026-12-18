import { createClient } from "@supabase/supabase-js";
import { iptalJetonuDogru } from "@/lib/onkayit-eposta";

function sayfa(mesaj: string, durum = 200) {
  return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Knowledge</title><body style="font-family:system-ui;text-align:center;padding:64px 24px"><h1>Knowledge</h1><p>${mesaj}</p>`, {
    status: durum,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const eposta = url.searchParams.get("e") ?? "";
  const jeton = url.searchParams.get("t") ?? "";
  const servisAnahtari = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!eposta || !servisAnahtari || !iptalJetonuDogru(eposta, jeton)) return sayfa("Bu bağlantı geçersiz.", 400);
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, servisAnahtari, { auth: { persistSession: false } });
  const { error } = await supabase.from("onkayit").update({ abonelik_iptal: true }).ilike("eposta", eposta);
  if (error) return sayfa("İşlem yapılamadı. Biraz sonra tekrar dene.", 500);
  return sayfa("Bir daha e-posta göndermeyeceğiz.");
}
