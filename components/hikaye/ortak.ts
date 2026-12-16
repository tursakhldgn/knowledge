import { supabase } from "@/lib/supabase";

export type Hikaye = { id: string; reklamveren: string; gorsel_yolu: string; baglanti: string | null; bitis: string };

export const gorselAdresi = (yol: string) => supabase.storage.from("hikayeler").getPublicUrl(yol).data.publicUrl;
