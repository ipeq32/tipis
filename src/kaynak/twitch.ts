// Twitch sohbeti: Twitch'in herkese açık sohbet sunucusuna (IRC, WebSocket) anonim okuyucu olarak bağlanır. Hesap, jeton,
// anahtar yok; yalnız kanal adı. Twitch'e hiçbir şey yazılmaz (anonim kullanıcı yazamaz da).
//   Söz → hayvan iner · bits, abonelik, hediye abonelik → ikram (kutlar) · moderatörün sildiği mesaj → balonu kalkar ·
//   yasaklanan → hayvanı sahneden kalkar.

import { twitchSimgeleri } from "../cekirdek/simge";
import { Suru, kisiKimligi, type HayvanHafizasi, type Satir } from "./sohbet";
import type { BaglantiDurumu, Kaynak, Yayinci } from "./tipler";

export const TWITCH_SUNUCUSU = "wss://irc-ws.chat.twitch.tv:443";
const KANAL_BICIMI = /^[a-z0-9_]{3,25}$/;
/** Bu kadar sürede kanal bilgisi (ROOMSTATE) gelmezse kanal yok sayılır. */
const KATILMA_MS = 15_000;
/** Twitch 5 dakikada bir PING atar; bu kadar sessizlik bağlantının ölü olduğunu gösterir. */
const SESSIZLIK_MS = 6 * 60_000;

/** «Ayse», «#ayse», «twitch.tv/ayse», «https://www.twitch.tv/ayse/videos», «twitch.tv/popout/ayse/chat» → «ayse». */
export function twitchKanali(girdi: string): string | null {
  let s = girdi.trim();
  const url = /(?:^|\/\/|\.)twitch\.tv\/(?:(?:popout|embed|moderator)\/)?([^/?#\s]+)/i.exec(s);
  if (url) s = url[1];
  s = s.replace(/^[#@]/, "").toLowerCase();
  return KANAL_BICIMI.test(s) ? s : null;
}

export interface IrcSatiri {
  etiket: Record<string, string>;
  /** «kisi!kisi@kisi.tmi.twitch.tv» ya da «tmi.twitch.tv». */
  onEk: string;
  komut: string;
  parametreler: string[];
  /** Son parametre («:» ile başlayan). */
  metin: string | null;
}

const KACIS: Record<string, string> = { s: " ", ":": ";", "\\": "\\", r: "\r", n: "\n" };

/** Bir IRC satırını ayrıştırır (Twitch etiketleriyle). Saf: test edilir. */
export function ircSatiriOku(satir: string): IrcSatiri | null {
  let s = satir.replace(/\r?\n$/, "");
  if (!s) return null;
  const etiket: Record<string, string> = {};
  if (s.startsWith("@")) {
    const bosluk = s.indexOf(" ");
    if (bosluk < 0) return null;
    for (const p of s.slice(1, bosluk).split(";")) {
      const e = p.indexOf("=");
      const ad = e < 0 ? p : p.slice(0, e);
      const deger = e < 0 ? "" : p.slice(e + 1).replace(/\\(.)/g, (_, c: string) => KACIS[c] ?? c);
      etiket[ad] = deger;
    }
    s = s.slice(bosluk + 1);
  }
  let onEk = "";
  if (s.startsWith(":")) {
    const bosluk = s.indexOf(" ");
    if (bosluk < 0) return null;
    onEk = s.slice(1, bosluk);
    s = s.slice(bosluk + 1);
  }
  let metin: string | null = null;
  const iki = s.indexOf(" :");
  if (iki >= 0) {
    metin = s.slice(iki + 2);
    s = s.slice(0, iki);
  }
  const [komut, ...parametreler] = s.split(" ").filter(Boolean);
  if (!komut) return null;
  return { etiket, onEk, komut, parametreler, metin };
}

const ABONELIK = new Set(["sub", "resub", "subgift", "submysterygift", "giftpaidupgrade", "anongiftpaidupgrade", "primepaidupgrade"]);

export type TwitchOlayi =
  | { tur: "satir"; satir: Satir }
  | { tur: "sil"; mesajKimligi: string }
  | { tur: "temizle"; kisi: string; yasak: boolean };

/** Ayrıştırılmış satır → Tıpış olayı; işimize yaramayan null. Saf: test edilir. */
export function twitchOlayi(m: IrcSatiri): TwitchOlayi | null {
  const e = m.etiket;
  // USERNOTICE'ta ön ek sunucudur (tmi.twitch.tv); kişinin adı «login» etiketindedir.
  const giris = e.login || (m.onEk.includes("!") ? m.onEk.split("!")[0] : "");
  const kimlik = e["user-id"] || giris;
  const ad = e["display-name"] || giris;
  switch (m.komut) {
    case "PRIVMSG": {
      if (!kimlik || !ad || m.metin === null) return null;
      const kisi = kisiKimligi("twitch", kimlik);
      const bits = Number(e.bits) || 0;
      if (bits > 0) return { tur: "satir", satir: { tur: "ikram", kisi, ad, metin: "", adet: Math.floor(bits / 100) || 1 } };
      const ham = /^\u0001ACTION (.*)\u0001$/.exec(m.metin)?.[1] ?? m.metin;
      const metin = ham.trim();
      if (!metin) return null;
      // İfadelerin konumları «/me» sarmalı soyulmuş metne göre; tutmazsa ham metin denenir.
      const simgeler = twitchSimgeleri(e.emotes, ham === m.metin ? [ham] : [ham, m.metin]);
      // Yayıncı: Twitch'in kendi işaretleri (kanalın oda kimliği yazanınkiyle aynı ya da «broadcaster» rozeti).
      const yayinci = e["room-id"] === kimlik || /(?:^|,)broadcaster\//.test(e.badges ?? "");
      return {
        tur: "satir",
        satir: { tur: "soz", kisi, ad, metin, adet: 1, mesajKimligi: e.id || undefined, ...(simgeler.length ? { simgeler } : {}), ...(yayinci ? { yayinci } : {}) },
      };
    }
    case "USERNOTICE": {
      if (!ABONELIK.has(e["msg-id"]) || !kimlik || !ad) return null;
      // Toplu hediyenin tek tek bildirimleri: hediye eden «submysterygift»te bir kez kutlandı.
      if (e["msg-id"] === "subgift" && e["msg-param-community-gift-id"]) return null;
      const adet = e["msg-id"] === "submysterygift" ? Number(e["msg-param-mass-gift-count"]) || 1 : 1;
      return { tur: "satir", satir: { tur: "ikram", kisi: kisiKimligi("twitch", kimlik), ad, metin: "", adet } };
    }
    case "CLEARMSG":
      return e["target-msg-id"] ? { tur: "sil", mesajKimligi: e["target-msg-id"] } : null;
    case "CLEARCHAT":
      // Kişiye özel değilse (bütün sohbet temizlendi) sahneye dokunulmaz.
      return e["target-user-id"] ? { tur: "temizle", kisi: kisiKimligi("twitch", e["target-user-id"]), yasak: !e["ban-duration"] } : null;
  }
  return null;
}

/** WebSocket'in kullandığımız kadarı (testlerde sahtesi verilir). */
export interface Soket {
  onopen: (() => void) | null;
  onmessage: ((e: { data: unknown }) => void) | null;
  onclose: (() => void) | null;
  onerror: (() => void) | null;
  send(veri: string): void;
  close(): void;
}
export type SoketYap = (adres: string) => Soket;
export const gercekSoket: SoketYap = (adres) => new WebSocket(adres) as unknown as Soket;

export class TwitchKaynak implements Kaynak {
  private yay: Yayinci | null = null;
  private soket: Soket | null = null;
  private durdu = false;
  private bagli = false;
  private deneme = 0;
  private sonVeri = 0;
  private katilmaZamani: ReturnType<typeof setTimeout> | null = null;
  private yenidenZamani: ReturnType<typeof setTimeout> | null = null;
  private bekciZamani: ReturnType<typeof setInterval> | null = null;
  private readonly suru: Suru;

  constructor(
    private readonly kanal: string,
    private readonly bildir: (d: BaglantiDurumu) => void,
    hafiza: HayvanHafizasi,
    private readonly soketYap: SoketYap = gercekSoket,
  ) {
    this.suru = new Suru("tw", hafiza, () => this.yay);
  }

  baslat(yay: Yayinci): void {
    this.yay = yay;
    if (!KANAL_BICIMI.test(this.kanal)) {
      this.bildir({ tip: "hata", neden: "Bu bir Twitch kanal adına benzemiyor." });
      return;
    }
    this.baglan();
    this.bekciZamani = setInterval(() => {
      if (this.soket && Date.now() - this.sonVeri > SESSIZLIK_MS) this.kopar();
    }, 60_000);
  }

  durdur(): void {
    this.durdu = true;
    this.yay = null;
    for (const z of [this.katilmaZamani, this.yenidenZamani]) if (z) clearTimeout(z);
    if (this.bekciZamani) clearInterval(this.bekciZamani);
    this.katilmaZamani = this.yenidenZamani = this.bekciZamani = null;
    this.soketiBirak();
  }

  private soketiBirak(): void {
    const s = this.soket;
    this.soket = null;
    if (!s) return;
    s.onopen = s.onmessage = s.onclose = s.onerror = null;
    try {
      s.close();
    } catch {
      /* zaten kapalı */
    }
  }

  private baglan(): void {
    if (this.durdu) return;
    this.bildir({ tip: "baglaniyor" });
    let s: Soket;
    try {
      s = this.soketYap(TWITCH_SUNUCUSU);
    } catch {
      return this.kopar();
    }
    this.soket = s;
    this.sonVeri = Date.now();
    s.onopen = () => {
      s.send("CAP REQ :twitch.tv/tags twitch.tv/commands");
      s.send("PASS SCHMOOPIIE");
      s.send(`NICK justinfan${10000 + Math.floor(Math.random() * 89999)}`);
      s.send(`JOIN #${this.kanal}`);
      this.katilmaZamani = setTimeout(() => {
        this.katilmaZamani = null;
        if (!this.bagli) this.bildir({ tip: "hata", neden: `Twitch'te «${this.kanal}» adlı kanal bulunamadı.` });
      }, KATILMA_MS);
    };
    s.onmessage = (e) => {
      this.sonVeri = Date.now();
      for (const satir of String(e.data).split("\r\n")) this.satir(satir);
    };
    s.onclose = () => this.kopar();
    s.onerror = () => this.kopar();
  }

  /** Bağlantı koptu: biraz bekleyip yeniden (2, 5, 10, 30 sn). */
  private kopar(): void {
    if (this.durdu) return;
    this.soketiBirak();
    if (this.katilmaZamani) clearTimeout(this.katilmaZamani);
    this.katilmaZamani = null;
    if (this.bagli) this.bildir({ tip: "hata", neden: "Twitch bağlantısı koptu; yeniden bağlanıyor." });
    this.bagli = false;
    if (this.yenidenZamani) return;
    const bekle = [2000, 5000, 10_000, 30_000][Math.min(this.deneme++, 3)];
    this.yenidenZamani = setTimeout(() => {
      this.yenidenZamani = null;
      this.baglan();
    }, bekle);
  }

  private satir(ham: string): void {
    const m = ircSatiriOku(ham);
    if (!m || !this.soket) return;
    switch (m.komut) {
      case "PING":
        this.soket.send("PONG :tmi.twitch.tv"); // sabit: sunucudan gelen hiçbir metin geri yollanmaz
        return;
      case "RECONNECT":
        return this.kopar();
      case "ROOMSTATE":
        if (!this.bagli && m.parametreler[0] === `#${this.kanal}`) {
          this.bagli = true;
          this.deneme = 0;
          this.bildir({ tip: "bagli", kanalAdi: "Twitch" });
        }
        return;
      case "NOTICE":
        if (/suspended|banned|does not exist|unavailable/i.test(m.etiket["msg-id"] ?? "") || /suspended|does not exist/i.test(m.metin ?? "")) {
          this.bildir({ tip: "hata", neden: `Twitch kanalı «${this.kanal}» kapalı ya da yok.` });
        }
        return;
    }
    const o = twitchOlayi(m);
    if (!o) return;
    if (o.tur === "satir") this.suru.isle(o.satir);
    else if (o.tur === "sil") this.suru.sil(o.mesajKimligi);
    else this.suru.kisiyiTemizle(o.kisi, o.yasak);
  }
}
