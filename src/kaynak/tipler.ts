import type { KaynakOlayi } from "../cekirdek/tipler";

export type Yayinci = (o: KaynakOlayi) => void;

/** Olay kaynağı: Lumni, demo ya da gömülü köprü. Kaynak YALNIZ okur; Lumni'ye hiçbir şey yazmaz. */
export interface Kaynak {
  baslat(yay: Yayinci): void | Promise<void>;
  durdur(): void;
}

export type BaglantiDurumu =
  | { tip: "baglaniyor"; /** Bekleme sebebi (ör. «şu an canlı yayın yok»). */ not?: string }
  | { tip: "bagli"; kanalAdi: string; /** Sohbet okunuyor ama bir şey eksik (ör. Lumni oturumu kapandı). */ uyari?: string }
  | { tip: "hata"; neden: string };
