// Geometri yardımcıları: oyuncak hayvanın parçaları (elipsoit, kapsül, koni, yay) tek ağda birleşsin diye
// her parça kendi kemiğine %100 bağlanır (katı deri). Böylece bir hayvan = bir çizim çağrısı (+ dış çizgi).

import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CapsuleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  Matrix4,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Parçanın her köşesinin rengi: sabit ya da konuma göre (desen). `yerel` birim şekil uzayı, `model` hayvan uzayı. */
export type Boya = Color | ((yerel: Vector3, model: Vector3) => Color);

export type Ayrinti = "iri" | "orta" | "ince";
const KATMAN: Record<Ayrinti, [number, number]> = { iri: [28, 20], orta: [14, 10], ince: [9, 7] };

export class Insaatci {
  private parcalar: BufferGeometry[] = [];

  /** Bir geometriyi `matris` ile model uzayına yerleştirip `kemik`e bağlar. */
  ekle(geo: BufferGeometry, kemik: number, matris: Matrix4, boya: Boya): void {
    geo.deleteAttribute("uv");
    if (!geo.index) throw new Error("dizinli geometri bekleniyor");
    const yerel = (geo.getAttribute("position") as BufferAttribute).clone();
    geo.applyMatrix4(matris);
    const pos = geo.getAttribute("position") as BufferAttribute;
    const n = pos.count;
    const renk = new Float32Array(n * 3);
    const yv = new Vector3();
    const mv = new Vector3();
    for (let i = 0; i < n; i++) {
      const c = typeof boya === "function" ? boya(yv.fromBufferAttribute(yerel, i), mv.fromBufferAttribute(pos, i)) : boya;
      renk[i * 3] = c.r;
      renk[i * 3 + 1] = c.g;
      renk[i * 3 + 2] = c.b;
    }
    geo.setAttribute("color", new BufferAttribute(renk, 3));
    const ki = new Uint16Array(n * 4);
    const ka = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      ki[i * 4] = kemik;
      ka[i * 4] = 1;
    }
    geo.setAttribute("skinIndex", new BufferAttribute(ki, 4));
    geo.setAttribute("skinWeight", new BufferAttribute(ka, 4));
    this.parcalar.push(geo);
  }

  bitir(): BufferGeometry {
    const g = mergeGeometries(this.parcalar, false);
    if (!g) throw new Error("parçalar birleşmedi");
    for (const p of this.parcalar) p.dispose();
    this.parcalar = [];
    g.computeBoundingSphere();
    return g;
  }

  /** Elipsoit: merkez, yarıçaplar, isteğe bağlı dönüş. */
  elipsoit(kemik: number, merkez: Vector3, r: Vector3, boya: Boya, ayr: Ayrinti = "orta", don?: Euler): void {
    const [w, h] = KATMAN[ayr];
    const m = new Matrix4().compose(merkez, new Quaternion().setFromEuler(don ?? new Euler()), r);
    this.ekle(new SphereGeometry(1, w, h), kemik, m, boya);
  }

  /** a'dan b'ye kapsül (uçları yuvarlak çubuk): bacak, kol, kuyruk boğumu. */
  kapsul(kemik: number, a: Vector3, b: Vector3, r: number, boya: Boya, ayr: Ayrinti = "ince"): void {
    const uz = a.distanceTo(b);
    const [w] = KATMAN[ayr];
    const geo = new CapsuleGeometry(r, Math.max(0.0001, uz), 4, w, 1);
    this.ekle(geo, kemik, yonluMatris(a, b), boya);
  }

  /** a'dan b'ye sivrilen koni (boynuz, sivri kulak, diş). taban a'da. */
  koni(kemik: number, a: Vector3, b: Vector3, r: number, boya: Boya, basik = 1, ayr: Ayrinti = "ince"): void {
    const uz = a.distanceTo(b);
    const [w] = KATMAN[ayr];
    const geo = new ConeGeometry(r, uz, w, 2, false);
    const m = yonluMatris(a, b).multiply(new Matrix4().makeScale(1, 1, basik));
    this.ekle(geo, kemik, m, boya);
  }

  /** a'dan b'ye iki yarıçaplı silindir + uç küresi (hortum, boynuz dalı). */
  boru(kemik: number, a: Vector3, b: Vector3, ra: number, rb: number, boya: Boya, ayr: Ayrinti = "ince"): void {
    const uz = a.distanceTo(b);
    const [w] = KATMAN[ayr];
    this.ekle(new CylinderGeometry(rb, ra, uz, w, 1, true), kemik, yonluMatris(a, b), boya);
    this.elipsoit(kemik, b, new Vector3(rb, rb, rb), boya, "ince");
  }

  /** a'dan b'ye yassı kutu (atkı ucu): en genişlik (X), kalin kalınlık (Z). a→b yukarı doğru olmalı (yüz öne baksın). */
  kutu(kemik: number, a: Vector3, b: Vector3, en: number, kalin: number, boya: Boya): void {
    const m = yonluMatris(a, b).multiply(new Matrix4().makeScale(en, a.distanceTo(b), kalin));
    this.ekle(new BoxGeometry(1, 1, 1), kemik, m, boya);
  }

  /** Yay (göz kapağı ‿, mutlu göz ^, halka). merkez, yarıçap, kalınlık, yay açısı, dönüş. */
  yay(kemik: number, merkez: Vector3, r: number, kalin: number, aci: number, don: Euler, boya: Boya): void {
    const geo = new TorusGeometry(r, kalin, 5, 14, aci);
    const m = new Matrix4().compose(merkez, new Quaternion().setFromEuler(don), new Vector3(1, 1, 1));
    this.ekle(geo, kemik, m, boya);
  }
}

/** Y ekseni a→b doğrultusunda, ortası a-b'nin ortasında. */
export function yonluMatris(a: Vector3, b: Vector3): Matrix4 {
  const d = new Vector3().subVectors(b, a);
  const uz = d.length() || 1;
  const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.multiplyScalar(1 / uz));
  const orta = new Vector3().addVectors(a, b).multiplyScalar(0.5);
  return new Matrix4().compose(orta, q, new Vector3(1, 1, 1));
}

/** Elipsoidin yüzeyinde, (u, v) önden görünen yükseklik/yan oranıyla bir nokta ve dışa normali. */
export function yuzeyNoktasi(merkez: Vector3, r: Vector3, x: number, y: number, disari = 0): { p: Vector3; n: Vector3 } {
  const ux = x / r.x;
  const uy = y / r.y;
  const uz = Math.sqrt(Math.max(0, 1 - ux * ux - uy * uy));
  const n = new Vector3(ux / r.x, uy / r.y, uz / r.z).normalize();
  const p = new Vector3(merkez.x + x, merkez.y + y, merkez.z + uz * r.z).addScaledVector(n, disari);
  return { p, n };
}

/** Normal doğrultusunu +Z'ye çeviren Euler (yüzeye yapışık disk/göz için). */
export function normaleDon(n: Vector3, ekZ = 0): Euler {
  const q = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), n.clone().normalize());
  const e = new Euler().setFromQuaternion(q);
  e.z += ekZ;
  return e;
}

export const renk = (hex: string | number) => new Color(hex);

/** Renkler arası doğrusal karışım (yeni nesne). */
export const karis = (a: Color, b: Color, t: number) => a.clone().lerp(b, t);
