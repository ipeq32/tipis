// 29 tür (Lumni'nin 28'i + fok), tek iskeletin parametre farkları. Renkler sRGB hex. Lumni'deki türlerin ADI ve SİMGESİ ortaktır; çizim
// tamamen bu dosyadan üretilir (Lumni'nin kendi modelleri burada yok, kullanılmaz).

import type { Tur } from "../cekirdek/tipler";

export type KulakTipi = "sivri" | "yuvarlak" | "uzun" | "sarkik" | "yan" | "yaprak" | "kucuk" | "kabarik" | "yok";
export type AgizTipi = "kisa" | "uzun" | "sivri" | "domuz" | "genis" | "kucuk";
export type KuyrukTipi = "ince" | "kabarik" | "pamuk" | "kivrik" | "puskul" | "sac" | "kisa" | "yuzgec" | "yok";
export type Ek =
  | "yele" | "atYele" | "percem" | "boynuz" | "tekBoynuz" | "geyikBoynuz" | "hortum" | "fildisi" | "altDis"
  | "burunBoynuz" | "kirmiziBurun" | "sakal" | "kas" | "yun" | "pence" | "halka" | "tavsanDis" | "biyik"
  | "gozYama" | "maske" | "yuzMaske" | "tembelMaske" | "buyukBurun" | "kulakPuskul"
  /** Eller ve ayaklar yüzgeç (fok). */
  | "yuzgec";

export interface Desen {
  tip: "cizgi" | "benek" | "halkaKuyruk";
  renk: string;
  siklik?: number;
}

export interface TurTanimi {
  ad: string;
  kurk: string;
  karin: string;
  ag?: string;
  ic?: string;
  burun?: string;
  ayak?: string;
  kol?: string;
  bas?: [number, number, number];
  govde?: [number, number];
  kulak: KulakTipi;
  kulakBoy?: number;
  kulakRenk?: string;
  agiz: AgizTipi;
  agizBoy?: number;
  kuyruk: KuyrukTipi;
  kuyrukBoy?: number;
  kuyrukRenk?: string;
  kuyrukUc?: string;
  desen?: Desen[];
  ekler?: Ek[];
  yele?: string | string[];
  boynuz?: string;
  boynuzBoy?: number;
  toynak?: boolean;
}

const KOYU = "#2B2026";
const GOKKUSAGI = ["#FF8FB1", "#FFB86B", "#FFE48A", "#9EE6A8", "#8FD3FF", "#C7A6FF"];

export const TUR_TANIMLARI: Record<Tur, TurTanimi> = {
  ayi: { ad: "Ayı", kurk: "#8B5A3C", karin: "#D9B48F", ag: "#EBCBA6", ic: "#C98E6B", kulak: "yuvarlak", agiz: "kisa", kuyruk: "kisa" },
  kedi: {
    ad: "Kedi", kurk: "#F2A65A", karin: "#FFF1DE", ag: "#FFF6EA", ic: "#F6B7C1", burun: "#E27D8E",
    kulak: "sivri", agiz: "kucuk", kuyruk: "ince", kuyrukBoy: 1.1,
    desen: [{ tip: "cizgi", renk: "#D9803A", siklik: 24 }],
  },
  domuz: { ad: "Domuz", kurk: "#F6B3C2", karin: "#FBD3DC", ag: "#F59BB0", ic: "#E98AA0", burun: "#D9738C", kulak: "sivri", kulakBoy: 0.75, agiz: "domuz", kuyruk: "kivrik" },
  tavsan: {
    ad: "Tavşan", kurk: "#EEE7E4", karin: "#FFFFFF", ag: "#FFFFFF", ic: "#F7B6C8", burun: "#F08BA5",
    kulak: "uzun", agiz: "kucuk", kuyruk: "pamuk", ekler: ["tavsanDis"],
  },
  sincap: {
    ad: "Sincap", kurk: "#C8733B", karin: "#F4D7B4", ag: "#F7E3C9", ic: "#E8A27A", burun: "#3A2A24",
    kulak: "sivri", kulakBoy: 0.8, agiz: "kucuk", kuyruk: "kabarik", kuyrukBoy: 1.25, ekler: ["kulakPuskul"],
  },
  kopek: {
    ad: "Köpek", kurk: "#D9A066", karin: "#FFF4E2", ag: "#FFF4E2", kulakRenk: "#8B5A3C",
    kulak: "sarkik", agiz: "kisa", kuyruk: "ince", kuyrukBoy: 0.7,
  },
  kaplan: {
    ad: "Kaplan", kurk: "#F28C28", karin: "#FFF6EA", ag: "#FFFFFF", ic: "#FFE1C4", burun: "#E27D8E",
    kulak: "yuvarlak", kulakBoy: 0.8, agiz: "kisa", kuyruk: "ince", kuyrukBoy: 1.15,
    desen: [{ tip: "cizgi", renk: KOYU, siklik: 30 }],
  },
  panda: {
    ad: "Panda", kurk: "#F7F4EE", karin: "#FFFFFF", ag: "#FFFFFF", kol: "#2A292E", kulakRenk: "#2A292E", ayak: "#2A292E",
    kulak: "yuvarlak", agiz: "kucuk", kuyruk: "kisa", ekler: ["gozYama"],
  },
  aslan: {
    ad: "Aslan", kurk: "#E7B15C", karin: "#FBE3B8", ag: "#FFF1D6", ic: "#C98E4B", burun: "#8E4B3A",
    kulak: "yuvarlak", kulakBoy: 0.8, agiz: "kisa", kuyruk: "puskul", kuyrukUc: "#A0522D", yele: "#B5652B", ekler: ["yele"],
  },
  tilki: {
    ad: "Tilki", kurk: "#EF7B2D", karin: "#FFFFFF", ag: "#FFFFFF", ic: "#3A2A24", ayak: "#3A2A24", kol: "#EF7B2D",
    kulak: "sivri", kulakBoy: 1.25, agiz: "sivri", kuyruk: "kabarik", kuyrukUc: "#FFFFFF",
  },
  inek: {
    ad: "İnek", kurk: "#FFFFFF", karin: "#FFFFFF", ag: "#F7B9C4", ic: "#F7B9C4", burun: "#C97A8A", boynuz: "#F1E4C3",
    kulak: "yaprak", agiz: "genis", kuyruk: "puskul", kuyrukUc: KOYU, toynak: true,
    desen: [{ tip: "benek", renk: KOYU, siklik: 9 }], boynuzBoy: 0.7, ekler: ["boynuz"],
  },
  rakun: {
    ad: "Rakun", kurk: "#9A9AA6", karin: "#E5E3E8", ag: "#F2F2F5", ic: "#3F3E47", ayak: "#3F3E47",
    kulak: "sivri", kulakBoy: 0.85, agiz: "sivri", agizBoy: 0.8, kuyruk: "kabarik", kuyrukBoy: 0.9,
    desen: [{ tip: "halkaKuyruk", renk: "#3F3E47" }], ekler: ["maske"],
  },
  maymun: {
    ad: "Maymun", kurk: "#8A5A3B", karin: "#F2D2B0", ag: "#F2D2B0", ic: "#F2D2B0",
    kulak: "yan", agiz: "kisa", kuyruk: "ince", kuyrukBoy: 1.3, ekler: ["yuzMaske"],
  },
  geyik: {
    ad: "Geyik", kurk: "#B67A45", karin: "#F6E2C8", ag: "#F6E2C8", ic: "#F2C9A8", boynuz: "#C8A77E",
    kulak: "yaprak", agiz: "uzun", agizBoy: 0.8, kuyruk: "pamuk", toynak: true,
    desen: [{ tip: "benek", renk: "#F7EBD8", siklik: 6 }], ekler: ["geyikBoynuz"],
  },
  fil: {
    ad: "Fil", kurk: "#A9B3C1", karin: "#C9D1DC", ag: "#A9B3C1", ic: "#F2B8C6", ayak: "#8E98A6",
    bas: [1.08, 1, 1], kulak: "yan", kulakBoy: 1.9, agiz: "kucuk", kuyruk: "puskul", kuyrukBoy: 0.7, kuyrukUc: "#5F6875",
    ekler: ["hortum", "fildisi"],
  },
  suaygiri: {
    ad: "Su aygırı", kurk: "#A58FB8", karin: "#E7C9D6", ag: "#C6A6C6", ic: "#E7A9C0", burun: "#6E5A7E",
    bas: [1.05, 0.95, 1], govde: [1.15, 1], kulak: "kucuk", agiz: "genis", agizBoy: 1.35, kuyruk: "kisa", ekler: ["altDis"],
  },
  boga: {
    ad: "Boğa", kurk: "#6B4330", karin: "#A8775A", ag: "#D9B39A", ic: "#C9967A", burun: "#5A3628", boynuz: "#F2E6C9",
    govde: [1.1, 1], kulak: "yaprak", agiz: "genis", kuyruk: "puskul", kuyrukUc: "#2E1E16", toynak: true, boynuzBoy: 1.5, ekler: ["boynuz", "halka"],
  },
  koala: {
    ad: "Koala", kurk: "#A3A7AE", karin: "#F1F1F3", ag: "#C3C6CC", ic: "#FFFFFF",
    kulak: "kabarik", agiz: "kucuk", kuyruk: "yok", ekler: ["buyukBurun"],
  },
  at: {
    ad: "At", kurk: "#A0613A", karin: "#C58B61", ag: "#C98F68", ic: "#7A4528", yele: "#3A241A", kuyrukRenk: "#3A241A", ayak: "#3A2A24",
    kulak: "sivri", kulakBoy: 0.9, agiz: "uzun", kuyruk: "sac", toynak: true, ekler: ["atYele", "percem"],
  },
  gergedan: {
    ad: "Gergedan", kurk: "#9EA3A8", karin: "#C2C6CA", ag: "#AEB3B8", ic: "#C9B7BE", boynuz: "#D9CBB2",
    govde: [1.12, 1], kulak: "sivri", kulakBoy: 0.6, agiz: "genis", kuyruk: "kisa", toynak: true, ekler: ["burunBoynuz"],
  },
  zebra: {
    ad: "Zebra", kurk: "#FFFFFF", karin: "#FFFFFF", ag: "#3A3036", ic: "#3A3036", yele: KOYU, kuyrukUc: KOYU, ayak: KOYU,
    kulak: "sivri", kulakBoy: 0.95, agiz: "uzun", kuyruk: "puskul", toynak: true,
    desen: [{ tip: "cizgi", renk: KOYU, siklik: 34 }], ekler: ["atYele"],
  },
  tekboynuz: {
    ad: "Tek boynuz", kurk: "#FFFFFF", karin: "#FFF7FB", ag: "#FFE9F2", ic: "#FFC2DA", ayak: "#E8C7F0", boynuz: "#FFD36B",
    yele: GOKKUSAGI, kuyrukRenk: "#C7A6FF", kulak: "sivri", agiz: "uzun", agizBoy: 0.9, kuyruk: "sac", toynak: true,
    ekler: ["tekBoynuz", "atYele", "percem"],
  },
  koyun: {
    ad: "Koyun", kurk: "#4E3D38", karin: "#F7F2EA", ag: "#5A4842", ic: "#8A6A60", ayak: "#3A2C28", kol: "#4E3D38",
    kulak: "sarkik", kulakBoy: 0.75, agiz: "kucuk", kuyruk: "pamuk", kuyrukRenk: "#F7F2EA", toynak: true, ekler: ["yun"],
  },
  buldok: {
    ad: "Buldok", kurk: "#E6C29C", karin: "#FFFFFF", ag: "#FFFFFF", ic: "#B9876A", kulakRenk: "#9C6B4E",
    bas: [1.12, 0.94, 1], govde: [1.15, 0.95], kulak: "kucuk", agiz: "genis", agizBoy: 1.1, kuyruk: "kisa", ekler: ["altDis"],
  },
  ren: {
    ad: "Ren geyiği", kurk: "#8E6343", karin: "#EFE3D3", ag: "#EFE3D3", ic: "#C9A27E", boynuz: "#D8BE94",
    kulak: "yaprak", agiz: "uzun", agizBoy: 0.8, kuyruk: "pamuk", toynak: true, boynuzBoy: 1.3, ekler: ["geyikBoynuz", "kirmiziBurun"],
  },
  terrier: {
    ad: "Terrier", kurk: "#EDE7DC", karin: "#FFFFFF", ag: "#FFFFFF", ic: "#E9B9B0",
    kulak: "sivri", kulakBoy: 0.75, agiz: "kisa", kuyruk: "ince", kuyrukBoy: 0.6, ekler: ["sakal", "kas"],
  },
  esek: {
    ad: "Eşek", kurk: "#9C9590", karin: "#E9E4DF", ag: "#F0ECE8", ic: "#E2C9C4", yele: "#5A524D", kuyrukUc: "#5A524D",
    kulak: "uzun", kulakBoy: 0.95, agiz: "uzun", kuyruk: "puskul", toynak: true, ekler: ["atYele"],
  },
  fok: {
    ad: "Fok balığı", kurk: "#9DADBF", karin: "#EEF2F6", ag: "#E2E8EE", ic: "#5D6B7A", burun: "#2E2A2E", ayak: "#7F8FA2", kol: "#9DADBF",
    govde: [1.1, 1.06], kulak: "yok", agiz: "kisa", agizBoy: 0.9, kuyruk: "yuzgec",
    desen: [{ tip: "benek", renk: "#7C8DA1", siklik: 8 }], ekler: ["biyik", "yuzgec"],
  },
  tembel: {
    ad: "Tembel hayvan", kurk: "#B49A7B", karin: "#E6D6BF", ag: "#EDE0CC",
    kulak: "yok", agiz: "kucuk", kuyruk: "yok", ekler: ["yuzMaske", "tembelMaske", "pence"],
  },
};
