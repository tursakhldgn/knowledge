  import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { IBM_Plex_Sans } from "next/font/google";
import "./globals.css";
import Menu from "@/components/Menu";

// latin-ext is needed for Turkish letters (ş, ğ, ı, İ); without it they fall back to another font.
const plex = IBM_Plex_Sans({
  variable: "--font-plex",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
});

// Applies the saved theme before the first paint so the page doesn't flash.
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
        <Suspense fallback={<div className="h-[53px] border-b border-white/10 bg-slate-950" />}>
          <Menu />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
