// «!hayvan kedi»: kişinin tür seçimi. Hem kaynak (seçimi hafızaya yazar) hem sahne (balonda cevap verir) kullanır.

import { sade } from "./metin";
import { TURLER, type Tur } from "./tipler";
import { TUR_TANIMLARI } from "../sahne/turler";

const TUR_ADLARI: [string, Tur][] = TURLER.flatMap((t) => {
  const ad = sade(TUR_TANIMLARI[t].ad);
  return [[t, t], [ad, t], [ad.replace(/\s+/g, ""), t]] as [string, Tur][];
});

/** «!hayvan kedi», «!hayvan Ren geyiği» → tür; tanınmazsa ya da tür yazılmadıysa null. Komut değilse undefined. */
export function hayvanKomutu(metin: string): Tur | null | undefined {
  const m = /^\s*!hayvan\b\s*(.*)$/iu.exec(metin);
  if (!m) return undefined;
  const ad = sade(m[1]).replace(/[^a-z\s]/g, "").trim();
  if (!ad) return null;
  return TUR_ADLARI.find(([a]) => a === ad || a === ad.replace(/\s+/g, ""))?.[1] ?? null;
}

/** Türün Türkçe adı («Ren geyiği»). */
export const turAdi = (t: Tur): string => TUR_TANIMLARI[t].ad;
