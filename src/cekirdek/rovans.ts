// Rövanş (kullanıcı 2026-12-31): mozaik_panda'yı kapışmada yenen, kazandığına sevinemeden iki posta dayak yer.
//   1. posta: ayaklarından tutup yerden yere vurur (üç vuruş). Ellerini çırpıp gider… sonra geri döner.
//   2. posta: başının üstünde pervane gibi çevirip fırlatır, havada takla atıp üstüne oturur, tacı alır, lafını söyler.
//
// Yazı-turaya dokunulmaz: rövanş yalnız mozaik_panda KAYBEDİNCE başlar. Rızayla başlamış kapışmanın devamıdır (iki taraf
// da kabul etti), sahnedeki başka hiçbir hayvanı etkilemez. Bu dosya yalnız zaman çizelgesi ve konumdur; poz canlandir.ts'de.

import { balonSuresi, sade } from "./metin";
import { evreOlcegi } from "./olcek";
import type { Beden, Durum, Efekt, Hayvan } from "./tipler";

/**
 * Rövanşı alan kişi: görünen adı birebir (yalnız harf boyu ve YouTube'un baştaki «@»i fark etmez). Bütün platformlarda ve
 * bütün kanallarda aynı ad (kullanıcının kararı).
 */
const ROVANSCI = "mozaik_panda";

export function rovansciMi(ad: string): boolean {
  return sade(ad).trim().replace(/^@/, "") === ROVANSCI;
}

/**
 * Üstüne otururken söylediği laflar («{ad}»: yenilenin adı). Yalnız kullanıcının onayladıkları girer; liste boşsa balon
 * çıkmaz.
 */
export const ROVANS_SOZLERI: readonly string[] = [
  "Tutmayın küçük enişteyi, salıverin gitsin.", // Tosun Paşa
  "{ad}, sana çay yok!", // Çiçek Abbas'taki «Şakir'e çay yok»tan
  "Birincisi kazandığın içindi, ikincisi sevindiğin için.",
  "Figüran dediğin başrolü dövmez, {ad}.",
  "Doktor bey yaşar dedi, ama bir daha kapışamazmış.",
  "Dublörün yok muydu be {ad}?",
  "Yazı da benim, tura da benim!",
];

/** Sahnenin koreografiye verdikleri (Dunya). */
export interface RovansSahnesi {
  efekt(e: Efekt): void;
  durum(h: Hayvan, d: Durum, sure: number): void;
  sinirla(x: number, kenar: number): number;
  /** Tacı tak (süresini sahne bilir). */
  tacTak(h: Hayvan): void;
  /** Balonu aç. */
  soyle(h: Hayvan, metin: string): void;
}

// Zaman çizelgesi (sn, kapışmanın bitişinden).
const KIZ = 1.3;                       // sersemliği geçti, burnundan soluyor
const HUCUM = 2.3;
const TUT = 2.65;
const SAVUR = 2.9;                     // yerden yere: VURUS kez
const VURUS = 3;
const VURUS_SN = 0.6;                  // bir vuruş (savuruş + yerde kısa bekleyiş)
const SAVURUS_SN = 0.46;
const BIRAK = SAVUR + VURUS * VURUS_SN; // 4.7: bırakır, ellerini çırpar
const UZAKLAS = BIRAK + 0.75;
const KALK = BIRAK + 0.85;             // rakip sallanarak kalkar
const DUR = UZAKLAS + 0.55;
const GERI_DON = DUR + 0.25;           // «bir dakika…»
const HUCUM2 = GERI_DON + 0.45;
const TUT2 = HUCUM2 + 0.32;
const PERVANE = TUT2 + 0.3;
const FIRLAT = PERVANE + 1.2;
const DUS = FIRLAT + 0.85;
const ATLA = DUS + 0.45;
const OTUR = ATLA + 0.8;
const TAC_UCAR = OTUR + 0.45;
const TAC_VARIR = TAC_UCAR + 0.6;
const LAF = OTUR + 0.8;
const KALKIS_SN = 0.35;
const SEKME_SN = 0.45;

const YARIM = Math.PI / 2;
const TUR = Math.PI * 2;
/** Gövdenin ortası (boyun oranı) ve yatarken yerden yüksekliği. */
const ORTA = 0.45;
const YATIK = 0.24;

const kis = (v: number) => Math.min(1, Math.max(0, v));
const ara = (a: number, b: number, u: number) => a + (b - a) * u;
const yumusak = (u: number) => u * u * (3 - 2 * u);
const yeniBeden = (): Beden => ({ egim: 0, donus: null, tutus: null, savrulma: 0, otur: false, adKay: 0 });

export class Rovans {
  private t = 0;
  /** Pandadan rakibe yön: birinci postada, ikincide tersi. */
  private readonly s: 1 | -1;
  private readonly bas: { p: number; r: number };
  /** Birinci postada pandanın yeri; uzaklaştığı yer; ikinci postada yeri; rakibin düştüğü yer (gövde ortası). */
  private readonly x1: number;
  private readonly xUzak: number;
  private readonly x2: number;
  private readonly xDus: number;
  private readonly firlatYonu: 1 | -1;
  private readonly xSon: number;
  /** Üstünde oturduğu sürenin sonu. */
  private readonly inis: number;

  constructor(
    readonly panda: Hayvan,
    readonly rakip: Hayvan,
    private readonly sahne: RovansSahnesi,
    private readonly laf: string | null,
  ) {
    const { sinirla } = sahne;
    this.s = rakip.x >= panda.x ? 1 : -1;
    this.bas = { p: panda.x, r: rakip.x };
    this.x1 = sinirla(rakip.x - this.s * 0.42, 1.5);
    this.xUzak = sinirla(this.x1 + this.s * 1, 0.6);
    const yatan = this.x1 - this.s * this.kol; // üçüncü vuruşta rakibin ayakları burada
    this.x2 = sinirla(yatan + this.s * 0.36, 0.9);
    const hedef = this.x2 - this.s * 1.45;
    this.firlatYonu = (sinirla(hedef, 0.9) === hedef ? -this.s : this.s) as 1 | -1;
    this.xDus = sinirla(this.x2 + this.firlatYonu * 1.45, 0.9);
    this.xSon = sinirla(this.xDus - this.firlatYonu * 1.35, 0.6);
    this.inis = LAF + (laf ? balonSuresi(laf) : 1.6);
    panda.beden = yeniBeden();
    rakip.beden = yeniBeden();
    rakip.esKisi = panda.kisi; // çizici derinliği buna göre eşitler
  }

  /** Tuttuğu el gövdesinden bu kadar uzakta. */
  private get kol(): number {
    return 0.34 * this.boyP;
  }
  private get boyP(): number {
    return evreOlcegi(this.panda.evre).boy;
  }
  private get boyR(): number {
    return evreOlcegi(this.rakip.evre).boy;
  }

  icinde(kisi: string): boolean {
    return this.panda.kisi === kisi || this.rakip.kisi === kisi;
  }

  /** Yarıda kaldı ya da bitti: ikisi de sıradan bedenine döner (havadaysa yerçekimi indirir). */
  birak(): void {
    for (const h of [this.panda, this.rakip]) {
      h.beden = null;
      h.esKisi = null;
      h.vy = 0;
    }
  }

  /** Bir adım ilerler. Bitince false. Konumlar zamanın saf işlevi: kare hızı düşse de çizelge bozulmaz. */
  adim(dt: number): boolean {
    const once = this.t;
    const t = (this.t += dt);
    const an = (z: number) => once < z && t >= z;
    if (t < SAVUR) this.hazirlan(t, dt, an);
    else if (t < BIRAK) this.yerdenYere(t);
    else if (t < PERVANE) this.gitGel(t, an);
    else if (t < ATLA) this.pervane(t, an);
    else this.ustuneOtur(t, an);
    this.adlariAyir(t);
    this.sesler(once, t, an);
    if (t < this.inis + SEKME_SN + KALKIS_SN) return true;
    const { panda, rakip } = this;
    this.birak();
    panda.y = rakip.y = 0;
    this.sahne.durum(panda, "kazandi", 2);
    this.sahne.durum(rakip, "sersem", 2.4);
    return false;
  }

  // ------------------------------------------------------------------------------------------------ birinci posta

  private hazirlan(t: number, dt: number, an: (z: number) => boolean): void {
    const { panda: p, rakip: r, sahne, s } = this;
    if (t < HUCUM) {
      if (an(KIZ)) {
        p.yon = s;
        sahne.durum(p, "kizgin", 9);
      }
      // Rakip olacaklardan habersiz sevinir; hücumdan önce yere iner.
      if (t < HUCUM - 0.6 && r.y <= 0 && r.vy <= 0) r.vy = 4.4;
      return;
    }
    if (an(HUCUM)) {
      sahne.durum(p, "kosuyor", 9);
      sahne.durum(r, "duruyor", 9); // döndü, gördü, geç kaldı
      p.y = p.vy = 0;
      r.yon = -s as 1 | -1;
    }
    const u = kis((t - HUCUM) / (TUT - HUCUM));
    const yeni = ara(this.bas.p, this.x1, u);
    p.adim += Math.abs(yeni - p.x) * 2.4 + dt * 2;
    p.x = yeni;
    const ayakta = this.x1 + s * 0.42;
    r.x = ara(this.bas.r, ayakta, u);
    if (t < TUT) return;
    this.tutusBasla(TUT, an);
    const k = kis((t - TUT) / (SAVUR - TUT)) ** 2;
    p.beden!.tutus = s * YARIM;
    r.x = ara(ayakta, this.x1 + s * this.kol, k);
    r.y = YATIK * this.boyR * k;
    r.beden!.egim = -s * YARIM * k;
  }

  private tutusBasla(z: number, an: (z: number) => boolean): void {
    if (!an(z)) return;
    const { panda: p, rakip: r, sahne } = this;
    p.y = p.vy = r.y = r.vy = 0;
    sahne.durum(p, "dovuyor", 99);
    sahne.durum(r, "savruluyor", 99);
    r.beden!.savrulma = 1;
  }

  /** Rakip ayaklarından tutulu: aci başın üstünde 0, sağda +90°. */
  private savur(aci: number): void {
    const { panda: p, rakip: r } = this;
    p.beden!.tutus = aci;
    r.x = p.x + Math.sin(aci) * this.kol;
    r.y = YATIK * this.boyR + Math.max(0, Math.cos(aci)) * 0.86 * this.boyP + p.y;
    r.beden!.egim = -aci;
  }

  private yerdenYere(t: number): void {
    const { panda: p, rakip: r } = this;
    const k = Math.min(VURUS - 1, Math.floor((t - SAVUR) / VURUS_SN));
    const v = t - SAVUR - k * VURUS_SN;
    const u = kis(v / SAVURUS_SN);
    const yan = this.s * (k % 2 ? -1 : 1);
    p.x = this.x1;
    p.y = Math.sin(Math.PI * u) * 0.14; // savururken hafifçe havalanır: ağırlığını verir
    this.savur(yan * YARIM * (1 - 2 * u ** 2.2)); // hızlanarak yere
    if (u >= 1) r.y += Math.sin(Math.PI * kis((v - SAVURUS_SN) / (VURUS_SN - SAVURUS_SN))) * 0.09;
  }

  // ------------------------------------------------------------------------------------------------ gider, geri döner

  private gitGel(t: number, an: (z: number) => boolean): void {
    const { panda: p, rakip: r, sahne, s } = this;
    const yatan = this.x1 - s * this.kol;
    if (an(BIRAK)) {
      p.y = 0;
      p.beden!.tutus = null;
      r.beden!.savrulma = 0;
      sahne.durum(p, "alkis", 9); // ellerinin tozunu çırpar
    }
    if (an(UZAKLAS)) sahne.durum(p, "yuruyor", 9);
    if (an(DUR)) sahne.durum(p, "duruyor", 9);
    if (an(GERI_DON)) {
      p.yon = -s as 1 | -1;
      sahne.durum(p, "kizgin", 9);
    }
    if (an(HUCUM2)) sahne.durum(p, "kosuyor", 9);

    const once = p.x;
    if (t < UZAKLAS) p.x = this.x1;
    else if (t < HUCUM2) {
      if (t < GERI_DON) p.yon = s;
      p.x = ara(this.x1, this.xUzak, kis((t - UZAKLAS) / (DUR - UZAKLAS)));
    } else p.x = ara(this.xUzak, this.x2, kis((t - HUCUM2) / (TUT2 - HUCUM2)));
    p.adim += Math.abs(p.x - once) * 2.4;

    // Rakip: yatar, sonra sallanarak kalkar.
    if (t < TUT2) {
      const k = yumusak(kis((t - KALK) / KALKIS_SN));
      r.x = yatan;
      r.y = YATIK * this.boyR * (1 - k);
      r.beden!.egim = s * YARIM * (1 - k);
      if (an(KALK + KALKIS_SN)) sahne.durum(r, "sersem", 9);
      return;
    }
    // İkinci tutuş: başının üstüne kaldırır (yatay).
    this.tutusBasla(TUT2, an);
    const k = yumusak(kis((t - TUT2) / (PERVANE - TUT2)));
    p.x = this.x2;
    p.beden!.tutus = ara(-s * YARIM, 0, k);
    r.beden!.egim = s * YARIM * k;
    r.x = ara(yatan, this.x2 + s * ORTA * this.boyR, k);
    r.y = this.ustte * k;
  }

  /** Başının üstünde yatay tutulan rakibin yüksekliği. */
  private get ustte(): number {
    return 1.0 * this.boyP + 0.16 * this.boyR;
  }

  // ------------------------------------------------------------------------------------------------ ikinci posta

  private pervane(t: number, an: (z: number) => boolean): void {
    const { panda: p, rakip: r, sahne, s, firlatYonu: f } = this;
    const orta = ORTA * this.boyR;
    if (t < FIRLAT) {
      // Baş aşağı değil, yatay: ikisi birlikte dikey eksende iki tur, gitgide hızlanarak.
      const donus = TUR * 2 * kis((t - PERVANE) / (FIRLAT - PERVANE)) ** 1.6;
      p.beden!.donus = r.beden!.donus = donus;
      p.beden!.tutus = 0;
      r.beden!.egim = s * YARIM;
      r.x = this.x2 + s * orta * Math.cos(donus);
      r.y = this.ustte;
      return;
    }
    if (an(FIRLAT)) {
      p.beden!.donus = r.beden!.donus = null;
      p.yon = f;
      p.ezilme = 1.2;
    }
    if (an(DUS)) {
      p.beden!.tutus = null;
      r.beden!.savrulma = 0;
      sahne.durum(p, "guluyor", 9);
    }
    const u = kis((t - FIRLAT) / (DUS - FIRLAT));
    const son = -f * YARIM;
    // Havada kendi ortasının çevresinde döner, başı fırlatıldığı yöne gelerek düşer.
    const basi = s * YARIM;
    const egim = ara(basi, son - f * TUR * (f === s ? 1 : 2), u);
    const yer = YATIK * this.boyR;
    let cy = ara(this.ustte, yer, u) + 4 * 0.95 * u * (1 - u);
    if (u >= 1) cy = yer + Math.abs(Math.sin(Math.PI * kis((t - DUS) / 0.26))) * 0.22;
    this.ortadan(r, ara(this.x2, this.xDus, u), cy, u >= 1 ? son : egim, this.boyR);
  }

  /** Hayvanı gövde ortası (cx, cy) olacak biçimde yatırır (konum ayaktan tutulur). */
  private ortadan(h: Hayvan, cx: number, cy: number, egim: number, boy: number): void {
    h.beden!.egim = egim;
    h.x = cx + Math.sin(egim) * ORTA * boy;
    h.y = cy - Math.cos(egim) * ORTA * boy;
  }

  private ustuneOtur(t: number, an: (z: number) => boolean): void {
    const { panda: p, rakip: r, sahne, firlatYonu: f } = this;
    const yer = YATIK * this.boyR;
    const koltuk = yer * 1.35;
    const ortaP = ORTA * this.boyP;
    if (an(ATLA)) {
      sahne.durum(p, "dovuyor", 99);
      p.beden!.tutus = 0;
      p.y = p.vy = 0;
    }
    if (t < OTUR) {
      const u = kis((t - ATLA) / (OTUR - ATLA));
      const cy = ortaP + koltuk * u + 4 * 1.25 * u * (1 - u);
      this.ortadan(p, ara(this.x2, this.xDus, u), cy, -f * TUR * yumusak(u), this.boyP); // havada bir takla
      this.ortadan(r, this.xDus, yer, -f * YARIM, this.boyR);
      return;
    }
    if (an(OTUR)) {
      p.beden!.tutus = null;
      p.beden!.egim = 0;
      p.beden!.otur = true;
      p.ifade = "mutlu";
      p.ezilme = 0.6;
      r.ezilme = 2;
    }
    if (an(TAC_UCAR)) {
      r.tacSonu = 0;
      sahne.efekt({ tip: "tac", x1: this.xDus + f * ORTA * this.boyR, y1: 0.35, x2: this.xDus, y2: koltuk + this.boyP });
    }
    if (an(TAC_VARIR)) {
      sahne.tacTak(p);
      sahne.efekt({ tip: "parilti", x: p.x, y: koltuk + this.boyP });
    }
    if (an(LAF) && this.laf) sahne.soyle(p, this.laf);

    if (t < this.inis) {
      p.x = this.xDus;
      p.y = koltuk;
      r.ezilme = Math.max(r.ezilme, 1.4); // altında yassı kalır
      this.ortadan(r, this.xDus, yer * 0.85, -f * YARIM, this.boyR);
      return;
    }
    // Üstünden hoplayıp iner; rakip kalkar.
    if (an(this.inis)) p.beden!.otur = false;
    const u = kis((t - this.inis) / SEKME_SN);
    p.x = ara(this.xDus, this.xSon, u);
    p.y = koltuk * (1 - u) + 4 * 0.5 * u * (1 - u);
    if (an(this.inis + SEKME_SN)) p.ezilme = 0.8;
    const k = yumusak(kis((t - this.inis - SEKME_SN) / KALKIS_SN));
    r.beden!.egim = -f * YARIM * (1 - k);
    r.x = this.xDus - f * ORTA * this.boyR;
    r.y = yer * (1 - k);
  }

  /** Üst üsteyken adlar iki yana açılır: başının üstünde taşırken ve üstünde otururken (yenileninki başının altına). */
  private adlariAyir(t: number): void {
    const tasi = Math.min(kis((t - TUT2) / 0.25), 1 - kis((t - FIRLAT) / 0.3));
    const otur = Math.min(kis((t - OTUR) / 0.3), 1 - kis((t - this.inis) / 0.3));
    this.panda.beden!.adKay = this.s * 0.45 * tasi - this.firlatYonu * 0.15 * otur;
    this.rakip.beden!.adKay = -this.s * 0.45 * tasi + this.firlatYonu * 0.8 * otur;
  }

  // ------------------------------------------------------------------------------------------------ efektler

  /** Yazı, toz ve yıldızlar: parçacık havuzu sınırlı, her vuruşta az ve öz. */
  private sesler(once: number, t: number, an: (z: number) => boolean): void {
    const { panda: p, rakip: r, sahne, s } = this;
    const vur = (x: number, metin: string) => {
      sahne.efekt({ tip: "toz", x });
      sahne.efekt({ tip: "pat", x, metin });
    };
    if (an(KIZ) || an(KIZ + 0.5) || an(GERI_DON)) sahne.efekt({ tip: "buhar", x: p.x });
    if (an(TUT)) sahne.efekt({ tip: "pat", x: r.x, metin: "HOP!" });
    for (let k = 0; k < VURUS; k++) {
      if (!an(SAVUR + k * VURUS_SN + SAVURUS_SN)) continue;
      r.ezilme = 1.6;
      p.ezilme = 0.82;
      vur(this.x1 - s * (k % 2 ? -1 : 1) * (this.kol + ORTA * this.boyR), ["PAT!", "KÜT!", "ÇAT!"][k % 3]);
    }
    if (an(PERVANE + 0.35)) sahne.efekt({ tip: "pat", x: p.x, metin: "VINNN!" });
    if (an(DUS)) {
      r.ezilme = 1.5;
      vur(this.xDus, "GÜM!");
    }
    if (an(OTUR)) {
      vur(this.xDus, "GÜÜÜM!");
      sahne.efekt({ tip: "yildiz", x: this.xDus + this.firlatYonu * 0.5, y: 0.8 });
    }
    // Sersemlik yıldızları: yerde yatarken ve sallanırken.
    const yatiyor = (t > BIRAK && t < TUT2) || (t > OTUR + 0.5 && t < this.inis);
    if (yatiyor && Math.floor(t / 1.1) !== Math.floor(once / 1.1)) {
      sahne.efekt({ tip: "yildiz", x: r.x - Math.sin(r.beden!.egim) * 0.8 * this.boyR, y: r.beden!.egim ? 0.7 : 1.3 });
    }
  }
}
