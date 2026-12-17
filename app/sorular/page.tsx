import { Suspense } from "react";
import SoruAkisi from "@/components/SoruAkisi";

export default function SorularPage() {
  return <Suspense fallback={<main className="min-h-dvh" />}><SoruAkisi mode="home" /></Suspense>;
}
