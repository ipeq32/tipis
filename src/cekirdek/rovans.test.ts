// Rövanş: mozaik_panda'yı kapışmada yenen iki posta dayak yer, tacı pandaya kaptırır.

import { describe, expect, it } from "vitest";
import { Dunya } from "./dunya";
import { ROVANS_SOZLERI, rovansciMi } from "./rovans";
import { BALON_EN_COK } from "./metin";
import type { Efekt, Evre, KaynakOlayi } from "./tipler";

let n = 0;
const bilgi = (kisi: string, evre: Evre = 3): KaynakOlayi => ({ tip: "hayvan", bilgi: { kisi, tur: "panda", evre, solgun: false } });
const soz = (kisi: string, ad: string, metin: string): KaynakOlayi => ({ tip: "mesaj", id: `r${++n}`, kisi, ad, metin, hedefKisi: null });
const ilerle = (d: Dunya, sn: number, dt = 1 / 30): Efekt[] => {
  const e: Efekt[] = [];
  for (let i = 0; i < Math.round(sn / dt); i++) {
    d.adim(dt);
    e.push(...d.efektleriAl());
  }
  return e;
};

/** Panda («p») ile rakip («r») kapışır; kazanan: kim. Kapışma biter bitmez döner. */
function kapistir(kazanan: "p" | "r", o: { sozler?: string[]; ayar?: object; baskalari?: string[]; ad?: string } = {}): Dunya {
  const d = new Dunya(o.ayar ?? {}, () => (kazanan === "p" ? 0.2 : 0.9), undefined, o.sozler ?? []);
  const adlar: Record<string, string> = { p: o.ad ?? "Mozaik_Panda", r: "Mert" };
  for (const k of ["p", "r", ...(o.baskalari ?? [])]) {
    d.olay(bilgi(k));
    d.olay(soz(k, adlar[k] ?? k, "."));
  }
  ilerle(d, 5);
  d.hayvanlar.get("p")!.x = 8;
  d.hayvanlar.get("r")!.x = 10;
  d.olay(soz("p", adlar.p, "!kapış"));
  d.olay(soz("r", adlar.r, "!kabul"));
  for (let i = 0; i < 600 && (d.kapismalar.length || i < 5); i++) d.adim(1 / 30);
  d.efektleriAl();
  return d;
}
const P = (d: Dunya) => d.hayvanlar.get("p")!;
const R = (d: Dunya) => d.hayvanlar.get("r")!;

describe("rövanş", () => {
  it("kişi adından tanınır: yalnız harf boyu ve baştaki «@» fark etmez; benzeyen adlar tutmaz", () => {
    for (const ad of ["mozaik_panda", "Mozaik_Panda", "MOZAIK_PANDA", "MOZAİK_PANDA", "@mozaik_panda"]) expect(rovansciMi(ad)).toBe(true);
    for (const ad of ["panda", "mozaik", "mozaikpanda", "mozaik panda", "mozaik__panda", "_mozaik_panda", "mozaik_panda2", ""]) expect(rovansciMi(ad)).toBe(false);
  });

  it("pandayı yenen iki posta dayak yer: yerden yere üç vuruş, fırlatma, üstüne oturma; taç pandaya geçer", () => {
    const d = kapistir("r");
    expect(R(d).tacSonu).toBeGreaterThan(d.simdi); // yazı-turayı rakip kazandı
    expect(P(d).beden).not.toBeNull();
    const patlar = ilerle(d, 25).flatMap((e) => (e.tip === "pat" ? [e.metin] : []));
    expect(patlar).toEqual(["HOP!", "PAT!", "KÜT!", "ÇAT!", "VINNN!", "GÜM!", "GÜÜÜM!"]);
    expect(R(d).tacSonu).toBe(0);
    expect(P(d).tacSonu).toBeGreaterThan(d.simdi);
    for (const h of [P(d), R(d)]) {
      expect(h.beden).toBeNull();
      expect(h.esKisi).toBeNull();
      expect(h.y).toBeLessThan(1.5);
      expect(["dovuyor", "savruluyor"]).not.toContain(h.durum);
    }
    ilerle(d, 5);
    d.olay(soz("r", "Mert", "!dans")); // ikisi de sıradan hayatına döner
    expect(R(d).durum).toBe("dans");
  });

  it("panda kazanırsa ya da kapışanlar başkasıysa rövanş yok", () => {
    const kazandi = kapistir("p");
    expect(P(kazandi).tacSonu).toBeGreaterThan(kazandi.simdi);
    expect(P(kazandi).beden).toBeNull();
    const baskasi = kapistir("r", { ad: "Ayşe" });
    expect(R(baskasi).tacSonu).toBeGreaterThan(baskasi.simdi);
    ilerle(baskasi, 20);
    expect(R(baskasi).tacSonu).toBeGreaterThan(baskasi.simdi); // taç kazananda kalır
  });

  it("lafını üstüne otururken söyler, «{ad}» yenilenin adı olur; liste boşsa balon yok", () => {
    const d = kapistir("r", { sozler: ["deneme {ad}"] });
    P(d).balon = null;
    let gorulen: string | null = null;
    let oturuyordu = false;
    for (let i = 0; i < 25 * 30; i++) {
      d.adim(1 / 30);
      const b = P(d).balon;
      if (b && !gorulen) {
        gorulen = b.metin;
        oturuyordu = P(d).beden?.otur ?? false;
      }
    }
    expect(gorulen).toBe("deneme Mert");
    expect(oturuyordu).toBe(true);

    const bos = kapistir("r");
    P(bos).balon = null;
    for (let i = 0; i < 25 * 30; i++) {
      bos.adim(1 / 30);
      expect(P(bos).balon).toBeNull();
    }
  });

  it("onaylı laflar balona sığar, hepsi sırası gelince çıkar, art arda aynısı gelmez", () => {
    let r = 0;
    const d = new Dunya({}, () => (r = (r + 0.37) % 1));
    const sec = () => (d as unknown as { lafSec(): string }).lafSec();
    const cikan = Array.from({ length: 60 }, sec);
    expect(new Set(cikan)).toEqual(new Set(ROVANS_SOZLERI));
    for (let i = 1; i < cikan.length; i++) expect(cikan[i]).not.toBe(cikan[i - 1]);
    for (const s of ROVANS_SOZLERI) expect(Array.from(s.replaceAll("{ad}", "OnIkiHarfli_")).length).toBeLessThanOrEqual(BALON_EN_COK);
  });

  it("komut, parti ve ikram bölmez; seyirciler etkilenmez", () => {
    const d = kapistir("r", { baskalari: ["s"] });
    ilerle(d, 3.5);
    expect(R(d).durum).toBe("savruluyor");
    for (const k of ["p", "r"]) for (const m of ["!dans", "!zıpla", "!takla", "!top", "hahaha"]) d.olay(soz(k, k === "p" ? "mozaik_panda" : "Mert", m));
    d.olay({ tip: "ikram", kisi: "r", ad: "Mert", adet: 3 });
    d.olay({ tip: "parti" });
    expect(P(d).durum).toBe("dovuyor");
    expect(R(d).durum).toBe("savruluyor");
    expect(d.hayvanlar.get("s")!.durum).toBe("dans");
    expect(d.hayvanlar.get("s")!.beden).toBeNull();
    ilerle(d, 20);
    expect(P(d).tacSonu).toBeGreaterThan(d.simdi);
  });

  it("ortasında biri kalkarsa öteki serbest kalır ve yere iner", () => {
    for (const giden of ["p", "r"] as const) {
      for (const an of [1, 3.2, 8, 9.5, 12]) {
        const d = kapistir("r");
        ilerle(d, an);
        d.olay({ tip: "hayvansiz", kisi: giden });
        const kalan = d.hayvanlar.get(giden === "p" ? "r" : "p")!;
        expect(kalan.beden).toBeNull();
        ilerle(d, 2);
        expect(kalan.y).toBe(0);
        d.olay(soz(kalan.kisi, kalan.ad, "!dans"));
        expect(kalan.durum).toBe("dans");
      }
    }
  });

  it("yayından çıkan rövanş bitince ayrılır; sahne dolsa da ikisi çıkarılmaz", () => {
    const d = kapistir("r", { ayar: { enCokHayvan: 2 } });
    ilerle(d, 3);
    d.olay({ tip: "ayrildi", kisi: "r" });
    d.olay(bilgi("yeni"));
    d.olay(soz("yeni", "Yeni", "merhaba"));
    expect(d.hayvanlar.has("p") && d.hayvanlar.has("r")).toBe(true);
    ilerle(d, 8);
    expect(d.hayvanlar.has("r")).toBe(true);
    ilerle(d, 40);
    expect(d.hayvanlar.has("r")).toBe(false);
  });

  it("dar şeritte, kenarda ve düşük kare hızında da şeritten taşmaz, sonu aynıdır", () => {
    for (const genislik of [5, 8, 20]) {
      for (const x of [0.5, genislik - 0.5]) {
        for (const dt of [1 / 30, 0.2]) {
          const d = kapistir("r", { ayar: { genislik } });
          // Kapışmayı kenarda bitmiş say: rövanş yeni yerlerle yeniden kurulur.
          const e = kapistirKenarda(d, x);
          for (let i = 0; i < 25 / dt; i++) {
            e.adim(dt);
            for (const h of [P(e), R(e)]) {
              expect(Number.isFinite(h.x) && Number.isFinite(h.y)).toBe(true);
              expect(h.x).toBeGreaterThan(-0.2);
              expect(h.x).toBeLessThan(genislik + 0.2);
              expect(h.y).toBeGreaterThan(-0.6);
            }
          }
          expect(P(e).tacSonu).toBeGreaterThan(e.simdi);
          expect(R(e).tacSonu).toBe(0);
        }
      }
    }
  });
});

/** İlk rövanş bitsin, davet arası dolsun; ikisi kenarda yeniden kapışsın. */
function kapistirKenarda(d: Dunya, x: number): Dunya {
  ilerle(d, 46);
  P(d).x = x;
  R(d).x = x;
  d.olay(soz("p", "mozaik_panda", "!kapış"));
  d.olay(soz("r", "Mert", "!kabul"));
  for (let i = 0; i < 600 && (d.kapismalar.length || i < 5); i++) d.adim(1 / 30);
  expect(P(d).beden).not.toBeNull();
  return d;
}
