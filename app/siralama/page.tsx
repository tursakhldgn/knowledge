import Link from "next/link";
import { FiArrowRight } from "react-icons/fi";

const OZELLIKLER = [
  { href: "/pomodoro", ad: "Pomodoro", aciklama: "Odak sayacı. Açtığında ekran yan döner; süreler ücretsiz." },
  { href: "/kutuphane", ad: "Kütüphanem", aciklama: "Notlarını ve dosyalarını cihazında sakla, KAI ile incele." },
  { href: "/gelisim", ad: "Gelişim analizi", aciklama: "Hangi konularda ilerlediğini gör." },
  { href: "/kaydedilenler", ad: "Kaydedilenler", aciklama: "Sonra bakmak için kaydettiğin sorular." },
];

export default function Katki() {
  return (
    <main data-app-theme="light" className="mx-auto min-h-dvh w-full max-w-5xl px-4 pb-32 pt-6 text-slate-100 sm:px-6 sm:pt-10">
      <header className="mb-5">
        <h1 className="text-3xl font-bold tracking-tight">Özellik Merkezi</h1>
      </header>
      <div className="grid items-start gap-4">
        <ul className="grid gap-3">
          {OZELLIKLER.map((o) => (
            <li key={o.href}>
              <Link href={o.href} className="flex min-h-20 items-center gap-3 rounded-3xl border border-white/10 bg-slate-900/80 p-5">
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-bold">{o.ad}</span>
                  <span className="mt-1 block text-sm text-slate-400">{o.aciklama}</span>
                </span>
                <FiArrowRight aria-hidden="true" className="shrink-0 text-cyan-300" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
