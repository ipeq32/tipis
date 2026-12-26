// Yayıncının partisi: «!parti» (yayıncı) ya da tepsideki «Parti başlat» → sahnedeki herkes dans eder, fişek, konfeti.

import { describe, expect, it } from "vitest";
import { Dunya } from "./dunya";
import { komutOku } from "./metin";
import { tohumlu } from "./rastgele";
import type { Efekt, KaynakOlayi } from "./tipler";

const bilgi = (kisi: string): KaynakOlayi => ({ tip: "hayvan", bilgi: { kisi, tur: "kedi", evre: 3, solgun: false } });
let n = 0;
const soz = (kisi: string, metin: string): KaynakOlayi => ({ tip: "mesaj", id: `p${++n}`, kisi, ad: kisi.toUpperCase(), metin, hedefKisi: null });
const ilerle = (d: Dunya, sn: number) => {
  for (let i = 0; i < Math.round(sn * 30); i++) d.adim(1 / 30);
};
/** sn boyunca ilerler, çıkan efektleri toplar. */
const topla = (d: Dunya, sn: number): Efekt[] => {
  const e: Efekt[] = [];
  for (let i = 0; i < Math.round(sn * 30); i++) {
    d.adim(1 / 30);
    e.push(...d.efektleriAl());
  }
  return e;
};
function sahne(...kisiler: string[]): Dunya {
  const d = new Dunya({}, tohumlu(5));
  for (const k of kisiler) {
    d.olay(bilgi(k));
    d.olay(soz(k, "."));
  }
  ilerle(d, 5);
  d.efektleriAl();
  return d;
}

describe("yayıncının partisi", () => {
  it("«!parti» ve «!party» komut olarak okunur", () => {
    expect(komutOku("!parti")).toEqual({ ad: "parti", hedefAd: null });
    expect(komutOku("!PARTY")).toMatchObject({ ad: "parti" });
  });

  it("sahnedeki herkes dans eder; ortada «PARTİ!», parti boyunca havai fişekler, sonra biter", () => {
    const d = sahne("a", "b", "c", "d");
    d.olay({ tip: "parti" });
    for (const h of d.hayvanlar.values()) expect(h.durum).toBe("dans");
    const ilk = d.efektleriAl();
    expect(ilk.filter((e) => e.tip === "parti")).toHaveLength(1);
    expect(d.etkinlik()).toBe("aktif");
    const sonra = topla(d, 8.5);
    const fisek = sonra.filter((e) => e.tip === "fisek");
    expect(fisek.length).toBeGreaterThanOrEqual(6);
    expect(fisek.length).toBeLessThanOrEqual(12);
    for (const e of fisek) if (e.tip === "fisek") expect(e.x).toBeGreaterThan(0), expect(e.x).toBeLessThan(d.ayar.genislik);
    // Bitti: yeni fişek yok, dans da bitti.
    expect(topla(d, 3).filter((e) => e.tip === "fisek")).toHaveLength(0);
    for (const h of d.hayvanlar.values()) expect(h.durum).not.toBe("dans");
  });

  it("kimsenin son eylemi değişmez, kimsenin ağzına söz konmaz; uyuyan uyanıp dans eder, sonra yine uyur", () => {
    const d = sahne("a", "b");
    const once = new Map([...d.hayvanlar].map(([k, h]) => [k, h.sonEylem]));
    for (const h of d.hayvanlar.values()) h.balon = null;
    const uyuyan = d.hayvanlar.get("b")!;
    uyuyan.durum = "uyuyor";
    uyuyan.durumSonu = 1e9;
    uyuyan.sonEylem = d.simdi - d.ayar.uykuSn - 10;
    once.set("b", uyuyan.sonEylem);
    d.olay({ tip: "parti" });
    expect(uyuyan.durum).toBe("dans");
    ilerle(d, 10);
    for (const [k, h] of d.hayvanlar) {
      expect(h.sonEylem).toBe(once.get(k));
      expect(h.balon).toBeNull();
    }
    expect(uyuyan.durum).toBe("uyuyor"); // sessiz izleyicinin hayvanı sahnede uyanık tutulmaz
  });

  it("kapışan, koşan ve inen bölünmez", () => {
    const d = sahne("a", "b", "c");
    d.olay(soz("a", "!kapış @B"));
    d.olay(soz("b", "!kabul"));
    ilerle(d, 0.2);
    d.olay(bilgi("yeni"));
    d.olay(soz("yeni", "merhaba"));
    const durumlar = () => new Map([...d.hayvanlar].map(([k, h]) => [k, h.durum]));
    const once = durumlar();
    expect(once.get("a")).toBe("kosuyor");
    expect(once.get("yeni")).toBe("iniyor");
    d.olay({ tip: "parti" });
    const sonra = durumlar();
    expect(sonra.get("a")).toBe("kosuyor");
    expect(sonra.get("b")).toBe("kosuyor");
    expect(sonra.get("yeni")).toBe("iniyor");
    expect(sonra.get("c")).toBe("dans");
  });

  it("art arda parti: 20 sn dolmadan yenisi başlamaz; üç kişilik küçük parti üstüne binmez", () => {
    const d = sahne("a", "b", "c");
    d.olay({ tip: "parti" });
    d.efektleriAl();
    ilerle(d, 1);
    d.olay({ tip: "parti" });
    expect(d.efektleriAl().some((e) => e.tip === "parti")).toBe(false);
    // Parti sürerken üç kişi «!dans» yazsa da küçük partinin «PARTİ!»si çıkmaz.
    for (const k of ["a", "b", "c"]) d.olay(soz(k, "!dans"));
    expect(d.efektleriAl().some((e) => e.tip === "pat")).toBe(false);
    ilerle(d, 20);
    d.efektleriAl();
    d.olay({ tip: "parti" });
    expect(d.efektleriAl().some((e) => e.tip === "parti")).toBe(true);
  });

  it("izleyicinin «!parti»si yalnız kendi hayvanını dans ettirir", () => {
    const d = sahne("a", "b", "c");
    d.olay(soz("a", "!parti"));
    expect(d.hayvanlar.get("a")!.durum).toBe("dans");
    expect(d.hayvanlar.get("b")!.durum).not.toBe("dans");
    expect(d.efektleriAl().some((e) => e.tip === "parti")).toBe(false);
  });

  it("sahne boşken de parti oynar (yayıncı düğmeye bastı): fişekler çıkar, kare hızı düşmez", () => {
    const d = new Dunya({}, tohumlu(1));
    d.olay({ tip: "parti" });
    expect(d.efektleriAl().some((e) => e.tip === "parti")).toBe(true);
    expect(d.etkinlik()).toBe("aktif");
    expect(topla(d, 3).some((e) => e.tip === "fisek")).toBe(true);
    ilerle(d, 8);
    expect(d.etkinlik()).toBe("bos");
  });
});
