// «!top»: şeritte bir top. İlk «!top» topu yazanın önüne düşürür; sonraki her «!top» yazanın hayvanını topa koşturup
// vurdurur. Top yalnız sahibi yazan hayvanın vuruşuyla hareketlenir; öteki hayvanlara çarpınca seker (fizik, eylem değil).
// Ucuz: tek nesne, birkaç toplama.

export interface Top {
  x: number;
  /** Topun merkezinin yerden yüksekliği. */
  y: number;
  vx: number;
  vy: number;
  /** Yuvarlanma açısı (çizim). */
  don: number;
  sonVurus: number;
  /** 0..1: uzun süre vurulmazsa söner. */
  gorunur: number;
}

export const TOP_YARICAP = 0.17;
/** Bu kadar vurulmayan top söner, sahneden kalkar. */
export const TOP_OMRU_SN = 45;
const YERCEKIMI = 14;

export function topKur(x: number, simdi: number): Top {
  return { x, y: 2.4, vx: 0, vy: 0, don: 0, sonVurus: simdi, gorunur: 1 };
}

/** Top hareket ediyor mu (kare hızı için). */
export const topHareketli = (t: Top) => Math.abs(t.vx) > 0.03 || t.y > TOP_YARICAP + 0.002 || Math.abs(t.vy) > 0.03;

/**
 * Bir adım. engeller: yerdeki hayvanların x'leri (top onlara çarpınca geri seker).
 * @returns top söndüyse false (sahneden kaldır).
 */
export function topAdimi(t: Top, dt: number, genislik: number, engeller: readonly number[], simdi: number): boolean {
  if (simdi - t.sonVurus > TOP_OMRU_SN) {
    t.gorunur -= dt / 1.2;
    if (t.gorunur <= 0) return false;
  }
  t.vy -= YERCEKIMI * dt;
  t.x += t.vx * dt;
  t.y += t.vy * dt;
  if (t.y <= TOP_YARICAP) {
    t.y = TOP_YARICAP;
    t.vy = Math.abs(t.vy) > 1.2 ? -t.vy * 0.55 : 0;
    t.vx *= Math.max(0, 1 - 1.4 * dt); // yerde sürtünme
    if (Math.abs(t.vx) < 0.03) t.vx = 0;
  }
  const kenar = 0.3;
  if (t.x < kenar) {
    t.x = kenar;
    t.vx = Math.abs(t.vx) * 0.7;
  } else if (t.x > genislik - kenar) {
    t.x = genislik - kenar;
    t.vx = -Math.abs(t.vx) * 0.7;
  }
  if (t.y < 0.75) {
    for (const x of engeller) {
      const fark = x - t.x;
      if (Math.abs(fark) < 0.32 && t.vx * fark > 0) {
        t.vx = -t.vx * 0.6;
        break;
      }
    }
  }
  t.don += (t.vx * dt) / TOP_YARICAP;
  return true;
}

/** Hayvan topa vurdu: topu yöne doğru havalandırır. */
export function topaVur(t: Top, yon: 1 | -1, guc: number, yukari: number, simdi: number): void {
  t.vx = yon * guc;
  t.vy = yukari;
  t.y = Math.max(t.y, TOP_YARICAP + 0.01);
  t.sonVurus = simdi;
  t.gorunur = 1;
}
