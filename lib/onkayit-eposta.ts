import { createHmac, timingSafeEqual } from "node:crypto";

export const SITE_URL = (process.env.SITE_URL || "https://knawledge.sbs").replace(/\/$/, "");

function gizli() {
  return process.env.CRON_SECRET || "";
}

export function iptalJetonu(eposta: string) {
  return createHmac("sha256", gizli()).update(eposta.trim().toLowerCase()).digest("hex");
}

export function iptalJetonuDogru(eposta: string, jeton: string) {
  if (!gizli() || !jeton) return false;
  const beklenen = Buffer.from(iptalJetonu(eposta));
  const gelen = Buffer.from(jeton);
  return beklenen.length === gelen.length && timingSafeEqual(beklenen, gelen);
}

export function iptalAdresi(eposta: string) {
  return `${SITE_URL}/api/onkayit/cik?e=${encodeURIComponent(eposta)}&t=${iptalJetonu(eposta)}`;
}

type Icerik = { onizleme: string; baslik: string; giris: string; maddeler: string[]; dugme: string; kapanis: string };

function kapsa(i: Icerik, iptal: string) {
  const maddeler = i.maddeler
    .map((m) => `<tr><td valign="top" style="padding:6px 12px 6px 0;color:#2563eb;font-size:16px;line-height:22px">&#10003;</td><td style="padding:6px 0;font-size:15px;line-height:22px;color:#334155">${m}</td></tr>`)
    .join("");
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${i.baslik}</title></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${i.onizleme}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td align="center" style="padding:0 0 20px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="padding-right:12px"><img src="${SITE_URL}/icon-192.png" width="44" height="44" alt="" style="display:block;border-radius:11px"></td>
<td style="font-size:22px;font-weight:700;letter-spacing:-0.3px;color:#0f172a">Knowledge</td></tr></table></td></tr>
<tr><td style="background:#ffffff;border-radius:16px;border:1px solid #e2e8f0;padding:36px 32px">
<h1 style="margin:0 0 16px;font-size:24px;line-height:32px;font-weight:700;color:#0f172a">${i.baslik}</h1>
<p style="margin:0 0 20px;font-size:15px;line-height:24px;color:#334155">${i.giris}</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 28px">${maddeler}</table>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 24px"><tr><td style="border-radius:10px;background:#2563eb"><a href="${SITE_URL}" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none">${i.dugme}</a></td></tr></table>
<p style="margin:0;font-size:14px;line-height:22px;color:#64748b">${i.kapanis}</p>
</td></tr>
<tr><td align="center" style="padding:24px 16px 0;font-size:12px;line-height:18px;color:#64748b">
Bu e-postayı, Knowledge ön kayıt sayfasında bu adresi paylaştığın için aldın.<br>
Artık e-posta almak istemiyorsan <a href="${iptal}" style="color:#64748b;text-decoration:underline">buradan çıkabilirsin</a>.<br>
<a href="${SITE_URL}/gizlilik" style="color:#64748b">Gizlilik ve KVKK</a> &nbsp;·&nbsp; <a href="${SITE_URL}/kosullar" style="color:#64748b">Kullanım Koşulları</a>
</td></tr></table></td></tr></table></body></html>`;
}

const MADDELER = [
  "Ders sorularını sor, diğer öğrencilerin anlatımlarına ulaş",
  "Kendi anlatımınla katkı yap, oylarla öne çık",
  "KAI Koç ile soru ve anlatımlar arasında hızlıca ara",
  "Özel mesajlar uçtan uca şifreli, odaklanmak için Pomodoro hazır",
];

function duzMetin(i: Icerik, iptal: string) {
  return `${i.baslik}\n\n${i.giris}\n\n${i.maddeler.map((m) => `- ${m}`).join("\n")}\n\n${i.dugme}: ${SITE_URL}\n\n${i.kapanis}\n\n--\nBu e-postayı Knowledge ön kayıt sayfasında bu adresi paylaştığın için aldın. Artık e-posta almak istemiyorsan: ${iptal}`;
}

export function hosgeldinSablonu(eposta: string) {
  const iptal = iptalAdresi(eposta);
  const i: Icerik = {
    onizleme: "Ön kaydın alındı. Knowledge açıldığında sana haber vereceğiz.",
    baslik: "Ön kaydın alındı",
    giris: "Knowledge'ı seçtiğin için teşekkür ederiz. Knowledge, öğrencilerin soru sorduğu ve birbirine anlattığı yeni bir topluluk. Platform açıldığı gün bu adrese bir bildirim göndereceğiz.",
    maddeler: MADDELER,
    dugme: "Knowledge'ı keşfet",
    kapanis: "Şimdilik yapman gereken bir şey yok. Görüşmek üzere,<br>Knowledge ekibi",
  };
  return { konu: "Knowledge ön kaydın alındı", html: kapsa(i, iptal), metin: duzMetin(i, iptal), iptal };
}

export function hatirlatmaSablonu(eposta: string) {
  const iptal = iptalAdresi(eposta);
  const i: Icerik = {
    onizleme: "Knowledge artık açık. Hesabını oluşturmak bir dakikanı alır.",
    baslik: "Knowledge artık açık",
    giris: "Ön kayıt yaptığın Knowledge kullanıma açıldı. Hesabını oluşturup soru sormaya ve anlatımları okumaya hemen başlayabilirsin.",
    maddeler: MADDELER,
    dugme: "Hesabını oluştur",
    kapanis: "Üyeliğin birkaç dakikanı alır. Görüşmek üzere,<br>Knowledge ekibi",
  };
  return { konu: "Knowledge artık açık: hesabını oluştur", html: kapsa(i, iptal), metin: duzMetin(i, iptal), iptal };
}

export async function epostaGonder(alici: string, sablon: { konu: string; html: string; metin: string; iptal: string }) {
  const anahtar = process.env.RESEND_API_KEY;
  const gonderen = process.env.EPOSTA_GONDEREN;
  if (!anahtar || !gonderen) return false;
  const yanit = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${anahtar}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: gonderen,
      to: [alici],
      subject: sablon.konu,
      html: sablon.html,
      text: sablon.metin,
      headers: { "List-Unsubscribe": `<${sablon.iptal}>` },
    }),
  });
  return yanit.ok;
}
