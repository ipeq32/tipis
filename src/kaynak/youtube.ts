// YouTube sohbeti: YouTube'un kendi açılır sohbet penceresinin (youtube.com/live_chat) okuduğu yoldan, giriş ve API anahtarı
// olmadan okunur. YouTube'a hiçbir şey yazılmaz. Resmî bir API değildir: YouTube sayfasını değiştirirse bir süre
// okunamayabilir (durum «Sorun» der, sahne bozulmaz). YouTube'un web istemcisi tarayıcı olmayan isteği reddettiği
// («invalid argument») için istekler tarayıcı adıyla gider; giriş, çerez, doğrulama aşma yok.
//   Kanal verildiyse (@ad) şu anki canlı yayını bulur; yayın yoksa dakikada bir yeniden bakar, yayın bitince yenisini bekler.
//   Söz → hayvan iner · Super Chat, Super Sticker, üyelik, hediye üyelik → ikram · silinen mesaj → balonu kalkar ·
//   moderatörün kaldırdığı kişi → hayvanı sahneden kalkar.

import { EN_COK_SIMGE, youtubeSimgesi, type Simge } from "../cekirdek/simge";
import { Suru, kisiKimligi, type HayvanHafizasi, type Satir } from "./sohbet";
import type { BaglantiDurumu, Kaynak, Yayinci } from "./tipler";

const YT = "https://www.youtube.com";
const BASLIK = {
  "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
  "accept-language": "en-US,en;q=0.9",
};
const YOKLAMA_MS = 3000;
const YAYIN_BEKLEME_MS = 60_000;
const ZAMAN_ASIMI_MS = 15_000;

/**
 * Girdiyi YouTube hedefine çevirir: «@ad», «channel/UC…», «c/ad», «user/ad» (kanal: canlı yayını aranır) ya da
 * «video:KİMLİK» (belirli yayın; yalnız bağlantıyla). Kendi çıktısını aynen döndürür. Tanınmazsa null.
 */
export function youtubeHedefi(girdi: string): string | null {
  const s = girdi.trim();
  if (!s) return null;
  if (/^video:[\w-]{11}$/.test(s) || /^channel\/UC[\w-]{22}$/.test(s) || /^(c|user)\/[\w.-]{1,100}$/.test(s)) return s;
  let u: URL | null = null;
  try {
    u = new URL(/^https?:\/\//i.test(s) ? s : /^(www\.|m\.)?(youtube\.com|youtu\.be)\//i.test(s) ? `https://${s}` : "x:");
  } catch {
    u = null;
  }
  if (u && /(^|\.)youtu\.be$/i.test(u.hostname)) {
    const k = u.pathname.slice(1).split("/")[0];
    return /^[\w-]{11}$/.test(k) ? `video:${k}` : null;
  }
  if (u && /(^|\.)youtube\.com$/i.test(u.hostname)) {
    const v = u.searchParams.get("v");
    if (v && /^[\w-]{11}$/.test(v)) return `video:${v}`;
    const p = u.pathname.split("/").filter(Boolean);
    if ((p[0] === "live" || p[0] === "shorts") && /^[\w-]{11}$/.test(p[1] ?? "")) return `video:${p[1]}`;
    if (p[0]?.startsWith("@")) return /^@[\w.-]{3,30}$/.test(p[0]) ? p[0] : null;
    if (p[0] === "channel" && /^UC[\w-]{22}$/.test(p[1] ?? "")) return `channel/${p[1]}`;
    if ((p[0] === "c" || p[0] === "user") && /^[\w.-]{1,100}$/.test(p[1] ?? "")) return `${p[0]}/${p[1]}`;
    return null;
  }
  if (/^@[\w.-]{3,30}$/.test(s)) return s;
  if (/^UC[\w-]{22}$/.test(s)) return `channel/${s}`;
  if (/^[\w.-]{3,30}$/.test(s)) return `@${s}`; // çıplak ad kanal sayılır (11 harfli ad yayın kimliğiyle karışmasın)
  return null;
}

/** Kanalın «/live» sayfası → şu anki canlı yayının kimliği (yoksa null). Saf: test edilir. */
export function canliYayinOku(html: string): string | null {
  const v = /<link rel="canonical" href="https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})"/.exec(html)?.[1];
  if (!v) return null;
  return /"isLiveNow":\s*true|"isLive":\s*true/.test(html) ? v : null;
}

function ilkVeri(html: string): Record<string, unknown> | null {
  const m = /(?:window\["ytInitialData"\]|var ytInitialData)\s*=\s*(\{.+?\});\s*<\/script>/s.exec(html);
  if (!m) return null;
  try {
    return JSON.parse(m[1]) as Record<string, unknown>;
  } catch {
    return null;
  }
}

type J = Record<string, any>; // YouTube'un iç yapısı: her alan yoklanarak okunur

/** Açılır sohbet sayfası → ilk devam anahtarı («Live chat», hepsi; yoksa ilki) ve istemci sürümü. Saf: test edilir. */
export function sohbetSayfasiOku(html: string): { devam: string; istemci: string } | null {
  const istemci = /"INNERTUBE_CLIENT_VERSION":"([^"]+)"/.exec(html)?.[1] ?? /"clientVersion":"([^"]+)"/.exec(html)?.[1];
  const veri = ilkVeri(html) as J | null;
  const lcr: J | undefined = veri?.contents?.liveChatRenderer;
  if (!istemci || !lcr) return null;
  const secenekler: J[] = lcr.header?.liveChatHeaderRenderer?.viewSelector?.sortFilterSubMenuRenderer?.subMenuItems ?? [];
  // Seçenekler [«Top chat», «Live chat»]: sonuncusu bütün mesajlar.
  const secilen = secenekler.at(-1)?.continuation?.reloadContinuationData?.continuation as string | undefined;
  const ilk = lcr.continuations?.[0];
  const yedek = ilk && (Object.values(ilk)[0] as J | undefined)?.continuation;
  const devam = secilen ?? (typeof yedek === "string" ? yedek : undefined);
  return devam ? { devam, istemci } : null;
}

function yaziyaCevir(m: J | undefined): string {
  if (!m) return "";
  if (typeof m.simpleText === "string") return m.simpleText;
  return ((m.runs ?? []) as J[])
    .map((r) => (typeof r.text === "string" ? r.text : r.emoji ? (r.emoji.isCustomEmoji ? r.emoji.shortcuts?.[0] ?? "" : r.emoji.emojiId ?? "") : ""))
    .join("");
}

const adSade = (a: string) => a.replace(/^@/, "").trim();

/** Mesajdaki YouTube özel emojileri (kısa adları metinde geçer; resmi YouTube'un resim sunucusundan). */
function mesajSimgeleri(m: J | undefined): Simge[] {
  const sonuc: Simge[] = [];
  for (const r of (m?.runs ?? []) as J[]) {
    const s = youtubeSimgesi(r?.emoji);
    if (s && !sonuc.some((x) => x.ad === s.ad)) sonuc.push(s);
    if (sonuc.length >= EN_COK_SIMGE) break;
  }
  return sonuc;
}

export type YoutubeOlayi =
  | { tur: "satir"; satir: Satir }
  | { tur: "sil"; mesajKimligi: string }
  | { tur: "temizle"; kisi: string; yasak: boolean };

/** get_live_chat eylemi → Tıpış olayı; işimize yaramayan null. Saf: test edilir. */
export function youtubeEylemi(a: J): YoutubeOlayi | null {
  const silinen = a.markChatItemAsDeletedAction?.targetItemId;
  if (typeof silinen === "string") return { tur: "sil", mesajKimligi: silinen };
  const kaldirilan = a.markChatItemsByAuthorAsDeletedAction?.externalChannelId;
  if (typeof kaldirilan === "string") return { tur: "temizle", kisi: kisiKimligi("yt", kaldirilan), yasak: true };
  const item: J | undefined = a.addChatItemAction?.item;
  if (!item) return null;
  const [tur, r] = Object.entries(item)[0] ?? [];
  if (!r || typeof r !== "object") return null;
  const k = r as J;
  const ad = adSade(yaziyaCevir(k.authorName));
  const kanal = k.authorExternalChannelId as string | undefined;
  switch (tur) {
    case "liveChatTextMessageRenderer": {
      const metin = yaziyaCevir(k.message).trim();
      if (!kanal || !ad || !metin) return null;
      const simgeler = mesajSimgeleri(k.message);
      // Yayıncı: YouTube'un kendi «sahip» rozeti (kanal sahibi kendi yayınında yazınca).
      const yayinci = Array.isArray(k.authorBadges) && k.authorBadges.some((b: J) => b?.liveChatAuthorBadgeRenderer?.icon?.iconType === "OWNER");
      return {
        tur: "satir",
        satir: {
          tur: "soz", kisi: kisiKimligi("yt", kanal), ad, metin, adet: 1, mesajKimligi: typeof k.id === "string" ? k.id : undefined,
          ...(simgeler.length ? { simgeler } : {}), ...(yayinci ? { yayinci } : {}),
        },
      };
    }
    case "liveChatPaidMessageRenderer":
    case "liveChatPaidStickerRenderer":
    case "liveChatMembershipItemRenderer":
      return kanal && ad ? { tur: "satir", satir: { tur: "ikram", kisi: kisiKimligi("yt", kanal), ad, metin: "", adet: 1 } } : null;
    case "liveChatSponsorshipsGiftPurchaseAnnouncementRenderer": {
      const h: J | undefined = k.header?.liveChatSponsorshipsHeaderRenderer;
      const hAd = adSade(yaziyaCevir(h?.authorName));
      const hKanal = (k.authorExternalChannelId ?? h?.authorExternalChannelId) as string | undefined;
      const adet = Number(/\d+/.exec(yaziyaCevir(h?.primaryText))?.[0]) || 1;
      return hKanal && hAd ? { tur: "satir", satir: { tur: "ikram", kisi: kisiKimligi("yt", hKanal), ad: hAd, metin: "", adet } } : null;
    }
  }
  return null;
}

/** get_live_chat cevabı → eylemler, sonraki devam anahtarı ve bekleme; sohbet bittiyse devam yok. Saf: test edilir. */
export function sohbetCevabiOku(j: J): { eylemler: J[]; devam: string | null; bekle: number } {
  const lcc: J | undefined = j?.continuationContents?.liveChatContinuation;
  const c: J | undefined = lcc?.continuations?.[0];
  const d: J | undefined = c && (Object.values(c)[0] as J);
  return {
    eylemler: Array.isArray(lcc?.actions) ? lcc.actions : [],
    devam: typeof d?.continuation === "string" ? d.continuation : null,
    bekle: Number(d?.timeoutMs) || YOKLAMA_MS,
  };
}

export class YoutubeKaynak implements Kaynak {
  private yay: Yayinci | null = null;
  private durdu = false;
  private zaman: ReturnType<typeof setTimeout> | null = null;
  private video: string | null = null;
  private devam: string | null = null;
  private istemci = "";
  private bagli = false;
  private hata = 0;
  /** Sohbet yeni bulundu: ilk cevap son dakikaların geçmişini yeniden getirir, o sözler sayılmaz, inmez. */
  private ilkOkuma = true;
  private readonly suru: Suru;

  constructor(
    /** youtubeHedefi biçiminde. */
    private readonly hedef: string,
    private readonly bildir: (d: BaglantiDurumu) => void,
    hafiza: HayvanHafizasi,
    private readonly getir: typeof fetch = (...a) => fetch(...a),
  ) {
    this.suru = new Suru("yt", hafiza, () => this.yay);
  }

  baslat(yay: Yayinci): void {
    this.yay = yay;
    this.bildir({ tip: "baglaniyor" });
    void this.adim();
  }

  durdur(): void {
    this.durdu = true;
    this.yay = null;
    if (this.zaman) clearTimeout(this.zaman);
    this.zaman = null;
  }

  private planla(ms: number): void {
    if (this.durdu) return;
    this.zaman = setTimeout(() => {
      this.zaman = null;
      void this.adim();
    }, ms);
  }

  private async iste(adres: string, govde?: unknown): Promise<Response> {
    const k = new AbortController();
    const z = setTimeout(() => k.abort(), ZAMAN_ASIMI_MS);
    try {
      return await this.getir(adres, {
        method: govde ? "POST" : "GET",
        cache: "no-store",
        credentials: "omit",
        signal: k.signal,
        headers: govde ? { ...BASLIK, "content-type": "application/json" } : BASLIK,
        body: govde ? JSON.stringify(govde) : undefined,
      });
    } finally {
      clearTimeout(z);
    }
  }

  private async adim(): Promise<void> {
    if (this.durdu) return;
    try {
      if (!this.devam) return await this.sohbetiBul();
      await this.yokla();
    } catch {
      if (this.durdu) return;
      this.hata++;
      if (this.bagli || this.hata === 3) this.bildir({ tip: "hata", neden: "YouTube'a şu an ulaşılamıyor; yeniden deneniyor." });
      this.bagli = false;
      if (this.hata >= 3) this.devam = null; // yayını baştan bul
      this.planla(Math.min(30_000, 5000 * this.hata));
    }
  }

  /** Canlı yayını ve sohbetin ilk devam anahtarını bul. */
  private async sohbetiBul(): Promise<void> {
    let video = this.hedef.startsWith("video:") ? this.hedef.slice(6) : null;
    if (!video) {
      const r = await this.iste(`${YT}/${this.hedef}/live`);
      if (r.status === 404) {
        this.bildir({ tip: "hata", neden: `YouTube'da «${this.hedef}» kanalı bulunamadı.` });
        return this.planla(10 * YAYIN_BEKLEME_MS);
      }
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      video = canliYayinOku(await r.text());
      if (!video) {
        this.bagli = false;
        this.bildir({ tip: "baglaniyor", not: "YouTube'da şu an canlı yayın yok; yayın başlayınca bağlanır." });
        return this.planla(YAYIN_BEKLEME_MS);
      }
    }
    if (this.durdu) return;
    const r = await this.iste(`${YT}/live_chat?is_popout=1&v=${video}`);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const s = sohbetSayfasiOku(await r.text());
    if (this.durdu) return;
    if (!s) {
      this.bagli = false;
      const not = this.hedef.startsWith("video:") ? "Bu yayının sohbeti kapalı ya da yayın bitti." : "Canlı yayının sohbeti kapalı; yeniden bakılacak.";
      this.bildir({ tip: "baglaniyor", not });
      return this.planla(YAYIN_BEKLEME_MS);
    }
    this.video = video;
    this.devam = s.devam;
    this.istemci = s.istemci;
    this.ilkOkuma = true;
    this.hata = 0;
    this.planla(500);
  }

  private async yokla(): Promise<void> {
    const r = await this.iste(`${YT}/youtubei/v1/live_chat/get_live_chat?prettyPrint=false`, {
      context: { client: { clientName: "WEB", clientVersion: this.istemci, hl: "en" } },
      continuation: this.devam,
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const c = sohbetCevabiOku((await r.json()) as J);
    if (this.durdu) return;
    if (!c.devam) {
      // Sohbet bitti (yayın sona erdi): kanal verildiyse yenisini bekle.
      this.devam = null;
      this.bagli = false;
      this.bildir({ tip: "baglaniyor", not: "YouTube yayını bitti; yeni yayın bekleniyor." });
      return this.planla(this.hedef.startsWith("video:") ? 10 * YAYIN_BEKLEME_MS : YAYIN_BEKLEME_MS);
    }
    this.devam = c.devam;
    this.hata = 0;
    if (!this.bagli) {
      this.bagli = true;
      this.bildir({ tip: "bagli", kanalAdi: "YouTube" });
    }
    const gecmis = this.ilkOkuma;
    this.ilkOkuma = false;
    for (const a of c.eylemler) {
      if (gecmis) continue;
      const o = youtubeEylemi(a as J);
      if (!o) continue;
      if (o.tur === "satir") this.suru.isle(o.satir);
      else if (o.tur === "sil") this.suru.sil(o.mesajKimligi);
      else this.suru.kisiyiTemizle(o.kisi, o.yasak);
    }
    this.planla(Math.max(1500, Math.min(c.bekle, YOKLAMA_MS)));
  }

  /** Denemeler için: okunan yayın. */
  get okunanYayin(): string | null {
    return this.video;
  }
}
