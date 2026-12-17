// Tohumlu rastgele sayı (mulberry32): testlerde aynı tohum aynı sahneyi verir.
export type Rastgele = () => number;

export function tohumlu(tohum: number): Rastgele {
  let a = tohum >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const aralik = (r: Rastgele, a: number, b: number) => a + (b - a) * r();
export const sec = <T>(r: Rastgele, dizi: readonly T[]): T => dizi[Math.floor(r() * dizi.length) % dizi.length];

/** Metinden kararlı sayı (FNV-1a): aynı kişi her açılışta aynı küçük farkları alır (boy, ses perdesi). */
export function ozet(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
