import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { epostaGonder, hosgeldinSablonu } from "@/lib/onkayit-eposta";

const EPOSTA_DESENI = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const sinir = new Map<string, number[]>();

function sinirAsildi(ip: string) {
  const simdi = Date.now();
  const kayitlar = (sinir.get(ip) ?? []).filter((t) => simdi - t < 3_600_000);
  kayitlar.push(simdi);
  sinir.set(ip, kayitlar);
  if (sinir.size > 5000) sinir.clear();
  return kayitlar.length > 5;
}

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "bilinmiyor";
  if (sinirAsildi(ip)) return NextResponse.json({ hata: "Çok fazla deneme. Biraz sonra tekrar dene." }, { status: 429 });

  const govde = (await request.json().catch(() => null)) as { eposta?: unknown } | null;
  const eposta = typeof govde?.eposta === "string" ? govde.eposta.trim() : "";
  if (eposta.length > 254 || !EPOSTA_DESENI.test(eposta)) return NextResponse.json({ hata: "Geçerli bir e-posta adresi gir." }, { status: 400 });

  // Site sahibi: bu adres girilirse listeye eklenmez; yalnızca bu tarayıcıya erişim çerezi verilir.
  const sahip = process.env.ONKAYIT_SAHIP_EPOSTASI?.trim().toLowerCase();
  if (sahip && eposta.toLowerCase() === sahip) {
    const anahtar = process.env.ONKAYIT_ANAHTAR?.trim();
    if (!anahtar) return NextResponse.json({ hata: "Sahip erişimi için ONKAYIT_ANAHTAR tanımlı olmalı." }, { status: 500 });
    const yanit = NextResponse.json({ ok: true, giris: true });
    yanit.cookies.set("knowledge-erisim", anahtar, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 30, path: "/" });
    return yanit;
  }

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  const { error } = await supabase.from("onkayit").insert({ eposta });
  if (error && error.code !== "23505") return NextResponse.json({ hata: "Kaydedilemedi. Biraz sonra tekrar dene." }, { status: 500 });

  // Mail yalnızca ilk kayıtta gider; aynı adresle tekrar denemek ek mail üretmez.
  if (!error) {
    try { await epostaGonder(eposta, hosgeldinSablonu(eposta)); } catch (e) { console.error("onkayit hosgeldin maili gonderilemedi", e); }
  }
  return NextResponse.json({ ok: true });
}
