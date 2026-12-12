type GeminiMetinParcasi = { type?: unknown; text?: unknown };
type GeminiAdimi = { type?: unknown; content?: GeminiMetinParcasi[] };
type GeminiYaniti = { output_text?: unknown; steps?: GeminiAdimi[] };

export function geminiCiktiMetni(data: unknown): string {
  if (!data || typeof data !== "object") return "";

  const sonuc = data as GeminiYaniti;
  if (typeof sonuc.output_text === "string" && sonuc.output_text.trim()) {
    return sonuc.output_text.trim();
  }

  if (!Array.isArray(sonuc.steps)) return "";
  return sonuc.steps
    .filter((adim) => adim?.type === "model_output" && Array.isArray(adim.content))
    .flatMap((adim) => adim.content ?? [])
    .filter((parca) => parca?.type === "text" && typeof parca.text === "string")
    .map((parca) => (parca.text as string).trim())
    .filter(Boolean)
    .join("\n")
    .trim();
}
