import type { Kisi } from "./tipler";
import ProfilGorseli from "@/components/ProfilGorseli";

export default function Avatar({ kisi }: { kisi: Kisi }) {
  return (
    <ProfilGorseli avatarUrl={kisi.avatar_url} cerceveYolu={kisi.avatar_cerceve_yolu} ad={kisi.takma_ad} boyut="h-10 w-10" sizes="40px" />
  );
}
