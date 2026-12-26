// Sohbet metni: komut ayrıştırma, @ad eşleme, balon kırpma. Türkçe harfler komutlarda eşdeğer sayılır
// (!zıpla = !zipla), çünkü klavyesi Türkçe olmayan izleyici de oynayabilmeli.

const ESLESME: Record<string, string> = { ı: "i", ş: "s", ğ: "g", ü: "u", ö: "o", ç: "c", â: "a", î: "i", û: "u" };

/** Küçük harf + Türkçe harfleri ASCII'ye indirger (İ → i doğru). */
export function sade(s: string): string {
  return s
    .toLocaleLowerCase("tr-TR")
    .replace(/[ışğüöçâîû]/g, (h) => ESLESME[h] ?? h)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "");
}

export type KomutAdi =
  | "zipla" | "dans" | "uyu" | "selam" | "saril" | "kapis" | "kabul" | "pas"
  | "takla" | "beslik" | "kalp" | "top" | "dalga" | "parti";

const KOMUTLAR: Record<string, KomutAdi> = {
  zipla: "zipla", hopla: "zipla",
  dans: "dans", oyna: "dans",
  uyu: "uyu",
  selam: "selam", merhaba: "selam",
  saril: "saril", kucakla: "saril",
  kapis: "kapis", kapisma: "kapis", duello: "kapis", dovus: "kapis",
  kabul: "kabul", tamam: "kabul", varim: "kabul",
  pas: "pas", red: "pas", hayir: "pas",
  takla: "takla", perende: "takla", salto: "takla", flip: "takla",
  beslik: "beslik", cak: "beslik", highfive: "beslik",
  kalp: "kalp", heart: "kalp",
  top: "top", sut: "top", ball: "top",
  dalga: "dalga", wave: "dalga",
  parti: "parti", party: "parti",
};

export interface Komut {
  ad: KomutAdi;
  /** Komuttan sonra «@» ile yazılan ad (ham, kırpılmış). */
  hedefAd: string | null;
}

/** «!kapış @Ayşe» → { ad: "kapis", hedefAd: "Ayşe" }. Komut değilse null. */
export function komutOku(metin: string): Komut | null {
  const m = /^\s*!(\S+)\s*(.*)$/su.exec(metin);
  if (!m) return null;
  const ad = KOMUTLAR[sade(m[1])];
  if (!ad) return null;
  const kalan = m[2].trim();
  const hedef = /^@?(.+)$/su.exec(kalan)?.[1]?.trim() ?? "";
  return { ad, hedefAd: hedef ? hedef : null };
}

/**
 * Yazılan adı bilinen adlarla eşler: en uzun önek kazanır («@Ayşe Nur selam» → «Ayşe Nur», «Ayşe» da varsa).
 * Bulunamazsa null.
 */
export function adEsle<T extends { ad: string }>(yazilan: string, adaylar: Iterable<T>): T | null {
  const y = sade(yazilan.replace(/^@/, "")).trim();
  if (!y) return null;
  let en: T | null = null;
  let enUzun = 0;
  for (const a of adaylar) {
    const s = sade(a.ad).trim();
    if (!s) continue;
    const sinir = y.length === s.length || /[\s,.!?:;]/.test(y.charAt(s.length));
    if (y.startsWith(s) && sinir && s.length > enUzun) {
      en = a;
      enUzun = s.length;
    }
  }
  return en;
}

/** Metnin içindeki ilk «@ad» anmasını bilinen adlarla eşler (komut olmayan mesajlar için). */
export function anmaBul<T extends { ad: string }>(metin: string, adaylar: readonly T[]): T | null {
  for (const m of metin.matchAll(/@(\S[^@]*)/gu)) {
    const a = adEsle(m[1], adaylar);
    if (a) return a;
  }
  return null;
}

export const BALON_EN_COK = 90;

/** Balona sığacak metin: boşluklar teke iner, uzunsa sözcük sınırında kesilir. */
export function balonMetni(metin: string, enCok = BALON_EN_COK): string {
  const tek = metin.replace(/\s+/g, " ").trim();
  const harfler = Array.from(tek); // emoji tek harf sayılsın
  if (harfler.length <= enCok) return tek;
  let kes = harfler.slice(0, enCok - 1).join("");
  const bosluk = kes.lastIndexOf(" ");
  if (bosluk > enCok * 0.6) kes = kes.slice(0, bosluk);
  return `${kes}…`;
}

/** Balonun ekranda kalma süresi (sn): okunacak kadar, sahneyi boğmayacak kadar. */
export function balonSuresi(metin: string): number {
  const n = Array.from(metin).length;
  return Math.min(8, Math.max(3, 2.2 + n * 0.06));
}
