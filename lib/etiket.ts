// "limit, #Türev" -> ["limit", "türev"]: at most 3 tags of up to 30 characters.
export function etiketleriAyir(metin: string): string[] {
  const liste = metin.split(",").map((e) => e.replace(/#/g, "").replace(/\s+/g, " ").trim().toLocaleLowerCase("tr").slice(0, 30).trim()).filter(Boolean);
  return [...new Set(liste)].slice(0, 3);
}
