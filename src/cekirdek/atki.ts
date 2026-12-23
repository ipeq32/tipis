// Forma renkli atkı (kullanıcı 2026-12-24): iki renkli çizgili ya da tek renk. Yalnız renk adları: takım adı, arma, logo
// yok. Ücretsiz, hiçbir üstünlük vermez; aynı renkleri takanlar şeritte bir arada görünür (aidiyet).
//   İzleyici: «!atkı sarı kırmızı», «!atkı yok». Yayıncı: ayarlardan kanalın atkısı (izleyici seçmediyse o takılır).
// Kimlik «sari-kirmizi» biçimindedir; dışarıdan gelen her değer atkiMi ile denetlenir (sahneye serbest yazı gitmez).

import { sade } from "./metin";

/** Atkı renkleri: kimlik → ad ve sRGB renk. */
export const ATKI_RENKLERI = {
  sari: { ad: "sarı", hex: "#FFC928" },
  kirmizi: { ad: "kırmızı", hex: "#D8232A" },
  siyah: { ad: "siyah", hex: "#211C20" },
  beyaz: { ad: "beyaz", hex: "#F5F3EE" },
  lacivert: { ad: "lacivert", hex: "#1C2A5A" },
  mavi: { ad: "mavi", hex: "#2E86DE" },
  bordo: { ad: "bordo", hex: "#7B1E34" },
  yesil: { ad: "yeşil", hex: "#1E9E4A" },
  turuncu: { ad: "turuncu", hex: "#F27A1A" },
  mor: { ad: "mor", hex: "#6A3FA0" },
  pembe: { ad: "pembe", hex: "#F27BAA" },
  gri: { ad: "gri", hex: "#8F949B" },
} as const;

export type AtkiRengi = keyof typeof ATKI_RENKLERI;
/** «sari» ya da «sari-kirmizi». */
export type Atki = string;
/** Kişinin seçimi: atkı ya da açıkça «yok» (kanalın atkısını da takmaz). */
export type AtkiSecimi = Atki | "yok";

const renkMi = (v: string): v is AtkiRengi => Object.prototype.hasOwnProperty.call(ATKI_RENKLERI, v);

/** Geçerli atkı kimliği mi: bir ya da iki bilinen, farklı renk. */
export function atkiMi(v: unknown): v is Atki {
  if (typeof v !== "string" || v.length > 24) return false;
  const p = v.split("-");
  if (p.length === 1) return renkMi(p[0]);
  return p.length === 2 && p[0] !== p[1] && renkMi(p[0]) && renkMi(p[1]);
}

export const atkiSecimiMi = (v: unknown): v is AtkiSecimi => v === "yok" || atkiMi(v);

/** Atkının iki şerit rengi (tek renkte ikisi aynı). */
export function atkiRenkleri(a: Atki): [string, string] {
  const [x, y] = a.split("-") as AtkiRengi[];
  return [ATKI_RENKLERI[x].hex, ATKI_RENKLERI[y ?? x].hex];
}

/** «Sarı-kırmızı». */
export function atkiAdi(a: Atki): string {
  const ad = a.split("-").map((r) => ATKI_RENKLERI[r as AtkiRengi].ad).join("-");
  return ad.charAt(0).toLocaleUpperCase("tr-TR") + ad.slice(1);
}

export const ATKI_RENK_LISTESI = Object.values(ATKI_RENKLERI).map((r) => r.ad).join(", ");

export type AtkiKomutu = { tip: "atki"; atki: Atki } | { tip: "yok" } | { tip: "liste" };

const YOK = new Set(["yok", "cikar", "kaldir", "sil", "hicbiri"]);

/**
 * «!atkı sarı kırmızı» → atkı; «!atkı yok» → çıkar; renk tanınmazsa ya da yazılmadıysa → liste (balon renkleri söyler).
 * Komut değilse undefined.
 */
export function atkiKomutu(metin: string): AtkiKomutu | undefined {
  const m = /^\s*!(?:atki|scarf)(?:\s+(.*))?$/su.exec(sade(metin));
  if (!m) return undefined;
  const kelimeler = (m[1] ?? "").split(/[\s,/+-]+/).filter((k) => k && k !== "ve" && k !== "and");
  if (kelimeler.length === 1 && YOK.has(kelimeler[0])) return { tip: "yok" };
  if (!kelimeler.length || !kelimeler.every(renkMi)) return { tip: "liste" };
  const renkler = [...new Set(kelimeler)].slice(0, 2);
  return { tip: "atki", atki: renkler.join("-") };
}
