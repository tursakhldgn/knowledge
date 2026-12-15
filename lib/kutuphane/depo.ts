// Local-only library storage. Each signed-in user gets a separate database.
export type Dosya = {
  id: string; ad: string; uzanti: string; boyut: number; icerik: Blob; ozet: string;
  kategori: string; klasor: string; etiketler: string[]; anahtar: string[];
  favori: boolean; eklenme: number; metin: string;
};
export const BOS_KATEGORI = "Kategorilendirilmemiş";
export const veritabaniAdi = (uid: string) => `knowledge-kutuphane-${uid}`;

function ac(uid: string) {
  return new Promise<IDBDatabase>((tamam, hata) => {
    const istek = indexedDB.open(veritabaniAdi(uid), 1);
    istek.onupgradeneeded = () => {
      istek.result.createObjectStore("dosyalar", { keyPath: "id" });
      istek.result.createObjectStore("klasorler", { keyPath: "ad" });
    };
    istek.onsuccess = () => tamam(istek.result);
    istek.onerror = () => hata(istek.error);
  });
}

async function islem<T>(uid: string, depo: string, mod: IDBTransactionMode, is: (d: IDBObjectStore) => IDBRequest<T>) {
  const vt = await ac(uid);
  try {
    return await new Promise<T>((tamam, hata) => {
      const tx = vt.transaction(depo, mod);
      const istek = is(tx.objectStore(depo));
      // A write only counts once the transaction commits (quota errors abort it).
      tx.oncomplete = () => tamam(istek.result);
      tx.onabort = tx.onerror = () => hata(tx.error ?? istek.error);
    });
  } finally {
    vt.close();
  }
}

export const dosyalariGetir = (uid: string) => islem<Dosya[]>(uid, "dosyalar", "readonly", (d) => d.getAll());
export const dosyaYaz = (uid: string, dosya: Dosya) => islem(uid, "dosyalar", "readwrite", (d) => d.put(dosya));
export const dosyaSil = (uid: string, id: string) => islem(uid, "dosyalar", "readwrite", (d) => d.delete(id));
export const klasorleriGetir = async (uid: string) =>
  (await islem<{ ad: string }[]>(uid, "klasorler", "readonly", (d) => d.getAll())).map((k) => k.ad);
export const klasorYaz = (uid: string, ad: string) => islem(uid, "klasorler", "readwrite", (d) => d.put({ ad }));

// Renames a folder, or removes it when `yeni` is empty. Files are never deleted; they move with the
// folder, or become folderless. One transaction, so it either happens completely or not at all.
export async function klasorDegistir(uid: string, eski: string, yeni: string) {
  const vt = await ac(uid);
  try {
    await new Promise<void>((tamam, hata) => {
      const tx = vt.transaction(["dosyalar", "klasorler"], "readwrite");
      const dosyalar = tx.objectStore("dosyalar");
      const istek = dosyalar.getAll();
      istek.onsuccess = () => {
        for (const d of istek.result as Dosya[]) if (d.klasor === eski) dosyalar.put({ ...d, klasor: yeni });
        tx.objectStore("klasorler").delete(eski);
        if (yeni) tx.objectStore("klasorler").put({ ad: yeni });
      };
      tx.oncomplete = () => tamam();
      tx.onabort = tx.onerror = () => hata(tx.error);
    });
  } finally {
    vt.close();
  }
}

// Bulk edit / delete in one transaction: either every selected file changes or none does.
export async function topluIslem(uid: string, idler: string[], fark: Partial<Dosya> | null) {
  const vt = await ac(uid);
  try {
    await new Promise<void>((tamam, hata) => {
      const tx = vt.transaction("dosyalar", "readwrite");
      const depo = tx.objectStore("dosyalar");
      for (const id of idler) {
        if (!fark) { depo.delete(id); continue; }
        const g = depo.get(id);
        g.onsuccess = () => { if (g.result) depo.put({ ...g.result, ...fark }); };
      }
      tx.oncomplete = () => tamam();
      tx.onabort = tx.onerror = () => hata(tx.error);
    });
  } finally {
    vt.close();
  }
}
