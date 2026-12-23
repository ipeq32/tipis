import { describe, expect, it } from "vitest";
import { atkiAdi, atkiKomutu, atkiMi, atkiRenkleri, atkiSecimiMi } from "./atki";
import { Dunya } from "./dunya";
import { tohumlu } from "./rastgele";
import { hayvanKomutu } from "./turSecimi";
import { TURLER, LUMNI_TURLERI, type KaynakOlayi } from "./tipler";

describe("!atkı komutu", () => {
  it("renk adlarını Türkçe harfsiz de, büyük harfle de, tireyle de okur", () => {
    expect(atkiKomutu("!atkı sarı kırmızı")).toEqual({ tip: "atki", atki: "sari-kirmizi" });
    expect(atkiKomutu("  !ATKI Sarı-Lacivert")).toEqual({ tip: "atki", atki: "sari-lacivert" });
    expect(atkiKomutu("!atki bordo, mavi")).toEqual({ tip: "atki", atki: "bordo-mavi" });
    expect(atkiKomutu("!atkı siyah ve beyaz")).toEqual({ tip: "atki", atki: "siyah-beyaz" });
    expect(atkiKomutu("!atkı yeşil")).toEqual({ tip: "atki", atki: "yesil" });
    expect(atkiKomutu("!atkı sarı sarı")).toEqual({ tip: "atki", atki: "sari" });
    expect(atkiKomutu("!atkı sarı kırmızı yeşil")).toEqual({ tip: "atki", atki: "sari-kirmizi" });
  });

  it("«yok» çıkarır; renk yoksa ya da tanınmazsa renk listesini ister; komut değilse undefined", () => {
    expect(atkiKomutu("!atkı yok")).toEqual({ tip: "yok" });
    expect(atkiKomutu("!atkı çıkar")).toEqual({ tip: "yok" });
    expect(atkiKomutu("!atkı")).toEqual({ tip: "liste" });
    expect(atkiKomutu("!atkı galatasaray")).toEqual({ tip: "liste" });
    expect(atkiKomutu("!atkı sarı uzay")).toEqual({ tip: "liste" });
    expect(atkiKomutu("atkı sarı kırmızı")).toBeUndefined();
    expect(atkiKomutu("!atkılar güzel")).toBeUndefined();
  });

  it("yalnız bilinen bir ya da iki farklı renk geçerli atkıdır", () => {
    for (const a of ["sari", "sari-kirmizi", "lacivert-beyaz"]) expect(atkiMi(a)).toBe(true);
    for (const a of ["", "sari-sari", "sari-kirmizi-mavi", "altin", "SARI", "sari-", 3, null, undefined, "x".repeat(40)]) expect(atkiMi(a)).toBe(false);
    expect(atkiSecimiMi("yok")).toBe(true);
    expect(atkiRenkleri("sari")).toEqual(["#FFC928", "#FFC928"]);
    expect(atkiAdi("sari-kirmizi")).toBe("Sarı-kırmızı");
  });
});

describe("yeni türler", () => {
  it("Tıpış'a özgü türler sona eklenir, kimlikten atamaya girmez; «!hayvan» ile Türkçe adından seçilir", () => {
    expect(TURLER.slice(0, LUMNI_TURLERI.length)).toEqual([...LUMNI_TURLERI]);
    expect(TURLER.length).toBe(36);
    expect(hayvanKomutu("!hayvan kartal")).toBe("kartal");
    expect(hayvanKomutu("!hayvan serçe")).toBe("serce");
    expect(hayvanKomutu("!hayvan BAYKUŞ")).toBe("baykus");
    expect(hayvanKomutu("!hayvan papağan")).toBe("papagan");
    expect(hayvanKomutu("!hayvan kanarya")).toBe("kanarya");
    expect(hayvanKomutu("!hayvan penguen")).toBe("penguen");
    expect(hayvanKomutu("!hayvan kurt")).toBe("kurt");
  });
});

describe("atkı balonu", () => {
  let n = 0;
  const soz = (kisi: string, metin: string): KaynakOlayi => ({ tip: "mesaj", id: String(++n), kisi, ad: "Ayşe", metin, hedefKisi: null });
  const bilgi = (kisi: string, atki?: string): KaynakOlayi => ({ tip: "hayvan", bilgi: { kisi, tur: "kartal", evre: 3, solgun: false, ...(atki ? { atki } : {}) } });

  it("kaynak atkıyı taktıysa hayvan söyler; takmadıysa söz sıradan balon olur", () => {
    const d = new Dunya({}, tohumlu(3));
    d.olay(bilgi("a"));
    d.olay(soz("a", "selam"));
    d.olay(bilgi("a", "sari-kirmizi"));
    expect(d.hayvanlar.get("a")!.atki).toBe("sari-kirmizi");
    d.olay(soz("a", "!atkı sarı kırmızı"));
    expect(d.hayvanlar.get("a")!.balon?.metin).toBe("Sarı-kırmızı atkımı taktım! 🧣");
    d.olay(soz("a", "!atkı siyah beyaz")); // kaynak işlemedi (atkı hâlâ sarı-kırmızı)
    expect(d.hayvanlar.get("a")!.balon?.metin).toBe("!atkı siyah beyaz");
    d.olay(soz("a", "!atkı"));
    expect(d.hayvanlar.get("a")!.balon?.metin).toMatch(/^Atkı renkleri: sarı, kırmızı/);
    d.olay(bilgi("a", "yok"));
    d.olay(soz("a", "!atkı yok"));
    expect(d.hayvanlar.get("a")!.balon?.metin).toBe("Atkımı çıkardım.");
  });
});
