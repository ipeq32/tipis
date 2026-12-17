import type { KaynakOlayi } from "../cekirdek/tipler";

export type Yayinci = (o: KaynakOlayi) => void;

/** Olay kaynağı: Lumni, demo ya da gömülü köprü. Kaynak YALNIZ okur; Lumni'ye hiçbir şey yazmaz. */
export interface Kaynak {
  baslat(yay: Yayinci): void | Promise<void>;
  durdur(): void;
}

export type BaglantiDurumu =
  | { tip: "baglaniyor" }
  | { tip: "bagli"; kanalAdi: string }
  | { tip: "hata"; neden: string };
