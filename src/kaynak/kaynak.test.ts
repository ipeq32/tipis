import { describe, expect, it } from "vitest";
import { olayOku } from "./kopru";
import { SsnKaynak, SSN_ANAHTAR_BICIMI, bellekHafizasi, evreHesapla, hayvanKomutu, ssnSatiriOku, turSec } from "./ssn";
import type { KaynakOlayi } from "../cekirdek/tipler";

const ANAHTAR = `lumni_ssn_${"a".repeat(59)}`;

describe("Lumni bağlantı anahtarı (SSN) satırları", () => {
  it("anahtar biçimi", () => {
    expect(SSN_ANAHTAR_BICIMI.test(ANAHTAR)).toBe(true);
    expect(SSN_ANAHTAR_BICIMI.test("lumni_ssn_kisa")).toBe(false);
  });
  it("söz, ikram (adetli), takip; katılma ve boş satır düşer", () => {
    expect(ssnSatiriOku({ chatname: "Ayşe", chatmessage: "selam", userid: "u1", type: "lumni" })).toEqual({ tur: "soz", kisi: "u1", ad: "Ayşe", metin: "selam", adet: 1 });
    expect(ssnSatiriOku({ chatname: "Ayşe", chatmessage: "çay ısmarladı ×3", userid: "u1", hasDonation: "Çay ×3" })).toMatchObject({ tur: "ikram", adet: 3 });
    expect(ssnSatiriOku({ chatname: "Mert", chatmessage: "takip etti", userid: "u2", event: "follow" })).toMatchObject({ tur: "takip" });
    expect(ssnSatiriOku({ chatname: "Mert", chatmessage: "katıldı", userid: "u2", event: "joined" })).toBeNull();
    expect(ssnSatiriOku({ chatname: "Mert", chatmessage: "  " })).toBeNull();
    expect(ssnSatiriOku({ chatmessage: "adsız" })).toBeNull();
  });
  it("kimliği olmayan satır ada göre kişilenir", () => {
    expect(ssnSatiriOku({ chatname: "Konuk", chatmessage: "hey" })).toMatchObject({ kisi: "ad:Konuk" });
  });
});

describe("hayvan: tür, evre, !hayvan", () => {
  it("tür kimlikten sabit, seçilen kazanır", () => {
    expect(turSec("u1")).toBe(turSec("u1"));
    expect(turSec("u1", "panda")).toBe("panda");
  });
  it("evre yazdıkça büyür", () => {
    expect([0, 4, 5, 19, 20, 59, 60].map(evreHesapla)).toEqual([1, 1, 2, 2, 3, 3, 4]);
  });
  it("!hayvan Türkçe adı, anahtarı ve çok sözcüklü adı tanır", () => {
    expect(hayvanKomutu("!hayvan kedi")).toBe("kedi");
    expect(hayvanKomutu("!hayvan Tavşan")).toBe("tavsan");
    expect(hayvanKomutu("!HAYVAN ren geyiği")).toBe("ren");
    expect(hayvanKomutu("!hayvan su aygırı")).toBe("suaygiri");
    expect(hayvanKomutu("!hayvan ejderha")).toBeNull();
    expect(hayvanKomutu("selam")).toBeUndefined();
  });
});

describe("SsnKaynak sorgusu", () => {
  it("ilk çağrı imleç alır, sonraki satırlar hayvan + söz olur; anahtar Bearer gider; Lumni'ye yazmaz", async () => {
    const istekler: { url: string; govde: unknown; yetki: string | null }[] = [];
    const cevaplar = [
      { durum: "ok", son: 10, istek: "", satirlar: [] },
      { durum: "ok", son: 12, istek: "", satirlar: [{ chatname: "Ayşe", chatmessage: "!hayvan panda", userid: "u1" }, { chatname: "Ayşe", chatmessage: "selam", userid: "u1" }] },
    ];
    const getir = (async (url: string, o: RequestInit) => {
      istekler.push({ url, govde: JSON.parse(String(o.body)), yetki: new Headers(o.headers).get("authorization") });
      return new Response(JSON.stringify(cevaplar.shift() ?? { durum: "ok", son: 12, satirlar: [] }), { status: 200 });
    }) as unknown as typeof fetch;
    const olaylar: KaynakOlayi[] = [];
    const k = new SsnKaynak(ANAHTAR, () => {}, bellekHafizasi(), "https://app.lumni.live", getir);
    k.baslat((o) => olaylar.push(o));
    await new Promise((r) => setTimeout(r, 2300));
    k.durdur();
    expect(istekler[0]).toEqual({ url: "https://app.lumni.live/api/ssn/olaylar", govde: { son: null, istek: "" }, yetki: `Bearer ${ANAHTAR}` });
    expect(istekler[1].govde).toEqual({ son: 10, istek: "" });
    expect(istekler.every((i) => i.url.endsWith("/api/ssn/olaylar"))).toBe(true);
    expect(olaylar.find((o) => o.tip === "hayvan")).toMatchObject({ bilgi: { kisi: "u1", tur: "panda", evre: 1 } });
    expect(olaylar.filter((o) => o.tip === "mesaj").map((o) => (o as { metin: string }).metin)).toEqual(["!hayvan panda", "selam"]);
  });

  it("401: anahtar geçersiz diye bildirir", async () => {
    const getir = (async () => new Response(JSON.stringify({ durum: "kapali" }), { status: 401 })) as unknown as typeof fetch;
    const durumlar: string[] = [];
    const k = new SsnKaynak(ANAHTAR, (d) => durumlar.push(d.tip === "hata" ? d.neden : d.tip), bellekHafizasi(), "https://x", getir);
    k.baslat(() => {});
    await new Promise((r) => setTimeout(r, 50));
    k.durdur();
    expect(durumlar.some((d) => d.includes("Anahtar geçersiz"))).toBe(true);
  });
});

describe("köprü olayı süzgeci", () => {
  it("biçimi tutan olay geçer", () => {
    expect(olayOku({ tip: "mesaj", id: "1", kisi: "a", ad: "A", metin: "hi" })).toMatchObject({ tip: "mesaj", hedefKisi: null });
    // İfadeler doğrulanır: kalıba uymayan (ör. dışarıdan bir adres) ya da yerel olan düşer.
    const ifadeli = olayOku({ tip: "mesaj", id: "2", kisi: "a", ad: "A", metin: "Kappa x", simgeler: [
      { tur: "tw", kimlik: "25", ad: "Kappa" }, { tur: "tw", kimlik: "https://kotu.example/x.gif", ad: "x" }, { tur: "yerel", kimlik: "olcum", ad: "y" },
    ] });
    expect(ifadeli).toMatchObject({ simgeler: [{ tur: "tw", kimlik: "25", ad: "Kappa" }] });
    expect(ifadeli && "simgeler" in ifadeli && ifadeli.simgeler).toHaveLength(1);
    expect(olayOku({ tip: "mesaj", id: "3", kisi: "a", ad: "A", metin: "x", simgeler: "kotu" })).not.toHaveProperty("simgeler");
    expect(olayOku({ tip: "hayvan", bilgi: { kisi: "a", tur: "panda", evre: 2 } })).toMatchObject({ bilgi: { solgun: false } });
    expect(olayOku({ tip: "hayvan", bilgi: { kisi: "a", tur: "fok", evre: 2 } })).toMatchObject({ bilgi: { tur: "fok" } });
    expect(olayOku({ tip: "hayvansiz", kisi: "a" })).toEqual({ tip: "hayvansiz", kisi: "a" });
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
