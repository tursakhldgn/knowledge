import { notFound } from "next/navigation";

// Hidden for now; set VIDEO_NOTLARI_ACIK=1 to bring the feature back.
export default function VideoNotlariKapisi({ children }: { children: React.ReactNode }) {
  if (process.env.VIDEO_NOTLARI_ACIK !== "1") notFound();
  return children;
}
