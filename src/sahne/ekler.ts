// Türe özgü ekler: yele, boynuz, hortum, yün, maske, bıyık… Hepsi baş ya da gövde kemiğine bağlı parçalar; yüz
// boyaları (maymun yüzü, tembel hayvanın göz çizgisi) başın köşe rengine işlenir.

import { Euler, Vector3 } from "three";
import { Insaatci, normaleDon, renk, yuzeyNoktasi, type Boya } from "./sekil";
import { K, type Olcu } from "./yaratik";

const DIS = "#FFF8E7";

/** Başın boyası: tür deseni (ya da ayrı baş rengi) + yüz maskesi + tembel hayvan göz çizgileri. */
export function basBoyasi(o: Olcu): Boya {
  const ek = o.t.ekler ?? [];
  const yuz = ek.includes("yuzMaske");
  const tembel = ek.includes("tembelMaske");
  const taban: Boya = o.t.basKurk ? renk(o.t.basKurk) : o.desen;
  if (!yuz && !tembel) return taban;
  const { basM: M, basR: R } = o;
  const koyu = renk("#5A4636");
  const gx = R.x * 0.34;
  const gy = R.y * 0.08;
  return (y, m) => {
    const lx = m.x - M.x;
    const ly = m.y - M.y;
    const on = m.z - M.z > R.z * 0.3;
    if (tembel && on) {
      // Gözden dışarı-aşağı inen koyu çizgi
      const yan = Math.sign(lx) || 1;
      const ax = yan * gx * 0.9, ay = gy + 0.02, bx = yan * R.x * 0.72, by = -R.y * 0.2;
      const t = Math.max(0, Math.min(1, ((lx - ax) * (bx - ax) + (ly - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
      const d = Math.hypot(lx - (ax + t * (bx - ax)), ly - (ay + t * (by - ay)));
      if (d < 0.034) return koyu;
    }
    if (yuz && on) {
      const kalp = (lx / (R.x * 0.72)) ** 2 + ((ly + 0.035) / (R.y * 0.68)) ** 2 < 1;
      const ust = Math.abs(lx) > 0.02 || ly < R.y * 0.35; // ortada alından inen küçük çentik: kalp yüz
      if (kalp && ust) return o.ag;
    }
    return typeof taban === "function" ? taban(y, m) : taban;
  };
}

export function ekleriKur(b: Insaatci, o: Olcu, konumlar: Vector3[]): void {
  const { t, basM: M, basR: R } = o;
  const ek = new Set(t.ekler ?? []);
  const gx = R.x * 0.34;
  const gy = R.y * 0.08;
  const yeleRenk = (i: number) => renk(Array.isArray(t.yele) ? t.yele[i % t.yele.length] : t.yele ?? t.kurk);
  const boynuz = renk(t.boynuz ?? "#F1E4C3");
  const v = (p: Vector3, x: number, y: number, z: number) => p.clone().add(new Vector3(x, y, z));

  for (const yan of [1, -1]) {
    if (ek.has("gozHalka")) {
      // Baykuş: açık gözün arkasında renkli halka (göz kırpınca o da kapanır).
      const { p, n } = yuzeyNoktasi(M, R, yan * gx, gy, -0.009);
      b.elipsoit(K.gozAcik, p, new Vector3(0.07, 0.076, 0.012), renk(t.gozHalka ?? "#FFC23A"), "orta", normaleDon(n));
    }
    if (ek.has("gozYama")) {
      const { p, n } = yuzeyNoktasi(M, R, yan * gx * 1.08, gy - 0.012, 0);
      const d = normaleDon(n, yan * 0.55);
      b.elipsoit(K.bas, p, new Vector3(0.068, 0.088, 0.014), renk("#2A292E"), "orta", d);
    }
    if (ek.has("maske")) {
      const { p, n } = yuzeyNoktasi(M, R, yan * gx * 1.2, gy, 0);
      b.elipsoit(K.bas, p, new Vector3(0.1, 0.06, 0.014), renk("#3F3E47"), "orta", normaleDon(n, yan * 0.12));
    }
    if (ek.has("kas")) {
      const { p, n } = yuzeyNoktasi(M, R, yan * gx, gy + 0.075, 0.012);
      b.elipsoit(K.bas, p, new Vector3(0.05, 0.022, 0.022), o.karin, "ince", normaleDon(n, yan * -0.25));
    }
    if (ek.has("biyik")) {
      const bas = v(o.agizOn, yan * 0.055, -0.03, -0.03);
      for (const dy of [0.025, -0.005, -0.035]) b.kapsul(K.bas, bas, v(bas, yan * 0.13, dy, -0.02), 0.0045, renk("#3A2E2A"));
    }
    if (ek.has("boynuz")) {
      const s = t.boynuzBoy ?? 1;
      const taban = v(M, yan * R.x * 0.5, R.y * 0.72, -0.02);
      const orta = v(taban, yan * 0.09 * s, 0.015 * s, 0);
      b.boru(K.bas, taban, orta, 0.036 * Math.min(1.3, s), 0.03 * Math.min(1.3, s), boynuz);
      b.koni(K.bas, orta, v(orta, yan * 0.05 * s, 0.08 * s, 0.01), 0.03 * Math.min(1.3, s), boynuz);
    }
    if (ek.has("geyikBoynuz")) {
      const s = t.boynuzBoy ?? 1;
      const taban = v(M, yan * R.x * 0.42, R.y * 0.86, -0.03);
      const orta = v(taban, yan * 0.06 * s, 0.12 * s, -0.01);
      const tepe = v(orta, yan * 0.07 * s, 0.11 * s, -0.02);
      b.boru(K.bas, taban, orta, 0.02, 0.017, boynuz);
      b.boru(K.bas, orta, tepe, 0.017, 0.013, boynuz);
      b.boru(K.bas, orta, v(orta, -yan * 0.015 * s, 0.09 * s, 0.03), 0.014, 0.011, boynuz);
      b.boru(K.bas, tepe, v(tepe, yan * 0.06 * s, 0.03 * s, 0), 0.012, 0.01, boynuz);
      b.boru(K.bas, tepe, v(tepe, -yan * 0.01 * s, 0.07 * s, 0), 0.012, 0.01, boynuz);
    }
    if (ek.has("fildisi")) {
      const taban = v(o.agizOn, yan * 0.075, -0.05, -0.05);
      b.koni(K.bas, taban, v(taban, yan * 0.03, -0.06, 0.1), 0.02, renk(DIS));
    }
    if (ek.has("altDis")) {
      const taban = v(o.agizAlt, yan * 0.06, -0.012, 0.006);
      b.koni(K.bas, taban, v(taban, 0, 0.04, 0.004), 0.014, renk(DIS));
    }
    if (ek.has("tavsanDis")) {
      b.elipsoit(K.bas, v(o.agizAlt, yan * 0.012, -0.012, 0.006), new Vector3(0.011, 0.02, 0.006), renk(DIS), "ince");
    }
    if (ek.has("pence")) {
      const el = v(konumlar[yan === 1 ? K.kolL : K.kolR], yan * 0.06, -0.15, 0.05);
      for (const dx of [-0.02, 0, 0.02]) b.koni(yan === 1 ? K.kolL : K.kolR, v(el, dx, -0.03, 0.02), v(el, dx * 1.4, -0.085, 0.04), 0.01, renk("#F1E4C9"));
    }
    if (ek.has("kulakPuskul")) {
      const taban = new Vector3(M.x + yan * R.x * 0.55, M.y + R.y * 0.78, M.z - 0.02);
      const yon = new Vector3(yan * 0.42, 1, 0).normalize();
      const uc = taban.clone().addScaledVector(yon, 0.2 * (t.kulakBoy ?? 1));
      b.koni(yan === 1 ? K.kulakL : K.kulakR, v(uc, 0, -0.025, 0), v(uc, yan * 0.02, 0.05, 0), 0.02, o.desen);
    }
  }

  if (ek.has("yele")) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const p = v(M, Math.cos(a) * R.x * 1.0, Math.sin(a) * R.y * 0.98, -0.07);
      b.elipsoit(K.bas, p, new Vector3(0.088, 0.088, 0.07), yeleRenk(i), "orta");
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      b.elipsoit(K.bas, v(M, Math.cos(a) * R.x * 0.6, Math.sin(a) * R.y * 0.6, -0.16), new Vector3(0.1, 0.1, 0.08), yeleRenk(i + 1), "orta");
    }
  }
  if (ek.has("atYele")) {
    for (let i = 0; i < 6; i++) {
      const phi = -0.25 + (i / 5) * 1.75; // alından enseye
      const d = new Vector3(0, Math.cos(phi), -Math.sin(phi));
      const p = new Vector3(M.x, M.y + d.y * R.y * 0.98, M.z + d.z * R.z * 0.98);
      b.elipsoit(K.bas, p, new Vector3(0.036, 0.075, 0.06), yeleRenk(i), "ince", new Euler(-phi, 0, 0));
    }
    for (let i = 0; i < 2; i++) {
      b.elipsoit(K.govde, new Vector3(0, 0.52 - i * 0.09, -0.12 - i * 0.04), new Vector3(0.034, 0.07, 0.05), yeleRenk(6 + i), "ince", new Euler(-1.1, 0, 0));
    }
  }
  if (ek.has("tepeTuy")) {
    // Başın tepesinde öne kıvrık üç tüy.
    for (const [dx, a, boy] of [[-0.03, 0.35, 0.8], [0, 0.6, 1], [0.03, 0.85, 0.75]] as const) {
      b.elipsoit(K.bas, v(M, dx, R.y * 0.95, R.z * 0.05 + a * 0.04), new Vector3(0.026, 0.07 * boy, 0.03), o.kurk, "ince", new Euler(a, 0, -dx * 6));
    }
  }
  if (ek.has("percem")) {
    b.elipsoit(K.bas, v(M, 0.015, R.y * 0.8, R.z * 0.42), new Vector3(0.05, 0.075, 0.04), yeleRenk(0), "ince", new Euler(0.8, 0, -0.3));
  }
  if (ek.has("tekBoynuz")) {
    const taban = v(M, 0, R.y * 0.72, R.z * 0.5);
    const acik = renk("#FFF1C2");
    const altin = boynuz;
    const boya: Boya = (y) => (Math.sin(y.y * 26 + Math.atan2(y.z, y.x) * 2) > 0.2 ? acik : altin);
    b.koni(K.bas, taban, v(taban, 0, 0.27, 0.09), 0.046, boya, 1, "orta");
  }
  if (ek.has("hortum")) {
    const p0 = o.agizOn.clone();
    const n = [p0, v(p0, 0, -0.06, 0.07), v(p0, 0, -0.16, 0.1), v(p0, 0, -0.24, 0.13), v(p0, 0, -0.25, 0.18)];
    const r = [0.065, 0.055, 0.046, 0.04, 0.036];
    for (let i = 0; i < n.length - 1; i++) b.boru(K.hortum, n[i], n[i + 1], r[i], r[i + 1], o.desen, "orta");
    b.elipsoit(K.hortum, v(n[4], 0, 0, 0.03), new Vector3(0.026, 0.026, 0.012), renk("#5F6875"), "ince");
  }
  if (ek.has("burunBoynuz")) {
    const taban = v(o.agizOn, 0, -0.005, -0.01);
    b.koni(K.bas, taban, v(taban, 0, 0.19, 0.1), 0.062, boynuz, 1, "orta");
    b.koni(K.bas, v(taban, 0, 0.07, -0.1), v(taban, 0, 0.16, -0.07), 0.036, boynuz);
  }
  if (ek.has("kirmiziBurun")) {
    b.elipsoit(K.bas, v(o.agizOn, 0, 0, 0.012), new Vector3(0.048, 0.044, 0.042), renk("#E8303F"), "orta");
    b.elipsoit(K.bas, v(o.agizOn, 0.016, 0.018, 0.048), new Vector3(0.012, 0.01, 0.008), o.beyaz, "ince");
  }
  if (ek.has("buyukBurun")) {
    b.elipsoit(K.bas, v(o.agizOn, 0, -0.01, 0.01), new Vector3(0.062, 0.078, 0.05), renk("#2B2026"), "orta");
    b.elipsoit(K.bas, v(o.agizOn, 0.02, 0.025, 0.055), new Vector3(0.012, 0.016, 0.008), o.beyaz, "ince");
  }
  if (ek.has("halka")) {
    b.yay(K.bas, v(o.agizOn, 0, -0.05, 0.05), 0.032, 0.008, Math.PI * 2, new Euler(0, 0, 0), renk("#FFC94A"));
  }
  if (ek.has("sakal")) {
    b.elipsoit(K.bas, v(o.agizAlt, 0, -0.045, -0.01), new Vector3(0.1, 0.075, 0.07), o.karin, "orta");
  }
  if (ek.has("yun")) {
    const yun = o.karin;
    const { govdeM: G, govdeR: GR } = o;
    const n = 30;
    for (let i = 0; i < n; i++) {
      // Fibonacci küresi: tümsekler gövdeye eşit dağılır; alt kısım ve karın önü boş kalır (kollar, bacaklar görünsün).
      const yk = 1 - (i / (n - 1)) * 1.6;
      const r = Math.sqrt(Math.max(0, 1 - yk * yk));
      const a = i * 2.39996;
      const d = new Vector3(Math.cos(a) * r, yk, Math.sin(a) * r);
      if (d.y < -0.55) continue;
      const p = new Vector3(G.x + d.x * GR.x * 0.98, G.y + 0.02 + d.y * GR.y * 0.98, G.z + d.z * GR.z * 0.98);
      b.elipsoit(K.govde, p, new Vector3(0.085, 0.085, 0.085), yun, "ince");
    }
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const d = new Vector3(Math.cos(a) * 0.55, 0.8, Math.sin(a) * 0.55 - 0.15).normalize();
      b.elipsoit(K.bas, new Vector3(M.x + d.x * R.x, M.y + d.y * R.y, M.z + d.z * R.z), new Vector3(0.08, 0.075, 0.08), yun, "ince");
    }
  }
}
