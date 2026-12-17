import { describe, expect, it } from "vitest";
import { adEsle, anmaBul, balonMetni, balonSuresi, komutOku, sade } from "./metin";

describe("sade", () => {
  it("Türkçe harfleri ve büyük İ/I'yı indirger", () => {
    expect(sade("KAPIŞ")).toBe("kapis");
    expect(sade("İstanbul")).toBe("istanbul");
    expect(sade("Zıpla Çöğüş")).toBe("zipla cogus");
  });
});

describe("komutOku", () => {
  it("Türkçe ve ASCII yazımı aynı komut", () => {
    expect(komutOku("!zıpla")).toEqual({ ad: "zipla", hedefAd: null });
    expect(komutOku("!ZIPLA")).toEqual({ ad: "zipla", hedefAd: null });
  });
  it("hedef adı @ ile ya da @ siz alır", () => {
    expect(komutOku("!kapış @Ayşe Nur")).toEqual({ ad: "kapis", hedefAd: "Ayşe Nur" });
    expect(komutOku("!sarıl Mert")).toEqual({ ad: "saril", hedefAd: "Mert" });
  });
  it("komut olmayan metin null", () => {
    expect(komutOku("selam millet")).toBeNull();
    expect(komutOku("!bilinmeyen")).toBeNull();
  });
});

describe("adEsle / anmaBul", () => {
  const kisiler = [{ ad: "Ayşe" }, { ad: "Ayşe Nur" }, { ad: "Mert" }];
  it("en uzun önek kazanır", () => {
    expect(adEsle("ayse nur selam", kisiler)?.ad).toBe("Ayşe Nur");
    expect(adEsle("@Ayşe", kisiler)?.ad).toBe("Ayşe");
  });
  it("sözcük sınırı ister (Mertcan ≠ Mert)", () => {
    expect(adEsle("Mertcan", kisiler)).toBeNull();
  });
  it("metnin içindeki anmayı bulur", () => {
    expect(anmaBul("bence @mert haklı", kisiler)?.ad).toBe("Mert");
    expect(anmaBul("kimseyi anmıyorum", kisiler)).toBeNull();
  });
});

describe("balon", () => {
  it("uzun metni sözcük sınırında keser", () => {
    const m = balonMetni("kelime ".repeat(40));
    expect(Array.from(m).length).toBeLessThanOrEqual(90);
    expect(m.endsWith("…")).toBe(true);
  });
  it("emoji tek harf sayılır, kısa metin aynen kalır", () => {
    expect(balonMetni("  merhaba   🐱 ")).toBe("merhaba 🐱");
  });
  it("süre 3..8 sn", () => {
    expect(balonSuresi("a")).toBe(3);
    expect(balonSuresi("a".repeat(500))).toBe(8);
  });
});
