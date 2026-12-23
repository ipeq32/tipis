import { describe, expect, it } from "vitest";
import type { HayvanBilgisi, KaynakOlayi } from "../cekirdek/tipler";
import { Merkez } from "../merkez/merkez";
import { olayOku } from "./kopru";
import { Suru, bellekHafizasi } from "./sohbet";

const satir = (kisi: string, metin: string) => ({ tur: "soz" as const, kisi, ad: "Ayşe", metin, adet: 1 });
const hayvanlar = (olaylar: KaynakOlayi[]) =>
  olaylar.filter((o): o is Extract<KaynakOlayi, { tip: "hayvan" }> => o.tip === "hayvan").map((o) => o.bilgi);

describe("atkı: kaynaktan merkeze", () => {
  it("«!atkı» seçimi hafızaya yazılır ve hayvan bilgisiyle gider; «yok» da saklanır", () => {
    const olaylar: KaynakOlayi[] = [];
    const hafiza = bellekHafizasi();
    const s = new Suru("t", hafiza, () => (o) => olaylar.push(o));
    s.isle(satir("twitch:1", "selam"));
    expect(hayvanlar(olaylar).at(-1)?.atki).toBeUndefined();
    s.isle(satir("twitch:1", "!atkı sarı lacivert"));
    expect(hayvanlar(olaylar).at(-1)?.atki).toBe("sari-lacivert");
    expect(hafiza.oku("twitch:1")?.atki).toBe("sari-lacivert");
    s.isle(satir("twitch:1", "!atkı mor uzay")); // tanınmayan renk seçimi bozmaz
    expect(hafiza.oku("twitch:1")?.atki).toBe("sari-lacivert");
    s.isle(satir("twitch:1", "!atkı yok"));
    expect(hayvanlar(olaylar).at(-1)?.atki).toBe("yok");
  });

  it("gerçek (Lumni) hayvanı da kişinin seçtiği atkıyı takar; bozuk hafıza kaydı yok sayılır", () => {
    const olaylar: KaynakOlayi[] = [];
    const hafiza = bellekHafizasi();
    hafiza.yaz("k", { sayi: 3, atki: "altin-gumus" });
    const s = new Suru("t", hafiza, () => (o) => olaylar.push(o));
    s.isle(satir("k", "merhaba"), { tur: "panda", evre: 4, solgun: false });
    expect(hayvanlar(olaylar).at(-1)).toEqual({ kisi: "k", tur: "panda", evre: 4, solgun: false });
    s.isle(satir("k", "!atkı bordo mavi"), { tur: "panda", evre: 4, solgun: false });
    expect(hayvanlar(olaylar).at(-1)).toEqual({ kisi: "k", tur: "panda", evre: 4, solgun: false, atki: "bordo-mavi" });
  });

  it("gömme köprüsü yalnız geçerli atkıyı geçirir", () => {
    const b = (atki: unknown) => olayOku({ tip: "hayvan", bilgi: { kisi: "a", tur: "kedi", evre: 2, atki } });
    expect(b("siyah-beyaz")).toMatchObject({ bilgi: { atki: "siyah-beyaz" } });
    expect(b("yok")).toMatchObject({ bilgi: { atki: "yok" } });
    expect((b("<img>") as { bilgi: HayvanBilgisi }).bilgi.atki).toBeUndefined();
    expect((b("sari-sari") as { bilgi: HayvanBilgisi }).bilgi.atki).toBeUndefined();
  });
});

describe("kanal atkısı (merkez)", () => {
  it("kendi atkısını seçmeyen kanalınkini takar; seçenin atkısı kalır; değişince sahnedekilere yeniden yollanır", () => {
    const m = new Merkez();
    m.baslat({ anahtar: null, demo: true }); // demo: her üç kişiden biri (demo-1, demo-4…) kendi atkısıyla
    const gelen: HayvanBilgisi[] = [];
    const birak = m.dinle({ olay: (o) => void (o.tip === "hayvan" && gelen.push(o.bilgi)), durum: () => {} });
    const son = (kisi: string) => gelen.filter((b) => b.kisi === kisi).at(-1);
    expect(son("demo-0")?.atki).toBeUndefined();
    const kendi = son("demo-1")?.atki;
    expect(kendi).toBeTruthy();

    m.atkiAyarla("bordo-mavi");
    expect(son("demo-0")?.atki).toBe("bordo-mavi");
    expect(son("demo-1")?.atki).toBe(kendi);

    const yeni: HayvanBilgisi[] = [];
    const birak2 = m.dinle({ olay: (o) => void (o.tip === "hayvan" && yeni.push(o.bilgi)), durum: () => {} });
    expect(yeni.find((b) => b.kisi === "demo-2")?.atki).toBe("bordo-mavi"); // sonradan açılan sayfa da

    m.atkiAyarla("gecersiz");
    expect(son("demo-0")?.atki).toBeUndefined();
    birak();
    birak2();
    m.durdur();
  });
});
