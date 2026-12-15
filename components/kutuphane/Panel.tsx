"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { FiX } from "react-icons/fi";

// Bottom sheet on phones, centred dialog on larger screens. The native <dialog>
// gives focus trapping, Escape handling and stacking above the bottom menu.
export default function Panel({ baslik, onKapat, genis, children }: {
  baslik: string; onKapat: () => void; genis?: boolean; children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    return () => d.close();
  }, []);

  // Blur first so a field that saves on blur is not lost when closing with Escape.
  const kapat = () => { (document.activeElement as HTMLElement | null)?.blur(); onKapat(); };

  return (
    <dialog ref={ref} aria-label={baslik}
      onCancel={(e) => { e.preventDefault(); kapat(); }}
      onClick={(e) => { if (e.target === e.currentTarget) kapat(); }}
      className={`fixed inset-x-0 bottom-0 top-auto m-0 mx-auto max-h-[92dvh] w-full max-w-full overflow-y-auto overscroll-contain rounded-t-3xl bg-slate-900 p-0 text-slate-100 shadow-2xl backdrop:bg-black/50 sm:inset-0 sm:m-auto sm:h-fit sm:rounded-3xl ${genis ? "sm:max-w-2xl" : "sm:max-w-md"}`}>
      <div className="px-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] pt-3">
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 className="min-w-0 flex-1 pt-2.5 text-base font-semibold leading-snug [overflow-wrap:anywhere]">{baslik}</h2>
          <button type="button" aria-label="Kapat" onClick={kapat} className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-white/5">
            <FiX aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
