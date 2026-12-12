import type { Kisi } from "./tipler";

export default function Avatar({ kisi }: { kisi: Kisi }) {
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/10 bg-slate-800 text-sm font-semibold text-cyan-100">
      {kisi.avatar_url ? <img src={kisi.avatar_url} alt="" className="h-full w-full object-cover" /> : kisi.takma_ad[0]?.toUpperCase() ?? "?"}
    </span>
  );
}
