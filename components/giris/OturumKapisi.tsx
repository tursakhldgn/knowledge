"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

// Signed-out visitors go straight to the login screen.
export default function OturumKapisi({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [girisli, setGirisli] = useState(false);
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) setGirisli(true);
      else router.replace("/giris");
    });
  }, [router]);
  return girisli ? children : null;
}
