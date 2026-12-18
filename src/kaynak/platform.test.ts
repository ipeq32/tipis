import { afterEach, describe, expect, it, vi } from "vitest";
import type { KaynakOlayi } from "../cekirdek/tipler";
import { Kova, Merkez, durumlariBirlestir, sozuSinirla } from "../merkez/merkez";
import { Suru, bellekHafizasi, kisiKimligi } from "./sohbet";
import { SsnOturumKaynak, htmlYazi, ssnAktarimSatiri, ssnOturumu } from "./ssnOturum";
import type { BaglantiDurumu } from "./tipler";
import { TwitchKaynak, ircSatiriOku, twitchKanali, twitchOlayi, type Soket } from "./twitch";
import { YoutubeKaynak, canliYayinOku, sohbetCevabiOku, sohbetSayfasiOku, youtubeEylemi, youtubeHedefi } from "./youtube";

class SahteSoket implements Soket {
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  giden: string[] = [];
  kapandi = false;
  constructor(readonly adres: string) {}
  send(v: string) {
    this.giden.push(v);
  }
  close() {
    this.kapandi = true;
  }
  gelen(v: string) {
    this.onmessage?.({ data: v });
  }
}

const bekle = (ms = 0) => new Promise((r) => setTimeout(r, ms));
afterEach(() => vi.useRealTimers());

describe("Suru", () => {
  it("aynı hayvan bilgisini 20 dakikada bir yeniden yollar; yasaklananın hayvanı tablodan düşmüş olsa da kalkar", () => {
    vi.useFakeTimers();
    const olaylar: KaynakOlayi[] = [];
    const s = new Suru("t", bellekHafizasi(), () => (o) => olaylar.push(o));
    const satir = { tur: "soz" as const, kisi: "twitch:1", ad: "Ayşe", metin: "selam", adet: 1 };
    s.isle(satir);
    s.isle(satir);
    expect(olaylar.filter((o) => o.tip === "hayvan")).toHaveLength(1);
    vi.advanceTimersByTime(21 * 60_000);
    s.isle(satir);
    expect(olaylar.filter((o) => o.tip === "hayvan")).toHaveLength(2);
    s.kisiyiTemizle("twitch:99", true); // hiç görülmemiş
    expect(olaylar.at(-1)).toEqual({ tip: "hayvansiz", kisi: "twitch:99" });
  });
});

describe("söz sınırı", () => {
  it("fazlası düşmez, balonsuz iner; komut hep geçer; kova zamanla dolar", () => {
    const kova = new Kova(6, 3);
    const soz = (metin: string) => ({ tip: "mesaj" as const, id: metin, kisi: "twitch:1", ad: "Ayşe", metin, hedefKisi: null });
    const t = 1_000_000;
    expect([1, 2, 3, 4].map((i) => sozuSinirla(soz(`s${i}`), kova, t).gecmis)).toEqual([undefined, undefined, undefined, true]);
    expect(sozuSinirla(soz("  !kabul"), kova, t).gecmis).toBeUndefined();
    expect(sozuSinirla(soz("s5"), kova, t + 200).gecmis).toBeUndefined(); // 0,2 sn'de 1,2 jeton
  });
});

describe("Merkez", () => {
  it("kayıtlı (dönüştürülmüş) platform değerleriyle de bağlanır", async () => {
    const getir = (async () => new Response("")) as unknown as typeof fetch;
    const m = new Merkez();
    for (const youtube of ["video:4t4AQ15yj1M", "channel/UCSJ4gkVC6NrvII8umztf0Ow", "@LofiGirl", "https://youtu.be/4t4AQ15yj1M"]) {
      m.baslat({ anahtar: null, youtube, getir });
      expect(m.kaynakDurumlari.map((k) => k.ad)).toEqual(["YouTube"]);
    }
    m.durdur();
    m.baslat({ anahtar: null });
    expect(m.durum).toMatchObject({ tip: "hata" });
    m.durdur();
  });
});

describe("kisiKimligi", () => {
  it("platform önekli; 64 karakteri aşanı özetler", () => {
    expect(kisiKimligi("twitch", "12345")).toBe("twitch:12345");
    const uzun = kisiKimligi("kick", "x".repeat(80));
    expect(uzun.length).toBeLessThanOrEqual(64);
    expect(uzun).toBe(kisiKimligi("kick", "x".repeat(80)));
    expect(uzun).not.toBe(kisiKimligi("kick", "y".repeat(80)));
  });
});

describe("Twitch", () => {
  it("kanal adını her biçimden çıkarır", () => {
    expect(twitchKanali("Ayse_42")).toBe("ayse_42");
    expect(twitchKanali("#ayse")).toBe("ayse");
    expect(twitchKanali("https://www.twitch.tv/Ayse/videos")).toBe("ayse");
    expect(twitchKanali("twitch.tv/ayse")).toBe("ayse");
    expect(twitchKanali("https://www.twitch.tv/popout/ayse/chat?popout=")).toBe("ayse");
    expect(twitchKanali(twitchKanali("#Ayse")!)).toBe("ayse");
    expect(twitchKanali("ay se")).toBeNull();
    expect(twitchKanali("")).toBeNull();
  });

  it("IRC satırını etiketleriyle ayrıştırır (kaçışlar çözülür)", () => {
    const m = ircSatiriOku("@display-name=Ay\\sşe;id=abc;user-id=7 :ayse!ayse@ayse.tmi.twitch.tv PRIVMSG #kanal :merhaba : dünya\r\n");
    expect(m).toEqual({ etiket: { "display-name": "Ay şe", id: "abc", "user-id": "7" }, onEk: "ayse!ayse@ayse.tmi.twitch.tv", komut: "PRIVMSG", parametreler: ["#kanal"], metin: "merhaba : dünya" });
    expect(ircSatiriOku("PING :tmi.twitch.tv")).toMatchObject({ komut: "PING", metin: "tmi.twitch.tv" });
    expect(ircSatiriOku("")).toBeNull();
  });

  it("söz, /me, bits, abonelik, silme ve yasak olaya dönüşür", () => {
    const oku = (s: string) => twitchOlayi(ircSatiriOku(s)!);
    expect(oku("@display-name=Ayşe;id=m1;user-id=7 :ayse!ayse@x PRIVMSG #k :selam")).toEqual({
      tur: "satir",
      satir: { tur: "soz", kisi: "twitch:7", ad: "Ayşe", metin: "selam", adet: 1, mesajKimligi: "m1" },
    });
    expect(oku("@user-id=7 :ayse!ayse@x PRIVMSG #k :\u0001ACTION dans eder\u0001")).toMatchObject({ satir: { ad: "ayse", metin: "dans eder" } });
    expect(oku("@bits=500;display-name=Mert;user-id=8 :mert!mert@x PRIVMSG #k :Cheer500")).toMatchObject({ satir: { tur: "ikram", kisi: "twitch:8", adet: 5 } });
    // Yerel ifadeler: yalnız kimlik + ad (adres sahnede sabit kalıptan kurulur); /me satırında da.
    expect(oku("@emotes=25:6-10;display-name=Ayşe;id=m2;user-id=7 :ayse!ayse@x PRIVMSG #k :selam Kappa")).toMatchObject({
      satir: { metin: "selam Kappa", simgeler: [{ tur: "tw", kimlik: "25", ad: "Kappa" }] },
    });
    expect(oku("@emotes=25:0-4;user-id=7 :ayse!ayse@x PRIVMSG #k :\u0001ACTION Kappa dans\u0001")).toMatchObject({
      satir: { metin: "Kappa dans", simgeler: [{ tur: "tw", kimlik: "25", ad: "Kappa" }] },
    });
    // 7TV/BTTV ifadeleri (KEKW) Twitch etiketinde yok: yazı olarak kalır.
    const kekw = oku("@emotes=;user-id=7 :ayse!ayse@x PRIVMSG #k :KEKW");
    expect(kekw).toMatchObject({ satir: { metin: "KEKW" } });
    expect(kekw?.tur === "satir" ? kekw.satir : null).not.toHaveProperty("simgeler");
    expect(oku("@msg-id=submysterygift;msg-param-mass-gift-count=10;display-name=Can;user-id=9 :tmi.twitch.tv USERNOTICE #k")).toMatchObject({ satir: { tur: "ikram", adet: 10 } });
    expect(oku("@msg-id=raid;display-name=Can;user-id=9 :tmi.twitch.tv USERNOTICE #k")).toBeNull();
    expect(oku("@msg-id=sub;login=can;display-name=;user-id=9 :tmi.twitch.tv USERNOTICE #k")).toMatchObject({ satir: { ad: "can" } });
    expect(oku("@msg-id=subgift;msg-param-community-gift-id=123;display-name=Can;user-id=9 :tmi.twitch.tv USERNOTICE #k")).toBeNull();
    expect(oku("@target-msg-id=m1 :tmi.twitch.tv CLEARMSG #k :selam")).toEqual({ tur: "sil", mesajKimligi: "m1" });
    expect(oku("@target-user-id=7 :tmi.twitch.tv CLEARCHAT #k :ayse")).toEqual({ tur: "temizle", kisi: "twitch:7", yasak: true });
    expect(oku("@ban-duration=600;target-user-id=7 :tmi.twitch.tv CLEARCHAT #k :ayse")).toEqual({ tur: "temizle", kisi: "twitch:7", yasak: false });
    expect(oku(":tmi.twitch.tv CLEARCHAT #k")).toBeNull();
  });

  it("anonim bağlanır, PING'e cevap verir, sözü sahneye, silineni ve yasaklananı kaldırır", async () => {
    let soket: SahteSoket | null = null;
    const olaylar: KaynakOlayi[] = [];
    const durumlar: BaglantiDurumu[] = [];
    const k = new TwitchKaynak("kanal", (d) => durumlar.push(d), bellekHafizasi(), (a) => (soket = new SahteSoket(a)));
    k.baslat((o) => olaylar.push(o));
    const s = soket as unknown as SahteSoket;
    expect(s.adres).toBe("wss://irc-ws.chat.twitch.tv:443");
    s.onopen?.();
    expect(s.giden[0]).toBe("CAP REQ :twitch.tv/tags twitch.tv/commands");
    expect(s.giden[2]).toMatch(/^NICK justinfan\d+$/);
    expect(s.giden[3]).toBe("JOIN #kanal");
    s.gelen("PING :tmi.twitch.tv\r\n@room-id=1 :tmi.twitch.tv ROOMSTATE #kanal\r\n");
    expect(s.giden.at(-1)).toBe("PONG :tmi.twitch.tv");
    expect(durumlar.at(-1)).toEqual({ tip: "bagli", kanalAdi: "Twitch" });
    s.gelen("@display-name=Ayşe;id=m1;user-id=7 :ayse!ayse@x PRIVMSG #kanal :!hayvan panda\r\n");
    expect(olaylar.map((o) => o.tip)).toEqual(["hayvan", "mesaj"]);
    expect(olaylar[0]).toMatchObject({ bilgi: { kisi: "twitch:7", tur: "panda", evre: 1 } });
    const mesaj = olaylar[1] as Extract<KaynakOlayi, { tip: "mesaj" }>;
    expect(mesaj).toMatchObject({ kisi: "twitch:7", ad: "Ayşe" });
    s.gelen("@target-msg-id=m1 :tmi.twitch.tv CLEARMSG #kanal :x\r\n");
    expect(olaylar.at(-1)).toEqual({ tip: "sil", id: mesaj.id });
    s.gelen("@display-name=Ayşe;id=m2;user-id=7 :ayse!ayse@x PRIVMSG #kanal :yine ben\r\n");
    s.gelen("@target-user-id=7 :tmi.twitch.tv CLEARCHAT #kanal :ayse\r\n");
    expect(olaylar.slice(-2).map((o) => o.tip)).toEqual(["sil", "hayvansiz"]);
    k.durdur();
    expect(s.kapandi).toBe(true);
  });
});

describe("YouTube", () => {
  it("hedefi her biçimden çıkarır", () => {
    expect(youtubeHedefi("@LofiGirl")).toBe("@LofiGirl");
    expect(youtubeHedefi("https://www.youtube.com/@LofiGirl/live")).toBe("@LofiGirl");
    expect(youtubeHedefi("youtube.com/@LofiGirl")).toBe("@LofiGirl");
    expect(youtubeHedefi("https://www.youtube.com/watch?v=4t4AQ15yj1M&t=3")).toBe("video:4t4AQ15yj1M");
    expect(youtubeHedefi("https://youtu.be/4t4AQ15yj1M")).toBe("video:4t4AQ15yj1M");
    expect(youtubeHedefi("https://www.youtube.com/live/4t4AQ15yj1M?si=x")).toBe("video:4t4AQ15yj1M");
    expect(youtubeHedefi("https://www.youtube.com/channel/UCSJ4gkVC6NrvII8umztf0Ow")).toBe("channel/UCSJ4gkVC6NrvII8umztf0Ow");
    expect(youtubeHedefi("kanaladi123")).toBe("@kanaladi123"); // çıplak 11 harf: kanal, yayın değil
    expect(youtubeHedefi("lofigirl")).toBe("@lofigirl");
    for (const h of ["@LofiGirl", "video:4t4AQ15yj1M", "channel/UCSJ4gkVC6NrvII8umztf0Ow", "c/lofi", "user/lofi"]) expect(youtubeHedefi(h)).toBe(h);
    expect(youtubeHedefi("https://example.com/@x")).toBeNull();
    expect(youtubeHedefi("")).toBeNull();
  });

  it("canlı yayını ve sohbetin «Live chat» devamını sayfadan okur", () => {
    expect(canliYayinOku('<link rel="canonical" href="https://www.youtube.com/watch?v=4t4AQ15yj1M"> "isLiveNow":true')).toBe("4t4AQ15yj1M");
    expect(canliYayinOku('<link rel="canonical" href="https://www.youtube.com/watch?v=4t4AQ15yj1M"> "isLiveNow":false')).toBeNull();
    expect(canliYayinOku('<link rel="canonical" href="https://www.youtube.com/@x">')).toBeNull();
    const veri = {
      contents: {
        liveChatRenderer: {
          continuations: [{ invalidationContinuationData: { continuation: "ILK" } }],
          header: { liveChatHeaderRenderer: { viewSelector: { sortFilterSubMenuRenderer: { subMenuItems: [
            { title: "Top chat", continuation: { reloadContinuationData: { continuation: "UST" } } },
            { title: "Live chat", continuation: { reloadContinuationData: { continuation: "HEPSI" } } },
          ] } } } },
        },
      },
    };
    const html = `<script>ytcfg.set({"INNERTUBE_CLIENT_VERSION":"2.2026"});</script><script>window["ytInitialData"] = ${JSON.stringify(veri)};</script>`;
    expect(sohbetSayfasiOku(html)).toEqual({ devam: "HEPSI", istemci: "2.2026" });
    expect(sohbetSayfasiOku("<html>sohbet kapalı</html>")).toBeNull();
  });

  it("eylemleri olaya çevirir", () => {
    const yazi = { addChatItemAction: { item: { liveChatTextMessageRenderer: {
      id: "Ch1", authorExternalChannelId: "UCaaaaaaaaaaaaaaaaaaaaaa", authorName: { simpleText: "@Ayşe" },
      message: { runs: [{ text: "selam " }, { emoji: { emojiId: "👋" } }, { emoji: { isCustomEmoji: true, shortcuts: [":kedi:"] } }] },
    } } } };
    expect(youtubeEylemi(yazi)).toEqual({ tur: "satir", satir: { tur: "soz", kisi: "yt:UCaaaaaaaaaaaaaaaaaaaaaa", ad: "Ayşe", metin: "selam 👋:kedi:", adet: 1, mesajKimligi: "Ch1" } });
    expect(youtubeEylemi({ addChatItemAction: { item: { liveChatPaidMessageRenderer: { authorExternalChannelId: "UCb", authorName: { simpleText: "Mert" } } } } }))
      .toMatchObject({ satir: { tur: "ikram", kisi: "yt:UCb", adet: 1 } });
    expect(youtubeEylemi({ addChatItemAction: { item: { liveChatSponsorshipsGiftPurchaseAnnouncementRenderer: {
      authorExternalChannelId: "UCc",
      header: { liveChatSponsorshipsHeaderRenderer: { authorName: { simpleText: "Can" }, primaryText: { runs: [{ text: "Gifted " }, { text: "5" }, { text: " memberships" }] } } },
    } } } })).toMatchObject({ satir: { tur: "ikram", kisi: "yt:UCc", ad: "Can", adet: 5 } });
    const tok = "AbCdEfGhIjKlMnOpQrStUv_-12";
    expect(youtubeEylemi({ addChatItemAction: { item: { liveChatTextMessageRenderer: {
      id: "Ch2", authorExternalChannelId: "UCaaaaaaaaaaaaaaaaaaaaaa", authorName: { simpleText: "Ayşe" },
      message: { runs: [{ text: "hey " }, { emoji: { isCustomEmoji: true, shortcuts: [":kedi-dans:"], image: { thumbnails: [{ url: `https://yt3.ggpht.com/${tok}=w24-h24-c-k-nd` }] } } }] },
    } } } })).toMatchObject({ satir: { metin: "hey :kedi-dans:", simgeler: [{ tur: "yt", kimlik: tok, ad: ":kedi-dans:" }] } });
    expect(youtubeEylemi({ markChatItemAsDeletedAction: { targetItemId: "Ch1" } })).toEqual({ tur: "sil", mesajKimligi: "Ch1" });
    expect(youtubeEylemi({ markChatItemsByAuthorAsDeletedAction: { externalChannelId: "UCb" } })).toEqual({ tur: "temizle", kisi: "yt:UCb", yasak: true });
    expect(youtubeEylemi({ addLiveChatTickerItemAction: {} })).toBeNull();
    expect(sohbetCevabiOku({ continuationContents: { liveChatContinuation: { actions: [yazi], continuations: [{ timedContinuationData: { continuation: "C2", timeoutMs: 5000 } }] } } }))
      .toEqual({ eylemler: [yazi], devam: "C2", bekle: 5000 });
    expect(sohbetCevabiOku({})).toEqual({ eylemler: [], devam: null, bekle: 3000 });
  });

  it("kanalın canlı yayınını bulur, sohbeti okur; yayın bitince yenisini bekler", async () => {
    const istenen: string[] = [];
    const sohbet = { contents: { liveChatRenderer: { continuations: [{ invalidationContinuationData: { continuation: "C1" } }] } } };
    const soz = (id: string, kanal: string, ad: string, metin: string) => ({ addChatItemAction: { item: { liveChatTextMessageRenderer: { id, authorExternalChannelId: kanal, authorName: { simpleText: ad }, message: { simpleText: metin } } } } });
    const cevaplar: unknown[] = [
      // İlk cevap son dakikaların geçmişi: sayılmaz, inmez.
      { continuationContents: { liveChatContinuation: { continuations: [{ invalidationContinuationData: { continuation: "C2", timeoutMs: 1 } }], actions: [soz("eski", "UCb", "Mert", "eski söz")] } } },
      { continuationContents: { liveChatContinuation: { continuations: [{ invalidationContinuationData: { continuation: "C3", timeoutMs: 1 } }], actions: [soz("m", "UCa", "Ayşe", "selam")] } } },
      { continuationContents: {} },
    ];
    const getir = (async (u: string | URL | Request) => {
      const adres = String(u);
      istenen.push(adres.replace("https://www.youtube.com", ""));
      if (adres.endsWith("/@kanal/live")) return new Response('<link rel="canonical" href="https://www.youtube.com/watch?v=AAAAAAAAAAA"> "isLiveNow":true');
      if (adres.includes("/live_chat?")) return new Response(`"INNERTUBE_CLIENT_VERSION":"2.1" <script>var ytInitialData = ${JSON.stringify(sohbet)};</script>`);
      return new Response(JSON.stringify(cevaplar.shift() ?? {}));
    }) as typeof fetch;
    const olaylar: KaynakOlayi[] = [];
    const durumlar: BaglantiDurumu[] = [];
    const k = new YoutubeKaynak("@kanal", (d) => durumlar.push(d), bellekHafizasi(), getir);
    k.baslat((o) => olaylar.push(o));
    for (let i = 0; i < 80 && !durumlar.some((d) => d.tip === "baglaniyor" && d.not?.includes("bitti")); i++) await bekle(100);
    k.durdur();
    expect(istenen.slice(0, 3)).toEqual(["/@kanal/live", "/live_chat?is_popout=1&v=AAAAAAAAAAA", "/youtubei/v1/live_chat/get_live_chat?prettyPrint=false"]);
    expect(olaylar.map((o) => o.tip)).toEqual(["hayvan", "mesaj"]);
    expect(olaylar[1]).toMatchObject({ kisi: "yt:UCa", ad: "Ayşe", metin: "selam" });
    expect(durumlar).toContainEqual({ tip: "bagli", kanalAdi: "YouTube" });
    expect(durumlar.at(-1)).toEqual({ tip: "baglaniyor", not: "YouTube yayını bitti; yeni yayın bekleniyor." });
  }, 15_000);

  it("kanalda canlı yayın yoksa bekler", async () => {
    const getir = (async () => new Response('<link rel="canonical" href="https://www.youtube.com/@kanal">')) as typeof fetch;
    const durumlar: BaglantiDurumu[] = [];
    const k = new YoutubeKaynak("@kanal", (d) => durumlar.push(d), bellekHafizasi(), getir);
    k.baslat(() => {});
    await bekle(50);
    k.durdur();
    expect(durumlar.at(-1)).toEqual({ tip: "baglaniyor", not: "YouTube'da şu an canlı yayın yok; yayın başlayınca bağlanır." });
  });
});

describe("Social Stream Ninja oturumu", () => {
  it("oturum kimliğini çıkarır", () => {
    expect(ssnOturumu("  aBc123_x ")).toBe("aBc123_x");
    expect(ssnOturumu("https://socialstream.ninja/dock.html?session=aBc123&lang=tr")).toBe("aBc123");
    expect(ssnOturumu("bir şey")).toBeNull();
    expect(ssnOturumu("https://socialstream.ninja/?session=%E0%A4%A")).toBeNull(); // bozuk kodlama atmaz
    expect(ssnOturumu(ssnOturumu("x?session=aBc123")!)).toBe("aBc123");
  });

  it("HTML'yi düz yazıya çevirir", () => {
    expect(htmlYazi('selam <img src="x.png" alt="Kappa"> <b>dünya</b> &amp; &#128075;<br>son')).toBe("selam Kappa dünya & 👋 son");
  });

  it("satırı platform önekli kişiye çevirir; doğrudan bağlı platformu atlar", () => {
    expect(ssnAktarimSatiri({ chatname: "Ayşe", chatmessage: "selam <b>kick</b>", userid: "55", type: "kick" }))
      .toEqual({ tur: "soz", kisi: "kick:55", ad: "Ayşe", metin: "selam kick", adet: 1 });
    expect(ssnAktarimSatiri({ chatname: "Mert", chatmessage: "x", type: "tiktok" })).toMatchObject({ kisi: "tiktok:ad:mert" });
    expect(ssnAktarimSatiri({ chatname: "Can", chatmessage: "", hasDonation: "5 TL", type: "kick", userid: 3 })).toMatchObject({ tur: "ikram", kisi: "kick:3" });
    expect(ssnAktarimSatiri({ chatname: "Ayşe", chatmessage: "x", type: "twitch" }, new Set(["twitch"]))).toBeNull();
  });

  it("oturumun sohbet kanalını dinler, satırları sahneye yollar", () => {
    let soket: SahteSoket | null = null;
    const olaylar: KaynakOlayi[] = [];
    const durumlar: BaglantiDurumu[] = [];
    const k = new SsnOturumKaynak("oturum1", (d) => durumlar.push(d), bellekHafizasi(), new Set(["twitch"]), (a) => (soket = new SahteSoket(a)));
    k.baslat((o) => olaylar.push(o));
    const s = soket as unknown as SahteSoket;
    expect(s.adres).toBe("wss://io.socialstream.ninja/join/oturum1/4");
    s.onopen?.();
    expect(durumlar.at(-1)).toEqual({ tip: "bagli", kanalAdi: "Social Stream Ninja" });
    s.gelen(JSON.stringify({ chatname: "Ayşe", chatmessage: "selam", userid: "55", type: "kick" }));
    s.gelen(JSON.stringify([{ chatname: "Mert", chatmessage: "x", type: "twitch" }, { chatname: "Can", chatmessage: "hey", type: "tiktok", userid: "c" }]));
    s.gelen("bozuk");
    expect(olaylar.filter((o) => o.tip === "mesaj").map((o) => (o as { kisi: string }).kisi)).toEqual(["kick:55", "tiktok:c"]);
    expect(s.giden).toEqual([]); // SSN'e hiçbir şey yollanmaz
    k.durdur();
  });

  it("açılıp hemen kapanan bağlantıda bekleme artar; mesaj gelmezse yayıncıya ayar hatırlatılır", () => {
    vi.useFakeTimers();
    const soketler: SahteSoket[] = [];
    const durumlar: BaglantiDurumu[] = [];
    const k = new SsnOturumKaynak("oturum1", (d) => durumlar.push(d), bellekHafizasi(), new Set(), (a) => {
      const s = new SahteSoket(a);
      soketler.push(s);
      return s;
    });
    k.baslat(() => {});
    for (const bekleme of [2000, 5000, 10_000]) {
      soketler.at(-1)!.onopen?.();
      soketler.at(-1)!.onclose?.();
      const once = soketler.length;
      vi.advanceTimersByTime(bekleme - 1);
      expect(soketler.length).toBe(once);
      vi.advanceTimersByTime(1);
      expect(soketler.length).toBe(once + 1);
    }
    soketler.at(-1)!.onopen?.();
    vi.advanceTimersByTime(150_000);
    expect(durumlar.at(-1)).toMatchObject({ tip: "bagli", uyari: expect.stringContaining("henüz mesaj gelmedi") });
    soketler.at(-1)!.gelen(JSON.stringify({ chatname: "Ayşe", chatmessage: "selam", type: "kick" }));
    expect(durumlar.at(-1)).toEqual({ tip: "bagli", kanalAdi: "Social Stream Ninja" });
    k.durdur();
  });
});

describe("durumlariBirlestir", () => {
  it("biri bağlıysa bağlı; ötekilerin sorunu uyarı olur", () => {
    expect(durumlariBirlestir([
      { ad: "Twitch", durum: { tip: "bagli", kanalAdi: "Twitch" } },
      { ad: "YouTube", durum: { tip: "baglaniyor", not: "canlı yayın yok" } },
      { ad: "Lumni", durum: { tip: "hata", neden: "anahtar geçersiz" } },
    ])).toEqual({ tip: "bagli", kanalAdi: "Twitch", uyari: "YouTube: canlı yayın yok Lumni: anahtar geçersiz" });
    expect(durumlariBirlestir([{ ad: "Lumni", durum: { tip: "hata", neden: "anahtar geçersiz" } }])).toEqual({ tip: "hata", neden: "anahtar geçersiz" });
    expect(durumlariBirlestir([
      { ad: "Twitch", durum: { tip: "hata", neden: "yok" } },
      { ad: "YouTube", durum: { tip: "hata", neden: "ulaşılamıyor" } },
    ])).toEqual({ tip: "hata", neden: "Twitch: yok YouTube: ulaşılamıyor" });
    expect(durumlariBirlestir([{ ad: "Twitch", durum: { tip: "baglaniyor" } }])).toEqual({ tip: "baglaniyor" });
  });
});
