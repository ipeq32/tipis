// Oyuncak hayvan yapıcı: bir tür tanımından (turler.ts) tek ağ + ortak iskelet üretir. Tür başına geometri bir kez
// kurulur ve paylaşılır; her hayvan yalnız kendi kemiklerini taşır. Evreler (yavru → olgun) kemik ölçeğidir.
//
// Sözleşme: model uzayı Y yukarı, yüz +Z, ayak tabanı y = 0, olgun boy ≈ 1.0. Kemik dizini K'daki sırayla.

import { Bone, BufferGeometry, Color, Euler, Matrix4, Quaternion, Skeleton, TorusGeometry, Vector3 } from "three";
import { basBoyasi, ekleriKur } from "./ekler";
import { Insaatci, karis, normaleDon, renk, yuzeyNoktasi, type Boya } from "./sekil";
import { TUR_TANIMLARI, type TurTanimi } from "./turler";
import type { Evre, Tur } from "../cekirdek/tipler";

export const K = {
  kok: 0, govde: 1, bas: 2, kulakL: 3, kulakR: 4, kolL: 5, kolR: 6, bacakL: 7, bacakR: 8, kuyruk: 9,
  gozAcik: 10, gozKapali: 11, gozMutlu: 12, gozSersem: 13, agiz: 14, hortum: 15, tac: 16,
  /** Boyundaki atkı: renkleri gölgelendirici verir (malzeme.ts), atkısızda gizlenir. */
  atki: 17,
} as const;
const EBEVEYN = [-1, 0, 1, 2, 2, 1, 1, 0, 0, 1, 2, 2, 2, 2, 2, 2, 2, 1];

/** Kurulan türün paylaşılan parçaları. */
export interface TurModeli {
  tur: Tur;
  geometri: BufferGeometry;
  /** Model uzayında kemik konumları (bağlama pozu). */
  konumlar: Vector3[];
  tersler: Matrix4[];
  /** Baş merkezi ve tepesi (balon ve taç için). */
  basMerkez: Vector3;
  basTepe: number;
}

/** Bir türün ölçüleri; ekler.ts de kullanır. */
export interface Olcu {
  t: TurTanimi;
  govdeM: Vector3;
  govdeR: Vector3;
  basM: Vector3;
  basR: Vector3;
  kurk: Color;
  karin: Color;
  ag: Color;
  ic: Color;
  burun: Color;
  ayak: Color;
  kol: Color;
  koyu: Color;
  beyaz: Color;
  desen: Boya;
  /** Ağız/burun parçasının önü (burun ve ağız buraya yerleşir). */
  agizOn: Vector3;
  agizAlt: Vector3;
}

const onbellek = new Map<Tur, TurModeli>();

export function turModeli(tur: Tur): TurModeli {
  let m = onbellek.get(tur);
  if (!m) {
    m = kur(tur, TUR_TANIMLARI[tur]);
    onbellek.set(tur, m);
  }
  return m;
}

function kur(tur: Tur, t: TurTanimi): TurModeli {
  const b = new Insaatci();
  const gm = t.govde ?? [1, 1];
  const bm = t.bas ?? [1, 1, 1];
  const govdeR = new Vector3(0.215 * gm[0], 0.235 * gm[1], 0.19 * gm[0]);
  const govdeM = new Vector3(0, 0.31, 0);
  const basR = new Vector3(0.275 * bm[0], 0.25 * bm[1], 0.245 * bm[2]);
  const basM = new Vector3(0, 0.5 + basR.y * 0.92, 0.02);

  const kurk = renk(t.kurk);
  const o: Olcu = {
    t, govdeM, govdeR, basM, basR, kurk,
    karin: renk(t.karin),
    ag: renk(t.ag ?? t.karin),
    ic: renk(t.ic ?? "#F3B6C6"),
    burun: renk(t.burun ?? "#2B2026"),
    ayak: renk(t.ayak ?? (t.toynak ? "#4A3A33" : karis(kurk, new Color(0x000000), 0.18).getHexString())),
    kol: renk(t.kol ?? t.kurk),
    koyu: renk("#1E1A22"),
    beyaz: new Color(3, 3, 3), // parlama: ışık altında da bembeyaz kalsın
    desen: desenBoyasi(t, kurk),
    agizOn: new Vector3(),
    agizAlt: new Vector3(),
  };

  // --- kemik konumları (model uzayı)
  const konumlar: Vector3[] = [];
  konumlar[K.kok] = new Vector3(0, 0, 0);
  konumlar[K.govde] = govdeM.clone();
  konumlar[K.bas] = new Vector3(0, 0.5, 0.01);
  konumlar[K.kolL] = new Vector3(govdeR.x * 0.88, 0.44, 0.02);
  konumlar[K.kolR] = new Vector3(-govdeR.x * 0.88, 0.44, 0.02);
  konumlar[K.bacakL] = new Vector3(0.1 * gm[0], 0.2, 0);
  konumlar[K.bacakR] = new Vector3(-0.1 * gm[0], 0.2, 0);
  konumlar[K.kuyruk] = new Vector3(0, govdeM.y - 0.05, -govdeR.z * 0.9);
  for (const k of [K.gozAcik, K.gozKapali, K.gozMutlu, K.gozSersem]) konumlar[k] = basM.clone();
  konumlar[K.tac] = new Vector3(0, basM.y + basR.y * 0.9, basM.z - 0.02);

  // --- gövde ve karın
  b.elipsoit(K.govde, new Vector3(0, govdeM.y + 0.02, 0), govdeR, karinBoyasi(o), "iri");

  // --- bacaklar ve ayaklar
  const yuzgec = t.ekler?.includes("yuzgec") ?? false;
  const kus = t.ekler?.includes("kusAyagi") ?? false;
  for (const [kemik, yan] of [[K.bacakL, 1], [K.bacakR, -1]] as const) {
    const kalca = konumlar[kemik];
    const x = kalca.x;
    if (kus) {
      // Kuş: gövdenin altından ince bacak, öne üç parmak, arkaya bir.
      const bilek = new Vector3(x, 0.03, 0.012);
      b.kapsul(kemik, new Vector3(x, kalca.y, 0), bilek, 0.028, o.ayak, "ince");
      for (const dx of [-0.036, 0, 0.036]) b.koni(kemik, bilek, new Vector3(x + dx * 1.2 + yan * 0.006, 0.012, 0.105), 0.019, o.ayak, 0.6);
      b.koni(kemik, bilek, new Vector3(x, 0.014, -0.06), 0.015, o.ayak, 0.6);
      continue;
    }
    b.kapsul(kemik, new Vector3(x, kalca.y + 0.02, 0), new Vector3(x, 0.075, 0.005), 0.07, t.kol ? o.kol : o.desen, "orta");
    if (yuzgec) {
      // Fok: yassı, öne ve dışa açılan arka yüzgeç.
      b.elipsoit(kemik, new Vector3(x + yan * 0.03, 0.028, 0.05), new Vector3(0.085, 0.03, 0.125), o.ayak, "orta", new Euler(0, yan * 0.4, 0));
    } else if (t.toynak) {
      b.boru(kemik, new Vector3(x, 0.07, 0.015), new Vector3(x, 0.0, 0.02), 0.07, 0.062, o.ayak, "orta");
    } else {
      b.elipsoit(kemik, new Vector3(x + yan * 0.005, 0.045, 0.035), new Vector3(0.078, 0.05, 0.1), o.ayak);
    }
  }

  // --- kollar (kuşta kanat: kol kemiğine bağlı, el sallayınca çırpar)
  const kanat = t.ekler?.includes("kanat") ?? false;
  for (const [kemik, yan] of [[K.kolL, 1], [K.kolR, -1]] as const) {
    const omuz = konumlar[kemik];
    if (kanat) {
      const kr = renk(t.kanat ?? t.kurk);
      const uc = renk(t.kanatUc ?? t.kanat ?? t.kurk);
      const m = omuz.clone().add(new Vector3(yan * 0.035, -0.115, -0.025));
      const don = new Euler(0.18, 0, yan * 0.2);
      b.elipsoit(kemik, m, new Vector3(0.042, 0.145, 0.095), kr, "orta", don);
      for (let i = 0; i < 3; i++) {
        const p = m.clone().add(new Vector3(yan * (0.03 + i * 0.006), -0.085 - i * 0.022, -0.06 + i * 0.045));
        b.elipsoit(kemik, p, new Vector3(0.022, 0.07 - i * 0.008, 0.032), uc, "ince", don);
      }
      continue;
    }
    const el = new Vector3(omuz.x + yan * 0.06, omuz.y - 0.15, omuz.z + 0.05);
    b.kapsul(kemik, omuz, el, 0.052, t.kol ? o.kol : o.desen, "orta");
    if (yuzgec) b.elipsoit(kemik, el.clone().add(new Vector3(yan * 0.012, -0.03, 0)), new Vector3(0.03, 0.085, 0.062), o.ayak, "ince", new Euler(0, 0, yan * 0.35));
    else if (t.toynak) b.elipsoit(kemik, el.clone().add(new Vector3(0, -0.015, 0)), new Vector3(0.055, 0.045, 0.055), o.ayak, "ince");
    else b.elipsoit(kemik, el, new Vector3(0.062, 0.058, 0.062), t.kol ? o.kol : o.desen, "ince");
  }

  // --- baş
  b.elipsoit(K.bas, basM, basR, basBoyasi(o), "iri");
  agizKur(b, o);
  yuzKur(b, o);
  kulakKur(b, o, konumlar);
  kuyrukKur(b, o, konumlar[K.kuyruk]);
  ekleriKur(b, o, konumlar);
  tacKur(b, o, konumlar[K.tac]);
  atkiKur(b, o, konumlar);

  // Hortum kemiği ağız önünde (ekler kurulduktan sonra konum belli).
  konumlar[K.hortum] = o.agizOn.clone();
  konumlar[K.agiz] = o.agizAlt.clone();

  const geometri = b.bitir();
  const tersler = konumlar.map((p) => new Matrix4().makeTranslation(-p.x, -p.y, -p.z));
  return { tur, geometri, konumlar, tersler, basMerkez: basM.clone(), basTepe: basM.y + basR.y };
}

// ------------------------------------------------------------------------------------------------ boyalar

function desenBoyasi(t: TurTanimi, kurk: Color): Boya {
  const cizgi = t.desen?.find((d) => d.tip === "cizgi");
  const benek = t.desen?.find((d) => d.tip === "benek");
  if (!cizgi && !benek) return kurk;
  const cR = cizgi ? renk(cizgi.renk) : null;
  const bR = benek ? renk(benek.renk) : null;
  const merkezler = benek ? benekMerkezleri(benek.siklik ?? 8) : [];
  const f = cizgi?.siklik ?? 28;
  return (_y, m) => {
    if (cR) {
      // Gövdeyi saran dalgalı çizgiler; yüzün tam önünde (ağız bölgesi) kesilir.
      const d = Math.sin(m.y * f + Math.sin(m.x * 9 + m.z * 4) * 0.9);
      const on = m.z > 0.2 && Math.abs(m.x) < 0.12 && m.y > 0.55 && m.y < 0.75;
      if (d > 0.62 && !on) return cR;
    }
    if (bR) for (const [c, r] of merkezler) if (m.distanceTo(c) < r) return bR;
    return kurk;
  };
}

/** Benekler: gövde ve başın sırt/yan yüzeyinde sabit tohumla dağılır (her inek aynı, tanınır). */
function benekMerkezleri(n: number): [Vector3, number][] {
  const s: [Vector3, number][] = [];
  let a = 7;
  const r = () => ((a = (a * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i++) {
    const aci = r() * Math.PI * 2;
    const yuk = r();
    const basta = yuk > 0.72;
    const y = basta ? 0.72 + r() * 0.2 : 0.14 + yuk * 0.5;
    const rad = basta ? 0.27 : 0.21;
    s.push([new Vector3(Math.cos(aci) * rad, y, Math.sin(aci) * rad * 0.9 - 0.04), 0.07 + r() * 0.06]);
  }
  return s;
}

/** Karın: gövdenin önünde açık renkli yumuşak oval. */
function karinBoyasi(o: Olcu): Boya {
  const desen = o.desen;
  return (y, m) => {
    const on = y.z > 0.35 && y.y < 0.75 && Math.abs(y.x) < 0.68 - Math.max(0, y.y) * 0.4;
    if (on) return o.karin;
    return typeof desen === "function" ? desen(y, m) : desen;
  };
}

// ------------------------------------------------------------------------------------------------ yüz

/** Kuş gagası: öne sivrilen üst gaga + küçük alt gaga; yırtıcıda ucu aşağı kıvrık. */
function gagaKur(b: Insaatci, o: Olcu): void {
  const { basM: M, basR: R, t } = o;
  const boy = t.gagaBoy ?? 1;
  const g = renk(t.gaga ?? "#FFB23E");
  const alt = karis(g, new Color(0x000000), 0.16);
  const taban = new Vector3(0, M.y - R.y * 0.2, M.z + R.z * 0.86);
  const uc = taban.clone().add(new Vector3(0, -0.02, 0.13 * boy));
  b.koni(K.bas, taban, uc, 0.064 * Math.min(1.15, boy), g, 0.72, "orta");
  b.koni(K.bas, taban.clone().add(new Vector3(0, -0.032, -0.005)), taban.clone().add(new Vector3(0, -0.046, 0.085 * boy)), 0.042 * Math.min(1.15, boy), alt, 0.7, "ince");
  if (t.ekler?.includes("kancaGaga")) b.koni(K.bas, uc.clone().add(new Vector3(0, 0.012, -0.024)), uc.clone().add(new Vector3(0, -0.045, 0.004)), 0.02, g, 0.8);
  o.agizOn.copy(uc);
  o.agizAlt.copy(taban.clone().add(new Vector3(0, -0.03, 0.03)));
}

function agizKur(b: Insaatci, o: Olcu): void {
  const { basM: M, basR: R, t } = o;
  if (t.agiz === "gaga") return gagaKur(b, o);
  const boy = t.agizBoy ?? 1;
  let merkez: Vector3;
  let r: Vector3;
  switch (t.agiz) {
    case "uzun":
      merkez = new Vector3(0, M.y - R.y * 0.32, M.z + R.z * 0.78);
      r = new Vector3(0.125, 0.105, 0.15 * boy);
      break;
    case "sivri":
      merkez = new Vector3(0, M.y - R.y * 0.3, M.z + R.z * 0.82);
      r = new Vector3(0.09, 0.075, 0.1);
      b.koni(K.bas, merkez.clone().add(new Vector3(0, 0, 0.02)), merkez.clone().add(new Vector3(0, -0.01, 0.16 * boy)), 0.085, o.ag, 0.85, "orta");
      break;
    case "domuz":
      merkez = new Vector3(0, M.y - R.y * 0.25, M.z + R.z * 0.88);
      r = new Vector3(0.1, 0.075, 0.07);
      b.boru(K.bas, merkez, merkez.clone().add(new Vector3(0, 0, 0.07)), 0.085, 0.085, o.ag, "orta");
      break;
    case "genis":
      merkez = new Vector3(0, M.y - R.y * 0.36, M.z + R.z * 0.78);
      r = new Vector3(0.175 * boy, 0.11 * boy, 0.11 * boy);
      break;
    case "kucuk":
      merkez = new Vector3(0, M.y - R.y * 0.3, M.z + R.z * 0.86);
      r = new Vector3(0.08, 0.06, 0.06);
      break;
    default:
      merkez = new Vector3(0, M.y - R.y * 0.3, M.z + R.z * 0.82);
      r = new Vector3(0.115, 0.08, 0.085);
  }
  b.elipsoit(K.bas, merkez, r, o.ag, "orta");
  const uc = t.agiz === "sivri" ? merkez.clone().add(new Vector3(0, -0.01, 0.16 * boy)) : t.agiz === "domuz" ? merkez.clone().add(new Vector3(0, 0, 0.07)) : merkez.clone().add(new Vector3(0, r.y * 0.35, r.z * 0.92));
  o.agizOn.copy(uc);
  o.agizAlt.copy(merkez.clone().add(new Vector3(0, -r.y * 0.45, r.z * 0.88)));

  // Burun
  if (t.ekler?.includes("hortum") || t.ekler?.includes("buyukBurun") || t.ekler?.includes("kirmiziBurun")) return;
  if (t.agiz === "domuz" || t.agiz === "genis" || t.agiz === "uzun") {
    const ilk = t.agiz === "domuz" ? uc.clone().add(new Vector3(0, 0, 0.088)) : merkez.clone().add(new Vector3(0, r.y * 0.3, r.z * 0.95));
    for (const yan of [1, -1]) b.elipsoit(K.bas, ilk.clone().add(new Vector3(yan * r.x * 0.38, 0, 0)), new Vector3(0.018, 0.026, 0.012), o.burun, "ince");
  } else {
    b.elipsoit(K.bas, uc.clone().add(new Vector3(0, 0.005, 0.01)), new Vector3(0.042, 0.03, 0.028), o.burun, "ince");
  }
}

function yuzKur(b: Insaatci, o: Olcu): void {
  const { basM: M, basR: R } = o;
  // Gözler yüzün ortasına yakın ve yüzeye yatık: üç çeyrek bakışta uzaktaki göz başın dışına taşmasın.
  const gx = R.x * 0.34;
  const gy = R.y * 0.08;
  for (const yan of [1, -1]) {
    const { p, n } = yuzeyNoktasi(M, R, yan * gx, gy, -0.002);
    const don = normaleDon(n);
    // Açık göz: iri parlak siyah + iki parıltı
    b.elipsoit(K.gozAcik, p, new Vector3(0.042, 0.056, 0.02), o.koyu, "ince", don);
    const parilti = p.clone().addScaledVector(n, 0.016).add(new Vector3(yan * 0.008 + 0.012, 0.02, 0));
    b.elipsoit(K.gozAcik, parilti, new Vector3(0.015, 0.017, 0.01), o.beyaz, "ince");
    b.elipsoit(K.gozAcik, parilti.clone().add(new Vector3(-0.022, -0.035, 0)), new Vector3(0.007, 0.007, 0.006), o.beyaz, "ince");
    // Kapalı göz ‿ ve mutlu göz ^
    const yayDon = new Euler(don.x, don.y, Math.PI);
    b.yay(K.gozKapali, p.clone().add(new Vector3(0, 0.012, 0)), 0.036, 0.009, Math.PI, yayDon, o.koyu);
    b.yay(K.gozMutlu, p.clone().add(new Vector3(0, -0.018, 0)), 0.034, 0.01, Math.PI, new Euler(don.x, don.y, 0), o.koyu);
    // Sersem göz @
    b.yay(K.gozSersem, p, 0.032, 0.008, Math.PI * 2, new Euler(don.x, don.y, 0), o.koyu);
    b.elipsoit(K.gozSersem, p.clone().addScaledVector(n, 0.004), new Vector3(0.01, 0.01, 0.006), o.koyu, "ince");
    // Yanak pembesi
    const y = yuzeyNoktasi(M, R, yan * R.x * 0.62, -R.y * 0.22, 0.002);
    b.elipsoit(K.bas, y.p, new Vector3(0.042, 0.026, 0.01), renk("#F6A3B8"), "ince", normaleDon(y.n));
  }
  // Ağız: «agiz» kemiği Y'de ölçeklenir (kapalı ince çizgi, açık oval)
  b.elipsoit(K.agiz, o.agizAlt, new Vector3(0.03, 0.024, 0.014), renk("#5B2A36"), "ince");
}

// ------------------------------------------------------------------------------------------------ kulak

function kulakKur(b: Insaatci, o: Olcu, konumlar: Vector3[]): void {
  const { basM: M, basR: R, t } = o;
  const boy = t.kulakBoy ?? 1;
  const kr = t.kulakRenk ? renk(t.kulakRenk) : o.desen;
  for (const [kemik, yan] of [[K.kulakL, 1], [K.kulakR, -1]] as const) {
    let taban: Vector3;
    switch (t.kulak) {
      case "yan":
        taban = new Vector3(M.x + yan * R.x * 0.95, M.y + 0.01, M.z - 0.03);
        b.elipsoit(kemik, taban.clone().add(new Vector3(yan * 0.035 * boy, 0, 0)), new Vector3(0.03, 0.085 * boy, 0.08 * boy), kr, "orta", new Euler(0, 0, yan * -0.15));
        b.elipsoit(kemik, taban.clone().add(new Vector3(yan * 0.05 * boy, 0, 0.012)), new Vector3(0.018, 0.06 * boy, 0.056 * boy), o.ic, "ince", new Euler(0, 0, yan * -0.15));
        break;
      case "yaprak":
        taban = new Vector3(M.x + yan * R.x * 0.82, M.y + R.y * 0.32, M.z - 0.03);
        b.elipsoit(kemik, taban.clone().add(new Vector3(yan * 0.09 * boy, 0.02, 0)), new Vector3(0.1 * boy, 0.042, 0.03), kr, "orta", new Euler(0, 0, yan * 0.35));
        b.elipsoit(kemik, taban.clone().add(new Vector3(yan * 0.09 * boy, 0.02, 0.014)), new Vector3(0.07 * boy, 0.026, 0.018), o.ic, "ince", new Euler(0, 0, yan * 0.35));
        break;
      case "sarkik":
        taban = new Vector3(M.x + yan * R.x * 0.78, M.y + R.y * 0.5, M.z - 0.02);
        b.elipsoit(kemik, taban.clone().add(new Vector3(yan * 0.05, -0.11 * boy, 0)), new Vector3(0.06, 0.135 * boy, 0.035), kr, "orta", new Euler(0, 0, yan * 0.22));
        break;
      case "kucuk":
        taban = new Vector3(M.x + yan * R.x * 0.62, M.y + R.y * 0.72, M.z - 0.03);
        b.elipsoit(kemik, taban.clone().add(new Vector3(yan * 0.02, 0.02, 0)), new Vector3(0.045, 0.04, 0.03), kr, "ince", new Euler(0, 0, yan * -0.4));
        break;
      case "kabarik":
        taban = new Vector3(M.x + yan * R.x * 0.8, M.y + R.y * 0.5, M.z - 0.03);
        b.elipsoit(kemik, taban.clone().add(new Vector3(yan * 0.06, 0.05, 0)), new Vector3(0.115, 0.11, 0.05), kr, "orta");
        b.elipsoit(kemik, taban.clone().add(new Vector3(yan * 0.065, 0.045, 0.03)), new Vector3(0.075, 0.07, 0.03), o.ic, "ince");
        break;
      case "yok":
        taban = new Vector3(M.x + yan * R.x * 0.7, M.y + R.y * 0.6, M.z);
        break;
      default: {
        // sivri, yuvarlak, uzun: başın tepesinden yukarı-dışarı
        taban = new Vector3(M.x + yan * R.x * 0.55, M.y + R.y * 0.78, M.z - 0.02);
        const yon = new Vector3(yan * (t.kulak === "uzun" ? 0.18 : 0.42), 1, 0).normalize();
        if (t.kulak === "yuvarlak") {
          const c = taban.clone().addScaledVector(yon, 0.045 * boy);
          b.elipsoit(kemik, c, new Vector3(0.075 * boy, 0.07 * boy, 0.04), kr, "orta");
          b.elipsoit(kemik, c.clone().add(new Vector3(0, -0.005, 0.022)), new Vector3(0.045 * boy, 0.042 * boy, 0.02), o.ic, "ince");
        } else if (t.kulak === "uzun") {
          const c = taban.clone().addScaledVector(yon, 0.16 * boy);
          const don = new Euler(0, 0, -Math.atan2(yon.x, yon.y));
          b.elipsoit(kemik, c, new Vector3(0.055, 0.2 * boy, 0.032), kr, "orta", don);
          b.elipsoit(kemik, c.clone().add(new Vector3(0, -0.01, 0.018)), new Vector3(0.032, 0.16 * boy, 0.016), o.ic, "ince", don);
        } else {
          const uc = taban.clone().addScaledVector(yon, 0.2 * boy);
          b.koni(kemik, taban, uc, 0.085 * Math.min(1.2, boy), kr, 0.45, "orta");
          b.koni(kemik, taban.clone().add(new Vector3(0, 0.01, 0.018)), uc.clone().add(new Vector3(0, -0.035, 0.018)), 0.05 * Math.min(1.2, boy), o.ic, 0.35, "ince");
        }
      }
    }
    konumlar[kemik] = taban;
  }
}

// ------------------------------------------------------------------------------------------------ kuyruk

function kuyrukKur(b: Insaatci, o: Olcu, taban: Vector3): void {
  const { t } = o;
  const boy = t.kuyrukBoy ?? 1;
  const kr: Boya = t.kuyrukRenk ? renk(t.kuyrukRenk) : o.desen;
  const halka = t.desen?.find((d) => d.tip === "halkaKuyruk");
  const v = (x: number, y: number, z: number) => taban.clone().add(new Vector3(x, y * boy, z * boy));
  switch (t.kuyruk) {
    case "ince": {
      const n = [v(0, 0, 0), v(0, 0.03, -0.12), v(0, 0.14, -0.2), v(0, 0.28, -0.18), v(0, 0.36, -0.1)];
      for (let i = 0; i < n.length - 1; i++) b.kapsul(K.kuyruk, n[i], n[i + 1], 0.026, kr, "ince");
      break;
    }
    case "kabarik": {
      const uc = t.kuyrukUc ? renk(t.kuyrukUc) : null;
      const n = [v(0, 0.02, -0.08), v(0, 0.14, -0.2), v(0, 0.32, -0.22), v(0, 0.5, -0.14)];
      n.forEach((c, i) => {
        const r = (0.075 + i * 0.018) * Math.min(1.2, boy);
        const boyaI: Boya = uc && i === n.length - 1 ? uc : halka && i % 2 === 1 ? renk(halka.renk) : kr;
        b.elipsoit(K.kuyruk, c, new Vector3(r, r * 1.25, r), boyaI, "orta", new Euler(-0.5 + i * 0.35, 0, 0));
      });
      break;
    }
    case "pamuk":
      b.elipsoit(K.kuyruk, v(0, 0.01, -0.03), new Vector3(0.06, 0.06, 0.06), t.kuyrukRenk ? kr : o.karin, "orta");
      break;
    case "kivrik":
      b.yay(K.kuyruk, v(0, 0.02, -0.04), 0.035, 0.013, Math.PI * 1.7, new Euler(0, Math.PI / 2, 0), kr);
      break;
    case "puskul": {
      const n = [v(0, 0, 0), v(0, -0.06, -0.1), v(0, -0.16, -0.14)];
      for (let i = 0; i < n.length - 1; i++) b.kapsul(K.kuyruk, n[i], n[i + 1], 0.018, kr, "ince");
      b.elipsoit(K.kuyruk, n[2].clone().add(new Vector3(0, -0.04, 0)), new Vector3(0.04, 0.06, 0.04), t.kuyrukUc ? renk(t.kuyrukUc) : kr, "ince");
      break;
    }
    case "sac": {
      const renkler = Array.isArray(t.yele) ? t.yele : null;
      const tutam = renkler ?? [t.kuyrukRenk ?? t.kurk];
      tutam.slice(0, 4).forEach((r, i) => {
        const x = (i - (Math.min(4, tutam.length) - 1) / 2) * 0.018;
        b.elipsoit(K.kuyruk, v(x, -0.1, -0.1), new Vector3(0.045, 0.16, 0.045), renk(r), "ince", new Euler(0.55, 0, x * 4));
      });
      break;
    }
    case "kisa":
      b.elipsoit(K.kuyruk, v(0, 0.02, -0.02), new Vector3(0.04, 0.04, 0.045), kr, "ince");
      break;
    case "yuzgec":
      // Fok: gövdenin dibinde arkaya açılan iki yassı yüzgeç (kuyruk sallanınca çırpar).
      b.elipsoit(K.kuyruk, v(0, -0.16, -0.05), new Vector3(0.06, 0.05, 0.06), o.desen, "orta");
      for (const yan of [1, -1]) {
        b.elipsoit(K.kuyruk, v(yan * 0.05, -0.2, -0.13), new Vector3(0.055, 0.022, 0.085), o.ayak, "orta", new Euler(0.25, yan * 0.55, 0));
      }
      break;
    case "tuy": {
      // Kuş kuyruğu: arkaya ve hafif aşağı açılan yassı tüyler (uzunsa beş, ucu ayrı renk olabilir).
      const uc = t.kuyrukUc ? renk(t.kuyrukUc) : null;
      const n = boy >= 1.3 ? 5 : 3;
      for (let i = 0; i < n; i++) {
        const a = (i - (n - 1) / 2) * 0.34;
        const yon = new Vector3(Math.sin(a), -0.42, -Math.cos(a)).normalize();
        const c = taban.clone().add(new Vector3(0, -0.02, 0)).addScaledVector(yon, 0.085 * boy);
        const don = new Euler(-0.42, -a, 0);
        b.elipsoit(K.kuyruk, c, new Vector3(0.036, 0.014, 0.1 * boy), kr, "ince", don);
        if (uc) b.elipsoit(K.kuyruk, c.clone().addScaledVector(yon, 0.075 * boy), new Vector3(0.032, 0.012, 0.045 * boy), uc, "ince", don);
      }
      break;
    }
    case "yok":
      break;
  }
}

// ------------------------------------------------------------------------------------------------ atkı

/**
 * Boyundaki atkı: gövdenin boyun hizasını saran on iki parçalı halka + göğse sarkan iki uç (beşer şerit) ve püskül
 * (~690 köşe; atkısız hayvanda kemik sıfıra ölçeklenir, üçgenler çizilmez).
 * Şeritler ayrı parça (renk köşede karışmasın); köşe rengi yalnız şeridi işaretler (beyaz: 1. renk, siyah: 2. renk),
 * asıl rengi hayvanın malzemesi verir. Kemik atkısız hayvanda sıfıra ölçeklenir.
 */
function atkiKur(b: Insaatci, o: Olcu, konumlar: Vector3[]): void {
  const { govdeM: G, govdeR: GR, t } = o;
  const oran = 0.72;
  const y = G.y + 0.02 + GR.y * oran;
  const f = Math.sqrt(1 - oran * oran);
  const pay = t.ekler?.includes("yun") ? 0.07 : 0.02;
  const rx = GR.x * f + pay;
  const rz = GR.z * f + pay;
  const merkez = new Vector3(0, y, G.z);
  konumlar[K.atki] = merkez.clone();
  const A = new Color(1, 1, 1);
  const B = new Color(0, 0, 0);
  const PARCA = 12;
  const yay = (Math.PI * 2) / PARCA;
  const egim = new Quaternion().setFromEuler(new Euler(Math.PI / 2 + 0.14, 0, 0));
  for (let i = 0; i < PARCA; i++) {
    const geo = new TorusGeometry(1, 0.27, 6, 2, yay * 1.02);
    geo.rotateZ(i * yay);
    b.ekle(geo, K.atki, new Matrix4().compose(merkez, egim, new Vector3(rx, rz, 0.15)), i % 2 ? B : A);
  }
  // Uçlar: önde, hafif sağda sarkar (alttan üste kurulur: kutunun yüzü öne baksın).
  const on = new Vector3(0.045, y - 0.035, G.z + rz * 0.93);
  const uclar: [Vector3, Vector3, number][] = [
    [on.clone().add(new Vector3(0.04, -0.2, 0.06)), on.clone(), 0.074],
    [on.clone().add(new Vector3(-0.06, -0.15, 0.062)), on.clone().add(new Vector3(-0.048, 0, 0.004)), 0.068],
  ];
  for (const [alt, ust, en] of uclar) {
    const SERIT = 5;
    for (let i = 0; i < SERIT; i++) {
      const a = alt.clone().lerp(ust, i / SERIT);
      const c = alt.clone().lerp(ust, (i + 1) / SERIT);
      b.kutu(K.atki, a, c, en, 0.024, i % 2 ? B : A);
    }
    for (const dx of [-0.016, 0.016]) {
      const p = alt.clone().add(new Vector3(dx, 0.004, 0));
      b.koni(K.atki, p.clone().add(new Vector3(dx * 0.4, -0.045, 0.004)), p, 0.012, A);
    }
  }
}

// ------------------------------------------------------------------------------------------------ taç

function tacKur(b: Insaatci, o: Olcu, tepe: Vector3): void {
  const altin = renk("#FFC94A");
  const c = tepe.clone().add(new Vector3(0, 0.02, 0));
  b.boru(K.tac, c.clone().add(new Vector3(0, -0.03, 0)), c.clone().add(new Vector3(0, 0.02, 0)), 0.1, 0.1, altin, "orta");
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const p = c.clone().add(new Vector3(Math.cos(a) * 0.095, 0.02, Math.sin(a) * 0.095));
    b.koni(K.tac, p, p.clone().add(new Vector3(0, 0.07, 0)), 0.03, altin);
    b.elipsoit(K.tac, p.clone().add(new Vector3(0, 0.075, 0)), new Vector3(0.014, 0.014, 0.014), altin, "ince");
  }
  b.elipsoit(K.tac, c.clone().add(new Vector3(0, -0.005, 0.1)), new Vector3(0.022, 0.022, 0.012), renk("#E8407E"), "ince");
  void o;
}

// ------------------------------------------------------------------------------------------------ hayvan başına iskelet

export interface Iskelet {
  kok: Bone;
  kemikler: Bone[];
  iskelet: Skeleton;
}

export function iskeletKur(m: TurModeli): Iskelet {
  const kemikler = m.konumlar.map(() => new Bone());
  kemikler.forEach((k, i) => {
    const e = EBEVEYN[i];
    const p = m.konumlar[i];
    if (e < 0) k.position.copy(p);
    else {
      k.position.copy(p).sub(m.konumlar[e]);
      kemikler[e].add(k);
    }
  });
  return { kok: kemikler[0], kemikler, iskelet: new Skeleton(kemikler, m.tersler) };
}

/** Evreye göre ölçek: yavru küçük ve iri başlı (Lumni'deki kural: boy %45, baş iri). */
export function evreOlcegi(evre: Evre): { boy: number; bas: number } {
  switch (evre) {
    case 1: return { boy: 0.56, bas: 1.28 };
    case 2: return { boy: 0.7, bas: 1.16 };
    case 3: return { boy: 0.85, bas: 1.06 };
    default: return { boy: 1, bas: 1 };
  }
}
