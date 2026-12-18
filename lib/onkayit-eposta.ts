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

function kapsa(baslik: string, govde: string, dugme: string, iptal: string) {
  return `<!doctype html><html lang="tr"><body style="margin:0;background:#f1f5f9;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#0f172a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:20px;padding:32px 28px;text-align:center">
<tr><td><img src="${SITE_URL}/icon-192.png" width="72" height="72" alt="Knowledge" style="border-radius:18px"></td></tr>
<tr><td style="padding-top:16px;font-size:24px;font-weight:700">${baslik}</td></tr>
<tr><td style="padding-top:12px;font-size:15px;line-height:24px;color:#334155">${govde}</td></tr>
<tr><td style="padding-top:24px"><a href="${SITE_URL}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:600;padding:14px 28px;border-radius:12px">${dugme}</a></td></tr>
<tr><td style="padding-top:12px;font-size:13px;color:#64748b">${SITE_URL.replace("https://", "")}</td></tr>
</table>
<p style="max-width:480px;font-size:12px;line-height:18px;color:#64748b;margin:16px 0 0">Bu e-postayı Knowledge ön kayıt sayfasına adresini bıraktığın için aldın. Haber almak istemezsen <a href="${iptal}" style="color:#64748b">buradan çık</a>.</p>
</td></tr></table></body></html>`;
}

export function hosgeldinSablonu(eposta: string) {
  const iptal = iptalAdresi(eposta);
  return {
    konu: "Knowledge ön kaydın alındı",
    html: kapsa(
      "Ön kaydın alındı 🎉",
      "Knowledge, öğrencilerin soru sorup birbirine anlattığı yeni bir topluluk. Site açıldığında sana bu adrese haber vereceğiz.",
      "Knowledge'ı gör",
      iptal
    ),
    metin: `Ön kaydın alındı. Knowledge, öğrencilerin soru sorup birbirine anlattığı yeni bir topluluk. Site açıldığında bu adrese haber vereceğiz.\n${SITE_URL}\n\nHaber almak istemezsen: ${iptal}`,
    iptal,
  };
}

export function hatirlatmaSablonu(eposta: string) {
  const iptal = iptalAdresi(eposta);
  return {
    konu: "Knowledge açıldı, seni bekliyoruz",
    html: kapsa(
      "Knowledge açıldı!",
      "Ön kayıt yaptığın Knowledge artık açık. Hesabını oluştur, sorularını sor ve diğer öğrencilerin anlatımlarına göz at.",
      "Hemen üye ol",
      iptal
    ),
    metin: `Ön kayıt yaptığın Knowledge artık açık. Hesabını oluştur: ${SITE_URL}\n\nHaber almak istemezsen: ${iptal}`,
    iptal,
  };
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
