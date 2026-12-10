import { ImageResponse } from "next/og";
import { paylasilanSoruGetir } from "@/lib/paylasilan-soru";

export const alt = "Knowledge meydan okuma";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// The link preview shown in WhatsApp, X, iMessage etc.
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const soru = await paylasilanSoruGetir(id);
  const baslik = soru ? (soru.baslik.length > 110 ? soru.baslik.slice(0, 107) + "…" : soru.baslik) : "Knowledge";
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#FFFCF9", padding: 64, color: "#141212", borderTop: "16px solid #C4234F" }}>
        <div style={{ display: "flex", fontSize: 34, fontWeight: 700 }}>Knowledge</div>
        <div style={{ display: "flex", fontSize: 58, fontWeight: 700, marginTop: 28 }}>Bunu çözebilir misin? 🤔</div>
        {soru && <div style={{ display: "flex", fontSize: 28, color: "#C4234F", marginTop: 28 }}>{`${soru.ders} / ${soru.konu}`}</div>}
        <div style={{ display: "flex", fontSize: 40, lineHeight: 1.3, marginTop: 12 }}>{baslik}</div>
        <div style={{ display: "flex", marginTop: "auto", gap: 20 }}>
          {["A", "B", "C", "D", "E"].map((h) => (
            <div key={h} style={{ width: 64, height: 64, borderRadius: 32, border: "5px solid #C4234F", color: "#C4234F", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28, fontWeight: 700 }}>{h}</div>
          ))}
        </div>
      </div>
    ),
    size
  );
}
