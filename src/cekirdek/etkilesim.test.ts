// İfadeler, tepkiler ve yeni oyunlar (top, dalga, takla, beşlik, kalp, coşku) + «!hayvan» cevapları ve sonradan eklenen tür.

import { describe, expect, it } from "vitest";
import { Dunya } from "./dunya";
import { tohumlu } from "./rastgele";
import { simgeAdresi, simgeOku, simgeParcala, simgelerOku, twitchSimgeleri, youtubeSimgesi, type Simge } from "./simge";
import { ggMi, tepkiBul } from "./tepki";
import { LUMNI_TURLERI, TURLER, type HayvanBilgisi, type KaynakOlayi } from "./tipler";
import { hayvanKomutu } from "./turSecimi";
import { turSec } from "../kaynak/sohbet";
import { ozet } from "./rastgele";

const bilgi = (kisi: string, tur: HayvanBilgisi["tur"] = "kedi"): KaynakOlayi => ({ tip: "hayvan", bilgi: { kisi, tur, evre: 3, solgun: false } });
let n = 0;
const soz = (kisi: string, metin: string, simgeler?: Simge[]): KaynakOlayi => ({
  tip: "mesaj", id: `e${++n}`, kisi, ad: kisi.toUpperCase(), metin, hedefKisi: null, ...(simgeler ? { simgeler } : {}),
});
const ilerle = (d: Dunya, sn: number) => {
  for (let i = 0; i < Math.round(sn * 30); i++) d.adim(1 / 30);
};
/** Hayvanları indirip yere oturtur. */
function sahne(...kisiler: string[]): Dunya {
  const d = new Dunya({}, tohumlu(3));
  for (const k of kisiler) {
    d.olay(bilgi(k));
    d.olay(soz(k, "."));
  }
  ilerle(d, 5);
  d.efektleriAl();
  return d;
}

describe("ifadeler (simge)", () => {
  it("Twitch etiketinden ad ve kimlik okur; emoji önce gelse de, /me satırında da doğru adı bulur", () => {
    expect(twitchSimgeleri("25:0-4,12-16/1902:6-10", ["Kappa Keepo Kappa"])).toEqual([
      { tur: "tw", kimlik: "25", ad: "Kappa" },
      { tur: "tw", kimlik: "1902", ad: "Keepo" },
    ]);
    // Twitch karakter sayar (UTF-16 değil): 😀 tek karakter.
    expect(twitchSimgeleri("25:2-6", ["😀 Kappa"])).toEqual([{ tur: "tw", kimlik: "25", ad: "Kappa" }]);
    // /me: aralıklar ham metne göre, ACTION sarmalı soyulmuş haliyle denenir.
    expect(twitchSimgeleri("25:0-4", ["Kappa dans eder", "Kappa dans eder"])).toEqual([{ tur: "tw", kimlik: "25", ad: "Kappa" }]);
    const uzun = `emotesv2_${"a".repeat(32)}`;
    expect(twitchSimgeleri(`${uzun}:0-5`, ["catJAM"])).toEqual([{ tur: "tw", kimlik: uzun, ad: "catJAM" }]);
  });

  it("Twitch etiketinde kimlik kalıba uymazsa ya da aralık boşluğa düşerse ifade alınmaz", () => {
    expect(twitchSimgeleri("../x:0-4", ["Kappa"])).toEqual([]);
    expect(twitchSimgeleri("25:0-6", ["Kappa x"])).toEqual([]); // ad boşluk içeremez
    expect(twitchSimgeleri("25:0-4,6-9", ["Kappa Kapp"])).toEqual([]); // iki aralık aynı adı vermeli
    expect(twitchSimgeleri("25:9-20", ["Kappa"])).toEqual([]);
    expect(twitchSimgeleri("25:3-6", ["😀 Kappa"])).toEqual([]); // sözcüğün parçası («appa», «Kapp») ad sayılmaz
    expect(twitchSimgeleri(undefined, ["Kappa"])).toEqual([]);
  });

  it("YouTube özel emojisi yalnız yt3.ggpht.com resmiyle alınır; standart emoji alınmaz", () => {
    const tok = "AbCdEfGhIjKlMnOpQrStUv_-12";
    const ok = { isCustomEmoji: true, shortcuts: [":kedi-dans:"], image: { thumbnails: [{ url: `https://yt3.ggpht.com/${tok}=w24-h24-c-k-nd` }] } };
    expect(youtubeSimgesi(ok)).toEqual({ tur: "yt", kimlik: tok, ad: ":kedi-dans:" });
    expect(youtubeSimgesi({ ...ok, image: { thumbnails: [{ url: `https://kotu.example/${tok}` }] } })).toBeNull();
    expect(youtubeSimgesi({ ...ok, image: { thumbnails: [{ url: `https://yt3.ggpht.com.kotu.example/${tok}` }] } })).toBeNull();
    expect(youtubeSimgesi({ emojiId: "👋", shortcuts: [":wave:"] })).toBeNull();
  });

  it("köprü doğrular: yerel ve kalıba uymayan ifade düşer, en çok 12 geçer", () => {
    expect(simgeOku({ tur: "tw", kimlik: "25", ad: "Kappa" })).toEqual({ tur: "tw", kimlik: "25", ad: "Kappa" });
    expect(simgeOku({ tur: "yerel", kimlik: "olcum", ad: "x" })).toBeNull();
    expect(simgeOku({ tur: "tw", kimlik: "https://kotu.example/a.gif", ad: "x" })).toBeNull();
    expect(simgeOku({ tur: "yt", kimlik: "AbCdEfGhIjKlMnOpQr", ad: "kedi" })).toBeNull(); // YouTube adı «:…:»
    const cok = Array.from({ length: 20 }, (_, i) => ({ tur: "tw", kimlik: String(i + 1), ad: `ad${i}` }));
    expect(simgelerOku(cok)).toHaveLength(12);
    expect(simgelerOku([])).toBeUndefined();
    expect(simgelerOku("x")).toBeUndefined();
  });

  it("resim adresi yalnız platformun sabit kalıbından kurulur", () => {
    expect(simgeAdresi({ tur: "tw", kimlik: "25", ad: "Kappa" }, false, true)).toBe("https://static-cdn.jtvnw.net/emoticons/v2/25/default/dark/1.0");
    expect(simgeAdresi({ tur: "tw", kimlik: "25", ad: "Kappa" }, true, false)).toBe("https://static-cdn.jtvnw.net/emoticons/v2/25/static/dark/2.0");
    expect(simgeAdresi({ tur: "yt", kimlik: "AbCdEfGhIjKlMnOpQr", ad: ":a:" }, false, false)).toBe("https://yt3.ggpht.com/AbCdEfGhIjKlMnOpQr=w48-h48-c-k-nd");
  });

  it("balon metni ifadelere bölünür: Twitch adı tam sözcük, YouTube kısa adı sözcük içinde de; sınırı aşan yazı kalır", () => {
    const k: Simge = { tur: "tw", kimlik: "25", ad: "Kappa" };
    const y: Simge = { tur: "yt", kimlik: "AbCdEfGhIjKlMnOpQr", ad: ":kedi:" };
    expect(simgeParcala("selam Kappa ve Kappalar", [k])).toEqual(["selam ", k, " ve Kappalar"]);
    expect(simgeParcala("hey:kedi::kedi:", [y])).toEqual(["hey", y, y]);
    expect(simgeParcala("Kappa Kappa Kappa", [k], 2)).toEqual([k, " ", k, " Kappa"]);
  });
});

describe("tepki sözcükleri", () => {
  it("duyguyu emojiden, ifade adından, sözcükten ve klavye kahkahasından okur", () => {
    expect(tepkiBul("hahaha")).toBe("gul");
    expect(tepkiBul("sjsjsjsj")).toBe("gul");
    expect(tepkiBul("KEKW")).toBe("gul");
    expect(tepkiBul("çok tatlı ❤️")).toBe("kalp");
    expect(tepkiBul("<3")).toBe("kalp");
    expect(tepkiBul("BibleThump")).toBe("uzgun");
    expect(tepkiBul("vay be 😮")).toBe("vay");
    expect(tepkiBul("🔥🔥")).toBe("ates");
    expect(tepkiBul("GG")).toBe("alkis");
    expect(tepkiBul("iyi geceler")).toBe("uyku");
    expect(tepkiBul("iyi akşamlar")).toBe("selam");
    expect(tepkiBul("bugün hava güzel")).toBeNull();
    expect(tepkiBul("kekik aldım")).toBeNull();
    expect(tepkiBul("tşkler")).toBeNull(); // sessizsiz kısaltma kahkaha değil
    expect(tepkiBul("kdşmm")).toBeNull();
  });

  it("«gg» yalnız tek başına sözcükse", () => {
    expect(ggMi("GG wp")).toBe(true);
    expect(ggMi("eggplant")).toBe(false);
  });
});

describe("tepki ve coşku sahnede", () => {
  it("gülen izleyicinin hayvanı güler; arka arkaya yazınca tepki 2 sn'de birden sık olmaz", () => {
    const d = sahne("a");
    const h = d.hayvanlar.get("a")!;
    d.olay(soz("a", "hahaha"));
    expect(h.durum).toBe("guluyor");
    expect(d.efektleriAl().filter((e) => e.tip === "ha")).toHaveLength(1);
    d.olay(soz("a", "hahaha"));
    expect(d.efektleriAl().filter((e) => e.tip === "ha")).toHaveLength(0);
    ilerle(d, 2.1);
    d.efektleriAl();
    d.olay(soz("a", "😂"));
    expect(d.efektleriAl().filter((e) => e.tip === "ha")).toHaveLength(1);
  });

  it("geçmiş satırı tepki vermez", () => {
    const d = sahne("a");
    d.olay({ ...(soz("a", "hahaha") as Extract<KaynakOlayi, { tip: "mesaj" }>), gecmis: true });
    expect(d.efektleriAl().some((e) => e.tip === "ha")).toBe(false);
  });

  it("dört kişi birkaç saniyede aynı şeye gülünce coşku: hepsi birlikte zıplar, sonra 30 sn tekrarlanmaz", () => {
    const d = sahne("a", "b", "c", "e");
    for (const k of ["a", "b", "c"]) d.olay(soz(k, "hahaha"));
    expect(d.efektleriAl().some((e) => e.tip === "cosku")).toBe(false);
    d.olay(soz("e", "LUL"));
    const c = d.efektleriAl().find((e) => e.tip === "cosku");
    expect(c).toMatchObject({ tepki: "gul" });
    expect(c && c.tip === "cosku" ? c.xler.length : 0).toBe(4);
    ilerle(d, 0.5);
    expect([...d.hayvanlar.values()].filter((h) => h.y > 0).length).toBeGreaterThanOrEqual(3);
    ilerle(d, 3);
    for (const k of ["a", "b", "c", "e"]) d.olay(soz(k, "hahaha"));
    expect(d.efektleriAl().some((e) => e.tip === "cosku")).toBe(false);
  });

  it("ifadeli söz balonda ifadeleriyle durur", () => {
    const d = sahne("a");
    const k: Simge = { tur: "tw", kimlik: "25", ad: "Kappa" };
    d.olay(soz("a", "selam Kappa", [k]));
    expect(d.hayvanlar.get("a")!.balon).toMatchObject({ metin: "selam Kappa", simgeler: [k] });
  });
});

describe("oyunlar", () => {
  it("«!takla» havada döner, yere inince durur", () => {
    const d = sahne("a");
    const h = d.hayvanlar.get("a")!;
    d.olay(soz("a", "!takla"));
    expect(h.durum).toBe("takla");
    ilerle(d, 0.2);
    expect(h.y).toBeGreaterThan(0);
    ilerle(d, 2);
    expect(h.y).toBe(0);
    expect(h.durum).not.toBe("takla");
  });

  it("«!top»: ilk yazan topu getirir, sonraki koşup vurur; dokunulmayan top bir süre sonra kaybolur", () => {
    const d = sahne("a", "b");
    d.olay(soz("a", "!top"));
    expect(d.top).not.toBeNull();
    ilerle(d, 3); // top yere düşüp durur
    const x0 = d.top!.x;
    d.olay(soz("b", "!top"));
    expect(d.hayvanlar.get("b")!.durum).toBe("kosuyor");
    ilerle(d, 6);
    expect(d.top!.x).not.toBeCloseTo(x0, 1);
    ilerle(d, 60);
    expect(d.top).toBeNull();
  });

  it("herkes gidince duran top sahneyi tam hızda çizdirmez", () => {
    const d = sahne("a");
    d.olay(soz("a", "!top"));
    d.olay({ tip: "hayvansiz", kisi: "a" });
    ilerle(d, 8);
    expect(d.hayvanlar.size).toBe(0);
    expect(d.top).not.toBeNull();
    expect(d.etkinlik()).toBe("bosta");
  });

  it("«!dalga»: katılanlar soldan sağa sırayla zıplar, 20 sn içinde yenisi başlamaz", () => {
    const d = sahne("a", "b", "c");
    d.olay(soz("a", "!dalga"));
    expect(d.hayvanlar.get("a")!.balon?.metin).toContain("!dalga");
    d.olay(soz("b", "!dalga"));
    d.olay(soz("c", "!dalga"));
    ilerle(d, 6.2);
    expect(d.efektleriAl().some((e) => e.tip === "pat" && e.metin === "DALGA!")).toBe(true);
    ilerle(d, 3);
    d.olay(soz("b", "!dalga"));
    expect(d.hayvanlar.get("b")!.balon?.metin ?? "").not.toContain("Dalga");
  });

  it("«!beşlik @ad» koşup çak yapar", () => {
    const d = sahne("a", "b");
    d.olay(soz("a", "!beşlik @B"));
    expect(d.hayvanlar.get("a")!.durum).toBe("kosuyor");
    let sap = false;
    for (let i = 0; i < 12 * 10 && !sap; i++) {
      ilerle(d, 0.1);
      sap = d.efektleriAl().some((e) => e.tip === "pat" && e.metin === "ŞAP!");
    }
    expect(sap).toBe(true);
  });

  it("«!kalp @ad» kalpleri ona uçurur", () => {
    const d = sahne("a", "b");
    const a = d.hayvanlar.get("a")!;
    const b = d.hayvanlar.get("b")!;
    d.olay(soz("a", "!kalp @B"));
    expect(d.efektleriAl().find((e) => e.tip === "kalpOk")).toEqual({ tip: "kalpOk", x1: a.x, x2: b.x });
  });

  it("üç kişi aynı anda dans edince parti", () => {
    const d = sahne("a", "b", "c");
    for (const k of ["a", "b", "c"]) d.olay(soz(k, "!dans"));
    expect(d.efektleriAl().some((e) => e.tip === "pat" && e.metin === "PARTİ!")).toBe(true);
  });
});

describe("«!hayvan» ve fok", () => {
  it("tür yazmayan ya da olmayan tür yazan, hayvan listesinin adresini görür", () => {
    const d = sahne("a");
    d.olay(soz("a", "!hayvan"));
    expect(d.hayvanlar.get("a")!.balon?.metin).toBe(`${TURLER.length} hayvan var, liste: tipis.kshup.com/hayvanlar`);
    d.olay(soz("a", "!hayvan ejderha"));
    expect(d.hayvanlar.get("a")!.balon?.metin).toContain("tipis.kshup.com/hayvanlar");
  });

  it("fok seçilebilir; seçtiği türe dönen hayvan bunu söyler", () => {
    expect(hayvanKomutu("!hayvan fok")).toBe("fok");
    expect(hayvanKomutu("!hayvan Fok balığı")).toBe("fok");
    const d = new Dunya({}, tohumlu(3));
    d.olay(bilgi("a", "fok"));
    d.olay(soz("a", "!hayvan fok"));
    expect(d.hayvanlar.get("a")!.balon?.metin).toBe("Fok balığı oldum! ✨");
  });

  it("yeni tür kimsenin hayvanını değiştirmez: kimlikten atama Lumni'nin 28 türüyle", () => {
    expect(LUMNI_TURLERI).toHaveLength(28);
    for (const k of ["twitch:7", "yt:UCaaaa", "lumni:abc", "kick:ayse", "x"]) {
      expect(turSec(k)).toBe(LUMNI_TURLERI[ozet(k) % 28]);
    }
    expect(turSec("x", "fok")).toBe("fok");
  });
});
