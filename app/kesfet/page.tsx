import { Suspense } from "react";
import SoruAkisi from "@/components/SoruAkisi";

export default function KesfetPage() {
  return <Suspense fallback={<main className="min-h-dvh" />}><SoruAkisi mode="discover" /></Suspense>;
}
