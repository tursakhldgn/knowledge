"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import ProfilKatkilari from "./[kullanici_id]/ProfilKatkilari";
import { supabase } from "@/lib/supabase";

export default function ProfilSayfasi() {
  const router = useRouter();
  const [kullaniciId, setKullaniciId] = useState("");
  useEffect(() => {
    let aktif = true;
    void supabase.auth.getUser().then(({ data }) => {
      if (!aktif) return;
      if (!data.user) router.replace("/giris");
      else setKullaniciId(data.user.id);
    });
    return () => { aktif = false; };
  }, [router]);
  return kullaniciId ? <ProfilKatkilari kullaniciId={kullaniciId} /> : <main className="min-h-dvh pb-28 text-center text-sm text-slate-400">Profil yükleniyor…</main>;
}
