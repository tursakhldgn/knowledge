"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { supabase } from "@/lib/supabase";

// Google/Apple users must finish the age step before using the app.
export default function YasKapisi() {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname === "/giris" || pathname === "/gizlilik" || pathname === "/kosullar") return;
    void supabase.auth.getSession().then(({ data }) => {
      const user = data.session?.user;
      if (user && ["google", "apple"].includes(user.app_metadata.provider ?? "") && user.user_metadata?.yas_onayi !== true) {
        window.location.replace("/giris");
      }
    });
  }, [pathname]);
  return null;
}
