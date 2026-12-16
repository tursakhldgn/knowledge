import Image from "next/image";
import type { Kisi } from "./tipler";

export default function Avatar({ kisi }: { kisi: Kisi }) {
  return (
    <span className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/10 bg-slate-800 text-sm font-semibold text-cyan-100">
      {kisi.avatar_url ? <Image src={kisi.avatar_url} alt="" fill sizes="40px" unoptimized className="object-cover" /> : kisi.takma_ad[0]?.toUpperCase() ?? "?"}
    </span>
  );
}
