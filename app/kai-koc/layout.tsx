// KAI Koç is paused: the screen stays visible but blurred behind a "Yakında" label.
// Set KAI_KOC_ACIK=1 to open it again.
export default function KaiKocKapisi({ children }: { children: React.ReactNode }) {
  if (process.env.KAI_KOC_ACIK === "1") return children;
  return (
    <div data-app-theme="light" className="relative h-dvh overflow-hidden bg-slate-950">
      <div inert aria-hidden="true" className="pointer-events-none select-none blur-[4px]">{children}</div>
      <div className="absolute inset-0 z-20 flex flex-col items-center justify-center px-6 text-center">
        <div className="rounded-3xl border border-white/10 bg-slate-900/90 px-10 py-8 shadow-2xl">
          <p className="text-3xl font-bold text-slate-100">Yakında</p>
          <p className="mt-2 text-sm text-slate-400">KAI Koç hazırlanıyor.</p>
        </div>
      </div>
    </div>
  );
}
