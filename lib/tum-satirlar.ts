// Supabase returns at most 1000 rows per request (the project's default
// max-rows). This helper keeps asking for the next 1000 until everything is
// loaded, so counts like votes don't silently stop at 1000.
// The query passed in must have a stable order (e.g. ordered by id).
const SAYFA_BOYUTU = 1000;

type Sonuc<T> = { data: T[] | null; error: { message: string } | null };

export async function tumSatirlar<T>(
  sayfaGetir: (bas: number, son: number) => PromiseLike<Sonuc<T>>
): Promise<Sonuc<T>> {
  const hepsi: T[] = [];
  for (let bas = 0; ; bas += SAYFA_BOYUTU) {
    const { data, error } = await sayfaGetir(bas, bas + SAYFA_BOYUTU - 1);
    if (error) return { data: null, error };
    const satirlar = data ?? [];
    hepsi.push(...satirlar);
    if (satirlar.length < SAYFA_BOYUTU) return { data: hepsi, error: null };
  }
}
