import Image from "next/image";
import { supabase } from "@/lib/supabase";

export default function ProfilGorseli({
  avatarUrl,
  cerceveYolu,
  cerceveUrl,
  ad,
  boyut = "h-10 w-10",
  sizes = "40px",
  avatarCercevesi = "border border-white/10",
  cerceveRengi,
}: {
  avatarUrl: string | null;
  cerceveYolu?: string | null;
  cerceveUrl?: string | null;
  ad: string | null;
  boyut?: string;
  sizes?: string;
  avatarCercevesi?: string;
  cerceveRengi?: string;
}) {
  const frameUrl = cerceveUrl ?? (cerceveYolu
    ? supabase.storage.from("profil-cerceveleri").getPublicUrl(cerceveYolu).data.publicUrl
    : null);

  return (
    <span className={`relative inline-flex shrink-0 items-center justify-center overflow-visible ${boyut}`}>
      <span className={`absolute inset-[12%] flex items-center justify-center overflow-hidden rounded-full bg-slate-800 text-sm font-bold text-cyan-100 ${avatarCercevesi}`} style={cerceveRengi ? { borderColor: cerceveRengi } : undefined}>
        {avatarUrl ? <Image src={avatarUrl} alt="" fill sizes={sizes} unoptimized className="object-cover" /> : ad?.[0]?.toLocaleUpperCase("tr-TR") ?? "?"}
      </span>
      {frameUrl && <Image src={frameUrl} alt="" width={256} height={256} sizes={sizes} unoptimized className="pointer-events-none absolute -left-[18%] -top-[18%] z-10 h-[136%] w-[136%] object-contain" />}
    </span>
  );
}
