// Yayıncının «!parti»si: yayıncı yalnız platformun kendi işaretinden tanınır; parti olayı köprüden geçer.

import { describe, expect, it } from "vitest";
import type { KaynakOlayi } from "../cekirdek/tipler";
import { Merkez } from "../merkez/merkez";
import { olayOku } from "./kopru";
import { Suru, bellekHafizasi } from "./sohbet";
import { ircSatiriOku, twitchOlayi } from "./twitch";
import { youtubeEylemi } from "./youtube";

describe("yayıncı işareti", () => {
  const tw = (s: string) => twitchOlayi(ircSatiriOku(s)!);

  it("Twitch: oda kimliği yazanınkiyle aynıysa ya da «broadcaster» rozeti varsa yayıncı", () => {
    expect(tw("@room-id=7;user-id=7;display-name=Kanal :kanal!kanal@x PRIVMSG #kanal :!parti")).toMatchObject({ satir: { yayinci: true } });
    expect(tw("@badges=subscriber/12,broadcaster/1;room-id=;user-id=7 :kanal!kanal@x PRIVMSG #kanal :!parti")).toMatchObject({ satir: { yayinci: true } });
    // İzleyici: başka kimlik, moderatör rozeti yayıncı sayılmaz; görünen ad da sayılmaz.
    const izleyici = tw("@badges=moderator/1;room-id=7;user-id=8;display-name=Kanal :kanal2!kanal2@x PRIVMSG #kanal :!parti");
    expect(izleyici).toMatchObject({ satir: { tur: "soz" } });
    expect(izleyici).not.toMatchObject({ satir: { yayinci: true } });
  });

  it("YouTube: yalnız «sahip» rozeti yayıncıdır", () => {
    const satir = (rozet?: string) => youtubeEylemi({ addChatItemAction: { item: { liveChatTextMessageRenderer: {
      id: "C1", authorExternalChannelId: "UCaaaaaaaaaaaaaaaaaaaaaa", authorName: { simpleText: "Kanal" }, message: { runs: [{ text: "!parti" }] },
      ...(rozet ? { authorBadges: [{ liveChatAuthorBadgeRenderer: { icon: { iconType: rozet } } }] } : {}),
    } } } });
    expect(satir("OWNER")).toMatchObject({ satir: { yayinci: true } });
    expect(satir("MODERATOR")).not.toMatchObject({ satir: { yayinci: true } });
    expect(satir()).not.toMatchObject({ satir: { yayinci: true } });
  });
});

describe("partinin yolu", () => {
  const sohbet = () => {
    const olaylar: KaynakOlayi[] = [];
    const s = new Suru("t", bellekHafizasi(), () => (o) => olaylar.push(o));
    return { s, olaylar };
  };

  it("yayıncının «!parti»si sözünden sonra parti olayı yollar; izleyicininki yollamaz", () => {
    const { s, olaylar } = sohbet();
    s.isle({ tur: "soz", kisi: "twitch:7", ad: "Kanal", metin: "!parti", adet: 1, yayinci: true });
    expect(olaylar.map((o) => o.tip)).toEqual(["hayvan", "mesaj", "parti"]);
    olaylar.length = 0;
    s.isle({ tur: "soz", kisi: "twitch:8", ad: "Ayşe", metin: "!parti", adet: 1 });
    expect(olaylar.map((o) => o.tip)).toEqual(["hayvan", "mesaj"]);
    olaylar.length = 0;
    s.isle({ tur: "soz", kisi: "twitch:7", ad: "Kanal", metin: "parti var mı", adet: 1, yayinci: true });
    expect(olaylar.some((o) => o.tip === "parti")).toBe(false);
  });

  it("«yalnız sahipler» seçiliyken yayıncının hayvanı inmese de parti başlar", () => {
    const { s, olaylar } = sohbet();
    s.isle({ tur: "soz", kisi: "7", ad: "Kanal", metin: "!parti", adet: 1, yayinci: true }, null, true);
    expect(olaylar.map((o) => o.tip)).toEqual(["parti"]);
  });

  it("köprü, şerit ve OBS süzgeci parti olayını geçirir", () => {
    expect(olayOku({ tip: "parti" })).toEqual({ tip: "parti" });
    expect(olayOku({ tip: "parti", kotu: "<script>" })).toEqual({ tip: "parti" });
  });

  it("tepsideki «Parti başlat» bütün dinleyicilere gider, sonradan açılan sayfaya yollanmaz", () => {
    const m = new Merkez();
    const gelen: KaynakOlayi[] = [];
    m.dinle({ olay: (o) => gelen.push(o), durum: () => {} });
    m.partiBaslat();
    expect(gelen).toEqual([{ tip: "parti" }]);
    const sonraki: KaynakOlayi[] = [];
    m.dinle({ olay: (o) => sonraki.push(o), durum: () => {} });
    expect(sonraki.some((o) => o.tip === "parti")).toBe(false);
  });
});

describe("site demosu", () => {
  it("sitede yayıncı ziyaretçidir: «!parti»si partiyi başlatır, sıradan sözü başlatmaz", async () => {
    const { DemoKaynak } = await import("./demo");
    const d = new DemoKaynak({ kisiSayisi: 2, aralik: 100000, ilkGecikme: 100000 });
    const olaylar: KaynakOlayi[] = [];
    d.baslat((o) => olaylar.push(o));
    d.ziyaretci("selam");
    expect(olaylar.some((o) => o.tip === "parti")).toBe(false);
    d.ziyaretci("!parti");
    expect(olaylar.at(-1)).toEqual({ tip: "parti" });
    d.durdur();
  });
});
