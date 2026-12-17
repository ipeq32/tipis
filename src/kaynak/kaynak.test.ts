import { describe, expect, it } from "vitest";
import { durtuKisisi, kanalAdiniAyikla, satirOku } from "./lumni";
import { olayOku } from "./kopru";

describe("Lumni satırı → olay", () => {
  const yazarlar = new Map([["10", "kisi-b"]]);
  const satir = (s: Record<string, unknown>) => ({ id: 11, user_id: "kisi-a", display_name: "Ayşe", type: "message", content: "selam", created_at: "", ...s });

  it("mesaj satırı söz olur", () => {
    expect(satirOku(satir({}), yazarlar)).toEqual({ tip: "mesaj", id: "11", kisi: "kisi-a", ad: "Ayşe", metin: "selam", hedefKisi: null, gecmis: false });
  });
  it("cevap, cevaplanan mesajın yazarına yönelir", () => {
    expect(satirOku(satir({ reply_to_id: 10 }), yazarlar)).toMatchObject({ hedefKisi: "kisi-b" });
  });
  it("anma (mention) cevaptan önce gelir, kişi kendini anarsa yönelme yok", () => {
    expect(satirOku(satir({ mention_user_id: "kisi-c", reply_to_id: 10 }), yazarlar)).toMatchObject({ hedefKisi: "kisi-c" });
    expect(satirOku(satir({ mention_user_id: "kisi-a" }), yazarlar)).toMatchObject({ hedefKisi: null });
  });
  it("boş metin (yalnız görsel) ve tanınmayan tür düşer", () => {
    expect(satirOku(satir({ content: "  " }), yazarlar)).toBeNull();
    expect(satirOku(satir({ type: "like" }), yazarlar)).toBeNull();
  });
  it("ikram canlıda kutlama, geçmişte hiçbir şey", () => {
    expect(satirOku(satir({ type: "cheers", adet: 3 }), yazarlar)).toEqual({ tip: "ikram", kisi: "kisi-a", ad: "Ayşe", adet: 3 });
    expect(satirOku(satir({ type: "cheers" }), yazarlar, true)).toBeNull();
  });
  it("yumurta çatlaması ve büyüme", () => {
    expect(satirOku(satir({ type: "hayvan_catladi" }), yazarlar)).toMatchObject({ tip: "catladi", kisi: "kisi-a" });
    expect(satirOku(satir({ type: "hayvan_buyudu" }), yazarlar)).toMatchObject({ tip: "buyudu" });
  });
});

describe("köprü olayı süzgeci", () => {
  it("biçimi tutan olay geçer", () => {
    expect(olayOku({ tip: "mesaj", id: "1", kisi: "a", ad: "A", metin: "hi" })).toMatchObject({ tip: "mesaj", hedefKisi: null });
    expect(olayOku({ tip: "hayvan", bilgi: { kisi: "a", tur: "panda", evre: 2 } })).toMatchObject({ bilgi: { solgun: false } });
  });
  it("bilinmeyen tür, bozuk evre, aşırı uzun metin düşer", () => {
    expect(olayOku({ tip: "hayvan", bilgi: { kisi: "a", tur: "ejderha", evre: 2 } })).toBeNull();
    expect(olayOku({ tip: "hayvan", bilgi: { kisi: "a", tur: "kedi", evre: 7 } })).toBeNull();
    expect(olayOku({ tip: "mesaj", id: "1", kisi: "a", ad: "A", metin: "x".repeat(5000) })).toBeNull();
    expect(olayOku("<script>")).toBeNull();
  });
  it("ikram adedi 1..99'a sıkışır", () => {
    expect(olayOku({ tip: "ikram", kisi: "a", ad: "A", adet: 1e9 })).toMatchObject({ adet: 99 });
  });
});

describe("kanal adı ve dürtü", () => {
  it("adres çubuğundaki ad, tam bağlantı ya da ?room iç adı ayıklanır", () => {
    expect(kanalAdiniAyikla("  cay-kosesi ")).toBe("cay-kosesi");
    expect(kanalAdiniAyikla("https://lumni.live/cay-kosesi")).toBe("cay-kosesi");
    expect(kanalAdiniAyikla("https://lumni.live/?room=aksamcayi")).toBe("aksamcayi");
    expect(kanalAdiniAyikla("@yayinci")).toBe("yayinci");
  });
  it("yalnız «hayvan» ve «isaret» dürtüsü kişi döndürür", () => {
    expect(durtuKisisi("hayvan", { v: 1, kisi: "k1" })).toBe("k1");
    expect(durtuKisisi("isaret", { v: 1, kisi: "k2" })).toBe("k2");
    expect(durtuKisisi("gizlendi", { id: 3 })).toBeNull();
  });
});
