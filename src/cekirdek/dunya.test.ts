import { describe, expect, it } from "vitest";
import { Dunya } from "./dunya";
import { tohumlu } from "./rastgele";
import type { HayvanBilgisi, KaynakOlayi } from "./tipler";

const bilgi = (kisi: string, tur: HayvanBilgisi["tur"] = "kedi"): KaynakOlayi => ({
  tip: "hayvan",
  bilgi: { kisi, tur, evre: 3, solgun: false },
});
let n = 0;
const soz = (kisi: string, metin: string, hedefKisi: string | null = null): KaynakOlayi => ({
  tip: "mesaj",
  id: String(++n),
  kisi,
  ad: kisi.toUpperCase(),
  metin,
  hedefKisi,
});
const ilerle = (d: Dunya, sn: number) => {
  for (let i = 0; i < sn * 30; i++) d.adim(1 / 30);
};

describe("iniş ve söz", () => {
  it("hayvanı olmayanın sözü sahneye hayvan indirmez", () => {
    const d = new Dunya({}, tohumlu(1));
    d.olay(soz("a", "merhaba"));
    ilerle(d, 10);
    expect(d.hayvanlar.size).toBe(0);
  });

  it("söz bilgiden önce gelse de hayvan iner ve balon çıkar", () => {
    const d = new Dunya({}, tohumlu(1));
    d.olay(soz("a", "merhaba"));
    ilerle(d, 1);
    d.olay(bilgi("a"));
    const h = d.hayvanlar.get("a")!;
    expect(h.durum).toBe("iniyor");
    expect(h.balon?.metin).toBe("merhaba");
    expect(d.efektleriAl().some((e) => e.tip === "inis")).toBe(true);
    ilerle(d, 4);
    expect(h.y).toBe(0);
  });

  it("geçmiş satırı hayvanı yerleştirir ama balon çıkarmaz", () => {
    const d = new Dunya({}, tohumlu(1));
    d.olay(bilgi("a"));
    d.olay({ ...(soz("a", "eski söz") as Extract<KaynakOlayi, { tip: "mesaj" }>), gecmis: true });
    const h = d.hayvanlar.get("a")!;
    expect(h.durum).toBe("duruyor");
    expect(h.balon).toBeNull();
  });

  it("silinen mesajın balonu kalkar", () => {
    const d = new Dunya({}, tohumlu(1));
    d.olay(bilgi("a"));
    const m = soz("a", "yanlış yazdım") as Extract<KaynakOlayi, { tip: "mesaj" }>;
    d.olay(m);
    d.olay({ tip: "sil", id: m.id });
    expect(d.hayvanlar.get("a")!.balon).toBeNull();
  });
});

describe("uyku ve gidiş", () => {
  it("sahibi susunca uyur, daha uzun susunca sahneden çıkar", () => {
    const d = new Dunya({ uykuSn: 20, gidisSn: 40 }, tohumlu(2));
    d.olay(bilgi("a"));
    d.olay(soz("a", "selam"));
    ilerle(d, 25);
    expect(d.hayvanlar.get("a")!.durum).toBe("uyuyor");
    expect(d.etkinlik()).toBe("uyku");
    ilerle(d, 40);
    expect(d.hayvanlar.has("a")).toBe(false);
  });

  it("uyuyan hayvan sahibinin sözüyle uyanır", () => {
    const d = new Dunya({ uykuSn: 5 }, tohumlu(2));
    d.olay(bilgi("a"));
    d.olay(soz("a", "selam"));
    ilerle(d, 12);
    expect(d.hayvanlar.get("a")!.durum).toBe("uyuyor");
    d.olay(soz("a", "döndüm"));
    expect(d.hayvanlar.get("a")!.durum).not.toBe("uyuyor");
  });

  it("sahne dolunca en uzun süredir sessiz olan yer açar", () => {
    const d = new Dunya({ enCokHayvan: 2 }, tohumlu(3));
    for (const k of ["a", "b", "c"]) d.olay(bilgi(k));
    d.olay(soz("a", "1"));
    ilerle(d, 1);
    d.olay(soz("b", "2"));
    ilerle(d, 1);
    d.olay(soz("c", "3"));
    expect([...d.hayvanlar.keys()].sort()).toEqual(["b", "c"]);
  });
});

describe("bağ: karşılıklı cevaplaşma", () => {
  it("tek yönlü cevap yalnız bakış çevirir, karşılıklı olunca buluşurlar", () => {
    const d = new Dunya({}, tohumlu(4));
    d.olay(bilgi("a"));
    d.olay(bilgi("b"));
    d.olay(soz("a", "selam"));
    d.olay(soz("b", "selam"));
    ilerle(d, 5);
    d.olay(soz("a", "nasılsın?", "b"));
    expect(d.hayvanlar.get("a")!.durum).not.toBe("kosuyor");
    d.olay(soz("b", "iyiyim sen?", "a"));
    expect(d.hayvanlar.get("b")!.durum).toBe("kosuyor");
    ilerle(d, 10);
    expect(d.efektleriAl().some((e) => e.tip === "kalp")).toBe(true);
  });
});

describe("kapışma rızayla", () => {
  const kur = () => {
    const d = new Dunya({}, tohumlu(5));
    d.olay(bilgi("a"));
    d.olay(bilgi("b"));
    d.olay(soz("a", "selam"));
    d.olay(soz("b", "selam"));
    ilerle(d, 5);
    return d;
  };

  it("davet edilen kabul etmezse kavga olmaz", () => {
    const d = kur();
    d.olay(soz("a", "!kapış @B"));
    ilerle(d, 35);
    d.olay(soz("b", "!kabul"));
    expect(d.kapismalar.length).toBe(0);
  });

  it("«!pas» daveti kapatır", () => {
    const d = kur();
    d.olay(soz("a", "!kapış @B"));
    d.olay(soz("b", "!pas"));
    d.olay(soz("b", "!kabul"));
    expect(d.kapismalar.length).toBe(0);
  });

  it("kabulle bulut kurulur, sonunda bir kazanan taç takar", () => {
    const d = kur();
    d.olay(soz("a", "!kapış @B"));
    expect(d.hayvanlar.get("a")!.balon?.metin).toContain("kapışır mısın");
    d.olay(soz("b", "!kabul"));
    expect(d.kapismalar.length).toBe(1);
    ilerle(d, 10);
    expect(d.kapismalar.length).toBe(0);
    const durumlar = [d.hayvanlar.get("a")!, d.hayvanlar.get("b")!].map((h) => h.durum).sort();
    expect(durumlar).toEqual(["duruyor", "duruyor"]);
    const taclar = [d.hayvanlar.get("a")!, d.hayvanlar.get("b")!].filter((h) => h.tacSonu > d.simdi);
    expect(taclar.length).toBe(1);
  });

  it("aynı kişi davet yağdıramaz", () => {
    const d = kur();
    d.olay(soz("a", "!kapış"));
    const ilk = d.hayvanlar.get("a")!.balon?.id;
    d.olay(soz("a", "!kapış"));
    expect(d.hayvanlar.get("a")!.balon?.id).toBe(ilk);
  });
});

describe("kare hızı için etkinlik", () => {
  it("boş sahne «bos» (döngü durur), herkes uyuyunca «uyku»", () => {
    const d = new Dunya({ uykuSn: 3 }, tohumlu(8));
    expect(d.etkinlik()).toBe("bos");
    d.olay(bilgi("a"));
    d.olay(soz("a", "selam"));
    expect(d.etkinlik()).toBe("aktif"); // iniyor
    ilerle(d, 12);
    expect(d.etkinlik()).toBe("uyku");
  });

  it("duran hayvanlar iç içe girmez", () => {
    const d = new Dunya({}, tohumlu(9));
    d.olay(bilgi("a"));
    d.olay(bilgi("b"));
    d.olay({ ...(soz("a", "1") as Extract<KaynakOlayi, { tip: "mesaj" }>), gecmis: true });
    d.olay({ ...(soz("b", "2") as Extract<KaynakOlayi, { tip: "mesaj" }>), gecmis: true });
    const a = d.hayvanlar.get("a")!;
    const b = d.hayvanlar.get("b")!;
    a.x = 5;
    b.x = 5.1;
    a.durumSonu = b.durumSonu = Infinity;
    ilerle(d, 3);
    expect(Math.abs(a.x - b.x)).toBeGreaterThan(0.55);
  });

  it("sahne dolsa da kapışmadaki hayvan çıkarılmaz", () => {
    const d = new Dunya({ enCokHayvan: 2 }, tohumlu(10));
    for (const k of ["a", "b", "c"]) d.olay(bilgi(k));
    d.olay(soz("a", "selam"));
    d.olay(soz("b", "selam"));
    ilerle(d, 5);
    d.olay(soz("a", "!kapış @B"));
    d.olay(soz("b", "!kabul"));
    d.olay(soz("c", "ben de geldim"));
    expect(d.hayvanlar.has("a") && d.hayvanlar.has("b")).toBe(true);
    expect(d.hayvanlar.has("c")).toBe(false);
  });
});

describe("inceleme düzeltmeleri", () => {
  it("hayvanını sohbette gizleyenin hayvanı hemen kalkar, kapışması da biter", () => {
    const d = new Dunya({}, tohumlu(11));
    d.olay(bilgi("a"));
    d.olay(bilgi("b"));
    d.olay(soz("a", "selam"));
    d.olay(soz("b", "selam"));
    ilerle(d, 5);
    d.olay(soz("a", "!kapış @B"));
    d.olay(soz("b", "!kabul"));
    d.olay({ tip: "hayvansiz", kisi: "a" });
    expect(d.hayvanlar.has("a")).toBe(false);
    expect(d.kapismalar.length).toBe(0);
    expect(d.hayvanlar.get("b")!.durum).toBe("duruyor");
    d.olay(soz("a", "hâlâ buradayım"));
    expect(d.hayvanlar.has("a")).toBe(false); // bilgisi de silindi: yeni bilgi gelmeden inmez
  });

  it("inerken yazılan «!kabul» yere değince kapışmayı başlatır", () => {
    const d = new Dunya({}, tohumlu(12));
    d.olay(bilgi("a"));
    d.olay(bilgi("b"));
    d.olay(soz("a", "selam"));
    ilerle(d, 5);
    d.olay(soz("a", "!kapış"));
    d.olay(soz("b", "!kabul")); // b şimdi iniyor
    expect(d.kapismalar.length).toBe(0);
    ilerle(d, 4);
    expect(d.kapismalar.length).toBe(1);
  });

  it("sahne boşken de bekleyen söz duvar saatiyle düşer", () => {
    let duvar = 1000;
    const d = new Dunya({}, tohumlu(13), () => duvar);
    d.olay(soz("a", "selam"));
    duvar += 60; // bir dakika sonra hayvan bilgisi geldi, ama sahne boştu (simülasyon saati ilerlemedi)
    d.adim(0.01);
    d.olay(bilgi("a"));
    expect(d.hayvanlar.has("a")).toBe(false);
  });
});

describe("ikram", () => {
  it("yazmadan ikram edenin hayvanı iner ve yere değince kutlar", () => {
    const d = new Dunya({}, tohumlu(14));
    d.olay(bilgi("a"));
    d.olay({ tip: "ikram", kisi: "a", ad: "A", adet: 2 });
    expect(d.hayvanlar.get("a")!.durum).toBe("iniyor");
    ilerle(d, 4);
    expect(d.efektleriAl().some((e) => e.tip === "konfeti")).toBe(true);
  });
});
