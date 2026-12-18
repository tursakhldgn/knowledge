import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Ön kayıt (bekleme listesi) yönlendirmesi.
 *
 * AÇMAK:   hosting panelinde ONKAYIT_URL=/onkayit (sitenin kendi ön kayıt sayfası) ya da başka bir tam adres ekle ve yeniden yayınla.
 * KAPATMAK (lansman): ONKAYIT_URL değişkenini sil (ya da boş bırak) ve yeniden yayınla.
 *
 * Yönlendirme geçici (307) olduğu için tarayıcılar ve arama motorları kalıcı olarak hatırlamaz.
 * Site sahibi için isteğe bağlı gizli giriş: ONKAYIT_ANAHTAR=bir-gizli-kelime tanımlarsan
 * https://knawledge.sbs/?erisim=bir-gizli-kelime adresi bu tarayıcıya 30 günlük erişim çerezi verir.
 */
const CEREZ = "knowledge-erisim";

export function proxy(request: NextRequest) {
  const hedef = process.env.ONKAYIT_URL?.trim();
  if (!hedef) return NextResponse.next();

  let hedefUrl: URL;
  try {
    hedefUrl = new URL(hedef, request.url); // "/onkayit" gibi göreli adres de olur.
  } catch {
    return NextResponse.next(); // Hatalı adres siteyi kilitlemesin.
  }
  // Sonsuz döngü koruması: zaten hedef sayfadaysa dokunma.
  if (hedefUrl.host === request.nextUrl.host && hedefUrl.pathname === request.nextUrl.pathname) return NextResponse.next();

  const anahtar = process.env.ONKAYIT_ANAHTAR?.trim();
  if (anahtar) {
    if (request.cookies.get(CEREZ)?.value === anahtar) return NextResponse.next();
    if (request.nextUrl.searchParams.get("erisim") === anahtar) {
      const temiz = request.nextUrl.clone();
      temiz.searchParams.delete("erisim");
      const yanit = NextResponse.redirect(temiz);
      yanit.cookies.set(CEREZ, anahtar, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 30, path: "/" });
      return yanit;
    }
  }

  return NextResponse.redirect(hedefUrl, 307);
}

export const config = {
  // API, Next iç dosyaları, statik dosyalar ve yasal sayfalar yönlendirilmez.
  matcher: ["/((?!api|_next|onkayit|gizlilik|kosullar|favicon.ico|manifest.webmanifest|.*\\.[a-zA-Z0-9]+$).*)"],
};
