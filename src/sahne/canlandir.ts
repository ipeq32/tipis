// Kemik canlandırması: simülasyon durumundan (Hayvan) her karede poz. Hiç kayıtlı animasyon yok; hepsi birkaç sinüs.
// Ucuz: hayvan başına ~17 kemik, birkaç trigonometrik çağrı.

import type { Bone, Group } from "three";
import type { Hayvan } from "../cekirdek/tipler";
import { konusmaSuresi } from "../cekirdek/dunya";
import { balonSuresi } from "../cekirdek/metin";
import { evreOlcegi } from "../cekirdek/olcek";
import { K, type Iskelet, type TurModeli } from "./yaratik";

const GIZLI = 0.0001;
/** Bu tepkilerde hayvan yüzünü bize döner. */
const BIZE: ReadonlySet<string> = new Set(["guluyor", "mutlu", "uzgun", "alkis", "el", "esniyor", "kizgin"]);

export interface Poz {
  /** Gövdenin dinlenme y'si (kemik konumu). */
  govdeY: number;
  donY: number;
  kirpmaSonu: number;
  sonrakiKirpma: number;
  seyirme: number;
  tohum: number;
  /** Hayvanın şeritteki derinliği (takla sırasında gövde merkezi bunun üstünde kalır). */
  z: number;
  /** Geçerli bir atkı takılı mı (çizici denetler; değilse atkı kemiği gizlenir). */
  atkili: boolean;
}

export function pozKur(m: TurModeli, tohum: number): Poz {
  return { govdeY: m.konumlar[K.govde].y, donY: 0, kirpmaSonu: 0, sonrakiKirpma: 2 + (tohum % 5), seyirme: 0, tohum: (tohum % 1000) / 160, z: 0, atkili: false };
}

export function canlandir(h: Hayvan, isk: Iskelet, kap: Group, p: Poz, t: number, simdi: number, dt: number): void {
  const k = isk.kemikler;
  const e = evreOlcegi(h.evre);

  // --- dönüş: yürürken yana, dururken üç çeyrek, konuşurken bize
  const yurur = h.durum === "yuruyor" || h.durum === "kosuyor" || h.durum === "gidiyor";
  let hedef = h.yon * 0.45;
  if (yurur) hedef = h.yon * 1.05;
  else if (h.durum === "konusuyor" || h.durum === "kazandi" || h.durum === "kutluyor" || h.balon || BIZE.has(h.durum)) hedef = h.yon * 0.22;
  else if (h.durum === "selam" || h.durum === "beslik") hedef = h.yon * 0.9;
  else if (h.durum === "savruluyor") hedef = 0; // yüzü hep bize: olan biteni görelim
  else if (h.durum === "dovuyor") hedef = h.beden?.otur ? 0 : h.yon * 0.15;
  if (h.durum === "dans") p.donY += dt * 5.5;
  else if (h.beden && h.beden.donus !== null) p.donY = h.beden.donus;
  else {
    // en kısa yoldan dön
    let fark = hedef - p.donY;
    fark = Math.atan2(Math.sin(fark), Math.cos(fark));
    p.donY += fark * Math.min(1, dt * 9);
  }

  const ez = h.ezilme;
  const boy = e.boy * (h.durum === "gidiyor" ? 0.6 + 0.4 * h.gorunur : 1);
  kap.position.set(h.x, h.y, p.z);
  kap.rotation.y = p.donY;
  kap.rotation.x = 0;
  kap.rotation.z = h.beden?.egim ?? 0;
  kap.scale.set(boy / Math.sqrt(ez), boy * ez, boy / Math.sqrt(ez));
  if (h.durum === "takla") {
    // Öne doğru bir tur (kemik sırası YXZ: önce yana dön, sonra kendi yan ekseninde takla). Ayaklar gövde merkezinin
    // çevresinde döner, merkez yerinde kalır.
    const a = Math.min(1, Math.max(0, (simdi - h.durumBasi) / 0.8)) * Math.PI * 2;
    const c = 0.45 * boy;
    kap.rotation.x = a;
    kap.position.set(h.x - c * Math.sin(a) * Math.sin(p.donY), h.y + c - c * Math.cos(a), p.z - c * Math.sin(a) * Math.cos(p.donY));
  }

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
  let kulakDus = 0;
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
    case "guluyor":
      govde.position.y = p.govdeY + Math.abs(Math.sin(ts * 18)) * 0.035;
      k[K.bas].rotation.x = -0.28 + Math.sin(ts * 18) * 0.05;
      k[K.kolL].rotation.x = k[K.kolR].rotation.x = -0.7;
      k[K.kolL].rotation.z = 0.5;
      k[K.kolR].rotation.z = -0.5;
      agiz = 1.15;
      break;
    case "mutlu":
      govde.rotation.z = Math.sin(ts * 5) * 0.08;
      k[K.bas].rotation.z = Math.sin(ts * 5 + 0.6) * 0.12;
      agiz = 0.8;
      break;
    case "uzgun":
      govde.position.y = p.govdeY - 0.03;
      k[K.bas].rotation.x = 0.38;
      k[K.kolL].rotation.z = 0.04;
      k[K.kolR].rotation.z = -0.04;
      kulakDus = 0.5;
      agiz = 0.25;
      break;
    case "alkis": {
      const c = Math.abs(Math.sin(ts * 11));
      k[K.kolL].rotation.x = k[K.kolR].rotation.x = -1.25;
      k[K.kolL].rotation.z = -0.1 + c * 0.55;
      k[K.kolR].rotation.z = 0.1 - c * 0.55;
      agiz = 0.9;
      break;
    }
    case "el":
      k[K.kolR].rotation.z = -2.3 - Math.sin(ts * 14) * 0.35;
      agiz = 0.9;
      break;
    case "esniyor": {
      const e2 = Math.sin(Math.min(1, (simdi - h.durumBasi) / 1.8) * Math.PI);
      k[K.kolL].rotation.z = 0.12 + e2 * 2.4;
      k[K.kolR].rotation.z = -0.12 - e2 * 2.4;
      k[K.bas].rotation.x = -0.35 * e2;
      govde.scale.y = 1 + e2 * 0.05;
      agiz = 0.4 + e2 * 1.4;
      break;
    }
    case "kizgin":
      k[K.bacakL].rotation.x = -Math.max(0, Math.sin(ts * 16)) * 0.6;
      k[K.bacakR].rotation.x = -Math.max(0, -Math.sin(ts * 16)) * 0.6;
      govde.rotation.z = Math.sin(ts * 32) * 0.04;
      k[K.kolL].rotation.z = -0.25;
      k[K.kolR].rotation.z = 0.25;
      k[K.bas].rotation.x = 0.15;
      agiz = 0.55;
      break;
    case "takla":
      k[K.kolL].rotation.z = 1.2;
      k[K.kolR].rotation.z = -1.2;
      k[K.bacakL].rotation.x = k[K.bacakR].rotation.x = -0.9;
      agiz = 1;
      break;
    case "beslik":
      k[K.kolL].rotation.z = 2.9;
      k[K.kolR].rotation.z = -2.9;
      agiz = 1.1;
      break;
    case "dovuyor": {
      const b = h.beden;
      if (b?.otur) {
        govde.position.y = p.govdeY - 0.07;
        k[K.bacakL].rotation.x = k[K.bacakR].rotation.x = -1.35;
        k[K.kolL].rotation.z = 0.55; // eller belde
        k[K.kolR].rotation.z = -0.55;
        break;
      }
      if (b && b.tutus !== null) {
        // İki kol da tuttuğu yöne uzanır; uzaktaki kol başın üstünden geçer. Gövde savurduğu yana yatar.
        const a = Math.PI - b.tutus;
        k[K.kolL].rotation.z = Math.min(3.5, Math.max(0.4, a));
        k[K.kolR].rotation.z = Math.max(-3.5, Math.min(-0.4, a - Math.PI * 2));
        k[K.kolL].rotation.x = k[K.kolR].rotation.x = -0.25;
        govde.rotation.z = -Math.sin(b.tutus) * 0.28;
        k[K.bas].rotation.z = -Math.sin(b.tutus) * 0.1;
      }
      agiz = 1;
      break;
    }
    case "savruluyor": {
      const g = h.beden?.savrulma ?? 0;
      k[K.kolL].rotation.z = 1.5 + g * (0.9 + Math.sin(ts * 21) * 0.5);
      k[K.kolR].rotation.z = -1.5 - g * (0.9 + Math.sin(ts * 19 + 1) * 0.5);
      k[K.bacakL].rotation.x = g * Math.sin(ts * 23) * 0.5 - 0.15;
      k[K.bacakR].rotation.x = -g * Math.sin(ts * 23) * 0.5 - 0.15;
      k[K.bas].rotation.z = g * Math.sin(ts * 17) * 0.15;
      kulakDus = 0.4;
      agiz = 0.5 + g * 0.9;
      break;
    }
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
  k[K.kulakL].rotation.z = Math.sin(ts * 2.6) * 0.05 + seyir + kulakDus;
  k[K.kulakR].rotation.z = -Math.sin(ts * 2.6 + 1) * 0.05 - kulakDus;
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
  gizle(k[K.atki], !p.atkili);
}

function gizle(b: Bone, gizli: boolean): void {
  if (gizli) b.scale.setScalar(GIZLI);
}
