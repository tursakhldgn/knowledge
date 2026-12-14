"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

// Full-screen logo shown only while the app is opening. There is no minimum
// duration; `azami` is the longest it may cover the page.
export default function AcilisEkrani({ azami }: { azami?: number }) {
  const [kapali, setKapali] = useState(false);
  useEffect(() => {
    if (!azami) return;
    const zamanlayici = setTimeout(() => setKapali(true), azami);
    return () => clearTimeout(zamanlayici);
  }, [azami]);
  if (kapali) return null;
  return (
    <div data-app-theme="light" role="status" className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-slate-950">
      <Image src="/knowledge-mark.png" alt="Knowledge" width={720} height={508} priority className="h-auto w-32" />
      <div className="absolute bottom-[calc(env(safe-area-inset-bottom)+3rem)] flex flex-col items-center gap-3">
        <span aria-hidden="true" className="h-6 w-6 animate-spin rounded-full border-2 border-slate-500/30 border-t-blue-400" />
        <p className="text-sm font-medium text-slate-400">Yükleniyor…</p>
      </div>
    </div>
  );
}
