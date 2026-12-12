// Long .in() lists make the request URL too long, so ids are sent in chunks.
const PARCA_BOYUTU = 100;

type Sonuc<T> = { data: T[] | null; error: { message: string } | null };

export async function parcala<T>(
  idler: string[],
  getir: (parca: string[]) => Promise<Sonuc<T>>
): Promise<Sonuc<T>> {
  const hepsi: T[] = [];
  for (let bas = 0; bas < idler.length; bas += PARCA_BOYUTU) {
    const { data, error } = await getir(idler.slice(bas, bas + PARCA_BOYUTU));
    if (error) return { data: null, error };
    hepsi.push(...(data ?? []));
  }
  return { data: hepsi, error: null };
}
