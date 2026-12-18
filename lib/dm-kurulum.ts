import { supabase } from "@/lib/supabase";
import {
  cihazKimliginiSakla,
  dmKimliginiKurtar,
  kurtarmaKodunuDuzenle,
  kurtarmaKoduUret,
  yeniDmKimligiOlustur,
} from "@/lib/dm-encryption";
import type { DmIdentity, DmKeyBackup } from "@/lib/dm-encryption";

/**
 * Anahtar çifti ve kurtarma kodu tamamen bu cihazda üretilir.
 * Sunucuya yalnızca açık anahtar ve kodla şifrelenmiş yedek gider; kodun kendisi gitmez.
 */
export async function sifrelemeyiOtomatikKur(userId: string): Promise<{ kimlik: DmIdentity; kod: string }> {
  const kod = kurtarmaKoduUret();
  const { kimlik, yedek } = await yeniDmKimligiOlustur(kod);
  const { error } = await supabase.rpc("dm_anahtar_kur", {
    p_acik_anahtar: kimlik.publicKey,
    p_tuz: yedek.salt,
    p_iv: yedek.iv,
    p_sifreli_ozel_anahtar: yedek.encryptedPrivateKey,
  });
  if (error) throw new Error(error.code === "23505" ? "VAR" : "Şifreleme anahtarı kaydedilemedi. Biraz sonra tekrar dene.");
  await cihazKimliginiSakla(userId, kimlik);
  return { kimlik, kod };
}

export async function kodlaCihazdaAc(userId: string, girilen: string): Promise<DmIdentity> {
  const [publicResult, backupResult] = await Promise.all([
    supabase.from("dm_acik_anahtarlar").select("acik_anahtar").eq("kullanici_id", userId).single(),
    supabase.from("dm_anahtar_yedekleri").select("tuz, iv, sifreli_ozel_anahtar").eq("kullanici_id", userId).single(),
  ]);
  if (publicResult.error || backupResult.error || !publicResult.data || !backupResult.data) {
    throw new Error("Şifreleme anahtarı yedeği bulunamadı. Biraz sonra tekrar dene.");
  }
  const yedek: DmKeyBackup = { salt: backupResult.data.tuz, iv: backupResult.data.iv, encryptedPrivateKey: backupResult.data.sifreli_ozel_anahtar };
  // Eski elle girilmiş parolalar da çalışsın diye önce ham metin, sonra düzenlenmiş kod denenir.
  let kimlik: DmIdentity | null = null;
  for (const aday of [girilen, kurtarmaKodunuDuzenle(girilen)]) {
    if (!aday) continue;
    try { kimlik = await dmKimliginiKurtar(aday, yedek); break; } catch { /* sıradaki */ }
  }
  if (!kimlik) throw new Error("Kurtarma kodu yanlış.");
  if (kimlik.publicKey !== publicResult.data.acik_anahtar) throw new Error("Bu hesapla eşleşen şifreleme anahtarı açılamadı.");
  await cihazKimliginiSakla(userId, kimlik);
  return kimlik;
}
