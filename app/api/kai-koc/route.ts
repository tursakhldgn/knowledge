import { createClient } from "@supabase/supabase-js";

// KAI Koç: topluluk araması. Önce öğrencilerin sorduğu sorular ve oy/rozet almış anlatımlar taranır.
// Hiçbir şey bulunamazsa ve sunucuda BRAVE_SEARCH_API_KEY tanımlıysa, kişi başı sınırlı bir internet
// araması yedek olarak sunulur (yalnızca bağlantı ve kısa özet gösterir, yapay zekâ kullanılmaz).

export const maxDuration = 30;

const MAKS_METIN = 500;
const MAKS_ANLATIM = 3000;
const KISI_WEB_LIMITI = 5;
const GENEL_WEB_LIMITI = Math.min(Math.max(Number(process.env.KAI_WEB_GUNLUK_GENEL) || 300, 0), 5000);

type AramaSatiri = {
  tur: "anlatim" | "cevapsiz_soru";
  soru_id: string;
  soru_baslik: string;
  soru_ders: string;
  soru_konu: string;
  soru_aciklama: string | null;
  anlatim_id: string | null;
  anlatim_icerik: string | null;
  yazar: string | null;
  rozet: string | null;
  faydali: number;
  yetersiz: number;
  yanlis: number;
  eslesme: number;
};

function hata(mesaj: string, durum: number) {
  return Response.json({ hata: mesaj }, { status: durum });
}

// Arama sonucundaki özetlerde HTML kalmasın; yalnızca düz metin gösterilir.
const duzMetin = (s: unknown, uzunluk: number) =>
  typeof s === "string" ? s.replace(/<[^>]*>/g, "").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim().slice(0, uzunluk) : "";

async function internetteAra(sorgu: string) {
  const anahtar = process.env.BRAVE_SEARCH_API_KEY;
  if (!anahtar) return null;
  const adres = new URL("https://api.search.brave.com/res/v1/web/search");
  adres.searchParams.set("q", sorgu);
  adres.searchParams.set("country", "TR");
  adres.searchParams.set("search_lang", "tr");
  adres.searchParams.set("ui_lang", "tr-TR");
  // Uygulama 15 yaş ve üzerine açık: uygunsuz sonuçlar en katı ayarla süzülür.
  adres.searchParams.set("safesearch", "strict");
  adres.searchParams.set("count", "5");
  adres.searchParams.set("text_decorations", "false");
  const yanit = await fetch(adres, {
    headers: { accept: "application/json", "x-subscription-token": anahtar },
    signal: AbortSignal.timeout(10_000),
  });
  if (!yanit.ok) throw new Error(`arama ${yanit.status}`);
  const govde = (await yanit.json()) as { web?: { results?: Array<{ title?: string; url?: string; description?: string; meta_url?: { hostname?: string } }> } };
  return (govde.web?.results ?? []).flatMap((r) => {
    let adresi: URL;
    try { adresi = new URL(r.url ?? ""); } catch { return []; }
    if (adresi.protocol !== "https:" && adresi.protocol !== "http:") return [];
    return [{ baslik: duzMetin(r.title, 140), adres: adresi.toString(), ozet: duzMetin(r.description, 260), site: adresi.hostname.replace(/^www\./, "") }];
  }).slice(0, 5);
}

export async function POST(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return hata("Uygulama veritabanı ayarı eksik.", 503);

  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  if (!token) return hata("Devam etmek için giriş yapmalısın.", 401);

  const supabase = createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: kullanici, error: kullaniciHatasi } = await supabase.auth.getUser(token);
  if (kullaniciHatasi || !kullanici.user) return hata("Oturumun süresi dolmuş. Tekrar giriş yap.", 401);

  let govde: unknown;
  try {
    govde = await request.json();
  } catch {
    return hata("İstek okunamadı.", 400);
  }
  const { metin, ders, internet } = (govde ?? {}) as { metin?: unknown; ders?: unknown; internet?: unknown };
  const temizMetin = typeof metin === "string" ? metin.trim() : "";
  const temizDers = typeof ders === "string" ? ders.trim().slice(0, 80) : "";
  if (temizMetin.length < 3) return hata("Sorunu birkaç kelimeyle yaz.", 400);
  if (temizMetin.length > MAKS_METIN) return hata(`Soru en fazla ${MAKS_METIN} karakter olabilir.`, 400);

  // İnternet yedeği: kullanıcı özellikle isterse çalışır; hak sayımı veritabanında yapılır.
  if (internet === true) {
    if (!process.env.BRAVE_SEARCH_API_KEY) return hata("İnternet araması şu an kapalı.", 404);
    const { error: hakHatasi } = await supabase.rpc("kai_web_arama_hakki", { kisi_limit: KISI_WEB_LIMITI, genel_limit: GENEL_WEB_LIMITI });
    if (hakHatasi) {
      if (hakHatasi.message.includes("KAI_WEB_KISI_LIMIT")) return hata(`Günde en fazla ${KISI_WEB_LIMITI} internet araması yapabilirsin. Yarın tekrar dene ya da topluluğa sor.`, 429);
      if (hakHatasi.message.includes("KAI_WEB_GENEL_LIMIT")) return hata("Bugünkü internet araması hakkı doldu. Topluluğa sormayı dene.", 429);
      console.error("[KAI Koç] İnternet arama hakkı hatası:", hakHatasi.message);
      return hata("İnternet araması şu anda kullanılamıyor.", 503);
    }
    try {
      const sonuclar = await internetteAra([temizDers, temizMetin].filter(Boolean).join(" "));
      return Response.json({ internet: sonuclar ?? [] });
    } catch (e) {
      console.error("[KAI Koç] İnternet araması hatası:", (e as Error).message);
      return hata("İnternet araması şu an cevap veremedi. Biraz sonra tekrar dene.", 502);
    }
  }

  const { data, error } = await supabase.rpc("kai_topluluk_ara", { p_metin: temizMetin, p_ders: temizDers, p_limit: 10 });
  if (error) {
    console.error("[KAI Koç] Topluluk araması hatası:", error.message);
    return hata("KAI Koç şu anda kullanılamıyor. Biraz sonra tekrar dene.", 503);
  }
  const satirlar = (data ?? []) as AramaSatiri[];
  // Dört soru, her sorudan yalnızca en iyi (ilk sıradaki) anlatım.
  const anlatimlar = satirlar.filter((s) => s.tur === "anlatim");
  const dortSoru = anlatimlar.filter((s, i) => anlatimlar.findIndex((x) => x.soru_id === s.soru_id) === i).slice(0, 4);
  return Response.json({
    anlatimlar: dortSoru.map((s) => ({ ...s, anlatim_icerik: (s.anlatim_icerik ?? "").slice(0, MAKS_ANLATIM) })),
    cevapsizlar: satirlar.filter((s) => s.tur === "cevapsiz_soru"),
    internetAcik: !!process.env.BRAVE_SEARCH_API_KEY,
  });
}
