import { Suspense } from "react";
import SoruAkisi from "@/components/SoruAkisi";

export default function SoruEklePage() {
  return <Suspense fallback={<main className="min-h-dvh" />}><SoruAkisi mode="create" /></Suspense>;
}
