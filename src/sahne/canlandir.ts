// Kemik canlandırması: simülasyon durumundan (Hayvan) her karede poz. Hiç kayıtlı animasyon yok; hepsi birkaç sinüs.
// Ucuz: hayvan başına ~17 kemik, birkaç trigonometrik çağrı.

import type { Bone, Group } from "three";
import type { Hayvan } from "../cekirdek/tipler";
import { konusmaSuresi } from "../cekirdek/dunya";
import { balonSuresi } from "../cekirdek/metin";
import { K, evreOlcegi, type Iskelet, type TurModeli } from "./yaratik";

const GIZLI = 0.0001;

export interface Poz {
  /** Gövdenin dinlenme y'si (kemik konumu). */
  govdeY: number;
  donY: number;
  kirpmaSonu: number;
  sonrakiKirpma: number;
  seyirme: number;
  tohum: number;
}

export function pozKur(m: TurModeli, tohum: number): Poz {
  return { govdeY: m.konumlar[K.govde].y, donY: 0, kirpmaSonu: 0, sonrakiKirpma: 2 + (tohum % 5), seyirme: 0, tohum: (tohum % 1000) / 160 };
}

export function canlandir(h: Hayvan, isk: Iskelet, kap: Group, p: Poz, t: number, simdi: number, dt: number): void {
  const k = isk.kemikler;
  const e = evreOlcegi(h.evre);

  // --- dönüş: yürürken yana, dururken üç çeyrek, konuşurken bize
  const yurur = h.durum === "yuruyor" || h.durum === "kosuyor" || h.durum === "gidiyor";
  let hedef = h.yon * 0.45;
  if (yurur) hedef = h.yon * 1.05;
  else if (h.durum === "konusuyor" || h.durum === "kazandi" || h.durum === "kutluyor" || h.balon) hedef = h.yon * 0.22;
  else if (h.durum === "selam") hedef = h.yon * 0.9;
  if (h.durum === "dans") p.donY += dt * 5.5;
  else {
    // en kısa yoldan dön
    let fark = hedef - p.donY;
    fark = Math.atan2(Math.sin(fark), Math.cos(fark));
    p.donY += fark * Math.min(1, dt * 9);
  }

  const ez = h.ezilme;
  const boy = e.boy * (h.durum === "gidiyor" ? 0.6 + 0.4 * h.gorunur : 1);
  kap.position.set(h.x, h.y, kap.position.z);
  kap.rotation.y = p.donY;
  kap.scale.set(boy / Math.sqrt(ez), boy * ez, boy / Math.sqrt(ez));

  // --- sıfırla
  for (const b of k) {
    b.rotation.set(0, 0, 0);
    b.scale.set(1, 1, 1);
  }
  const govde = k[K.govde];
  govde.position.y = p.govdeY;
  k[K.bas].scale.setScalar(e.bas);

  const ts = t + p.tohum;
  const nefes = Math.sin(ts * 2.2);
  govde.scale.y = 1 + nefes * 0.012;

  // --- yürüyüş
  const kosu = h.durum === "kosuyor";
  const hareket = yurur ? 1 : 0;
  const w = h.adim * Math.PI;
  if (hareket) {
    const genlik = kosu ? 0.95 : 0.65;
    k[K.bacakL].rotation.x = Math.sin(w) * genlik;
    k[K.bacakR].rotation.x = -Math.sin(w) * genlik;
    k[K.kolL].rotation.x = -Math.sin(w) * genlik * 0.8;
    k[K.kolR].rotation.x = Math.sin(w) * genlik * 0.8;
    govde.position.y = p.govdeY + Math.abs(Math.sin(w)) * (kosu ? 0.05 : 0.03);
    govde.rotation.z = Math.sin(w) * 0.05;
    govde.rotation.x = kosu ? 0.16 : 0.05;
    k[K.bas].rotation.x = -govde.rotation.x * 0.6;
  } else {
    k[K.kolL].rotation.z = 0.12 + nefes * 0.03;
    k[K.kolR].rotation.z = -0.12 - nefes * 0.03;
    k[K.bas].rotation.z = Math.sin(ts * 1.3) * 0.045;
  }

  // --- konuşma: ağız oynar, baş hafif sallanır
  let agiz = 0.42;
  if (h.balon) {
    const gecen = simdi - (h.balon.bitis - balonSuresi(h.balon.metin));
    if (gecen < konusmaSuresi(h.balon.metin)) {
      agiz = 0.5 + Math.abs(Math.sin(ts * 15)) * 0.9;
      k[K.bas].rotation.x += Math.sin(ts * 9) * 0.06;
    }
  }

  // --- duruma özgü pozlar
  switch (h.durum) {
    case "uyuyor": {
      govde.position.y = p.govdeY - 0.07;
      k[K.bacakL].rotation.x = k[K.bacakR].rotation.x = -1.35;
      k[K.bas].rotation.x = 0.32 + nefes * 0.03;
      k[K.bas].rotation.z = 0.12;
      k[K.kolL].rotation.x = k[K.kolR].rotation.x = -0.5;
      govde.scale.y = 1 + Math.sin(ts * 1.2) * 0.025;
      agiz = 0.3;
      break;
    }
    case "selam":
      k[K.kolL].rotation.z = 2.3 + Math.sin(ts * 14) * 0.35;
      agiz = 1;
      break;
    case "kazandi":
    case "kutluyor":
      k[K.kolL].rotation.z = 2.6 + Math.sin(ts * 10) * 0.15;
      k[K.kolR].rotation.z = -2.6 - Math.sin(ts * 10) * 0.15;
      agiz = 1.1;
      break;
    case "dans":
      k[K.kolL].rotation.z = 1.4 + Math.sin(ts * 8) * 1.1;
      k[K.kolR].rotation.z = -1.4 + Math.sin(ts * 8) * 1.1;
      govde.rotation.z = Math.sin(ts * 8) * 0.18;
      k[K.bas].rotation.z = -Math.sin(ts * 8) * 0.15;
      govde.position.y = p.govdeY + Math.abs(Math.sin(ts * 8)) * 0.04;
      agiz = 0.9;
      break;
    case "sersem":
      k[K.bas].rotation.z = Math.sin(ts * 6) * 0.22;
      k[K.bas].rotation.x = Math.cos(ts * 6) * 0.12;
      govde.rotation.z = Math.sin(ts * 3) * 0.08;
      agiz = 0.6;
      break;
    case "iniyor":
      k[K.kolL].rotation.z = 2.4 + Math.sin(ts * 6) * 0.2;
      k[K.kolR].rotation.z = -2.4 - Math.sin(ts * 6) * 0.2;
      k[K.bacakL].rotation.x = Math.sin(ts * 7) * 0.25;
      k[K.bacakR].rotation.x = -Math.sin(ts * 7) * 0.25;
      agiz = 0.9;
      break;
  }

  // --- kulak seyirmesi, kuyruk, hortum
  if (t > p.seyirme) p.seyirme = t + 2 + ((p.tohum * 7.3 + t) % 4);
  const seyir = p.seyirme - t > 3.6 ? Math.sin((p.seyirme - t) * 40) * 0.25 : 0;
  k[K.kulakL].rotation.z = Math.sin(ts * 2.6) * 0.05 + seyir;
  k[K.kulakR].rotation.z = -Math.sin(ts * 2.6 + 1) * 0.05;
  const mutlu = h.ifade === "mutlu" || h.durum === "selam";
  k[K.kuyruk].rotation.y = Math.sin(ts * (mutlu ? 13 : yurur ? 7 : 2.5)) * (mutlu ? 0.7 : 0.35);
  k[K.kuyruk].rotation.x = Math.sin(ts * 1.7) * 0.08;
  k[K.hortum].rotation.x = Math.sin(ts * 2.1) * 0.18 - (h.durum === "selam" || h.durum === "kutluyor" ? 0.9 : 0);

  // --- gözler: ifade + göz kırpma
  if (t > p.sonrakiKirpma) {
    p.kirpmaSonu = t + 0.12;
    p.sonrakiKirpma = t + 2.2 + ((p.tohum * 13.7 + t * 3.1) % 3.5);
  }
  let goz: number = K.gozAcik;
  if (h.ifade === "kapali") goz = K.gozKapali;
  else if (h.ifade === "mutlu") goz = K.gozMutlu;
  else if (h.ifade === "sersem") goz = K.gozSersem;
  else if (t < p.kirpmaSonu) goz = K.gozKapali;
  for (const g of [K.gozAcik, K.gozKapali, K.gozMutlu, K.gozSersem]) gizle(k[g], g !== goz);
  k[K.agiz].scale.set(1, agiz, 1);
  gizle(k[K.tac], h.tacSonu <= simdi);
}

function gizle(b: Bone, gizli: boolean): void {
  if (gizli) b.scale.setScalar(GIZLI);
}
