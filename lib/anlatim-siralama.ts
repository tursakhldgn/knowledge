export type AnlatimOySayilari = {
  faydali: number;
  yetersiz: number;
  yanlis: number;
};

export function anlatimPuani({ faydali, yetersiz, yanlis }: AnlatimOySayilari): number {
  const toplam = faydali + yetersiz + yanlis;
  if (toplam === 0) return 0;

  const z = 1.96;
  const oran = faydali / toplam;
  const zKare = z * z;
  const payda = 1 + zKare / toplam;
  const merkez = oran + zKare / (2 * toplam);
  const belirsizlik = z * Math.sqrt((oran * (1 - oran) + zKare / (4 * toplam)) / toplam);
  const guvenliAltSinir = Math.max(0, (merkez - belirsizlik) / payda);

  return Math.max(0, guvenliAltSinir - 0.25 * yanlis / toplam);
}
