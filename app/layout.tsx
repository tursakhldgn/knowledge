import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { IBM_Plex_Sans } from "next/font/google";
import "./globals.css";
import Menu from "@/components/Menu";
import YasKapisi from "@/components/giris/YasKapisi";
import AcilisEkrani from "@/components/AcilisEkrani";
import HesapAskidaKapisi from "@/components/HesapAskidaKapisi";
import KopyaKorumasi from "@/components/KopyaKorumasi";

// latin-ext is needed for Turkish letters (ş, ğ, ı, İ); without it they fall back to another font.
const plex = IBM_Plex_Sans({
  variable: "--font-plex",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
});

// Static-only bootstrap: this literal reads a fixed localStorage key and never
// interpolates account or user supplied values.
const temaBetigi = `try{var t=localStorage.getItem("knowledge-tema");if(t!=="light"&&t!=="dark"&&t!=="system")t="light";if(t==="system")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme="light"}`;

export const metadata: Metadata = {
  title: "Knowledge",
  applicationName: "Knowledge",
  appleWebApp: {
    capable: true,
    title: "Knowledge",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: "/icon-192.png",
    apple: "/apple-touch-icon.png",
  },
  description: "Anlamadığını sor, bildiğini anlat ve birlikte öğren.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFFCF9" },
    { media: "(prefers-color-scheme: dark)", color: "#0E1220" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="tr"
      data-theme="light"
      suppressHydrationWarning
      className={`${plex.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: temaBetigi }} />
      </head>
      <body className="min-h-full flex flex-col">
        <KopyaKorumasi />
        <Suspense fallback={<AcilisEkrani />}>
          <HesapAskidaKapisi>
            <YasKapisi />
            <Menu />
            {children}
          </HesapAskidaKapisi>
        </Suspense>
      </body>
    </html>
  );
}
