// Social Stream Ninja oturumu: Kick ve SSN'in yakaladığı öteki platformlar (TikTok, Facebook, Rumble…). Sohbeti yayıncının
// kendi tarayıcısındaki SSN eklentisi (ya da uygulaması) okur, SSN'in aktarma sunucusuna (io.socialstream.ninja) yollar;
// Tıpış o oturumun sohbet kanalını (4) dinler. SSN'e komut göndermez, hiçbir şey yazmaz.
//   Yayıncı SSN'de iki ayarı açar: «Enable remote API control of extension» ve «Send chat messages to API server».
//   Oturum kimliği gizlidir (kimde varsa oturumu okuyabilir): anahtar gibi şifreli saklanır, maskelenir.
//   Tıpış'ın doğrudan bağlandığı platformların (Twitch, YouTube, Lumni) satırları SSN'den alınmaz: iki kez inmesin.

import { ssnSatiriOku } from "./ssn";
import { Suru, kisiKimligi, type HayvanHafizasi, type Satir } from "./sohbet";
import type { BaglantiDurumu, Kaynak, Yayinci } from "./tipler";
import { gercekSoket, type Soket, type SoketYap } from "./twitch";

export const SSN_SUNUCUSU = "wss://io.socialstream.ninja";
/** Bu kadar açık kalan bağlantı sağlam sayılır (bekleme sıfırlanır). */
const SAGLAM_MS = 60_000;
/** Bu kadar hiçbir şey gelmezse bağlantı sessizce yenilenir (uykudan sonra ölü kalmış olabilir). */
const SESSIZLIK_MS = 15 * 60_000;
/** Bağlandıktan bu kadar sonra hâlâ mesaj yoksa yayıncıya SSN ayarları hatırlatılır. */
const ILK_MESAJ_MS = 2 * 60_000;
const MESAJ_YOK = "Social Stream Ninja'dan henüz mesaj gelmedi: SSN'de «Send chat messages to API server» açık mı, oturum kimliği doğru mu?";
const OTURUM_BICIMI = /^[A-Za-z0-9_-]{4,80}$/;

/** «abc123», «https://socialstream.ninja/dock.html?session=abc123&…» → «abc123»; tanınmazsa null. */
export function ssnOturumu(girdi: string): string | null {
  const s = girdi.trim();
  const url = /[?&]session=([^&#\s]+)/.exec(s);
  let k = s;
  try {
    if (url) k = decodeURIComponent(url[1]);
  } catch {
    return null;
  }
  return OTURUM_BICIMI.test(k) ? k : null;
}

const VARLIK: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", "#39": "'", nbsp: " " };

/** SSN mesajı HTML olabilir (emoji resimleri, kalın yazı): düz yazıya çevir; resmin alt yazısı kalır. */
export function htmlYazi(s: string): string {
  return s
    .replace(/<img\b[^>]*?\balt\s*=\s*"([^"]*)"[^>]*>/gi, "$1")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&(#\d+|#x[0-9a-f]+|[a-z]+\d*);/gi, (h, v: string) => {
      if (v[0] === "#") {
        const n = v[1] === "x" || v[1] === "X" ? parseInt(v.slice(2), 16) : Number(v.slice(1));
        return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : h;
      }
      return VARLIK[v.toLowerCase()] ?? h;
    })
    .replace(/\s+/g, " ")
    .trim();
}

/** Aktarılan bir SSN satırı → sohbet satırı (platform önekli kişi). Atlanacak platformsa null. Saf: test edilir. */
export function ssnAktarimSatiri(s: Record<string, unknown>, atla: ReadonlySet<string> = new Set()): Satir | null {
  const platform = (typeof s.type === "string" && /^[a-z0-9_-]{1,20}$/i.test(s.type) ? s.type : "ssn").toLowerCase();
  if (atla.has(platform)) return null;
  const metin = typeof s.chatmessage === "string" ? (s.textonly ? s.chatmessage : htmlYazi(s.chatmessage)) : s.chatmessage;
  const ad = typeof s.chatname === "string" ? htmlYazi(s.chatname) : s.chatname;
  const o = ssnSatiriOku({ ...s, chatmessage: metin, chatname: ad });
  if (!o) return null;
  const kimlik = typeof s.userid === "string" || typeof s.userid === "number" ? String(s.userid).trim() : "";
  return { ...o, kisi: kisiKimligi(platform, kimlik || `ad:${o.ad.toLowerCase()}`) };
}

/** Sunucudan gelen veri tek satır, satır dizisi ya da sarılmış olabilir. */
function satirlar(v: unknown): Record<string, unknown>[] {
  if (Array.isArray(v)) return v.flatMap(satirlar);
  if (!v || typeof v !== "object") return [];
  const o = v as Record<string, unknown>;
  if (o.overlayNinja) return satirlar(o.overlayNinja);
  return typeof o.chatname === "string" ? [o] : [];
}

export class SsnOturumKaynak implements Kaynak {
  private yay: Yayinci | null = null;
  private soket: Soket | null = null;
  private durdu = false;
  private bagli = false;
  private deneme = 0;
  private yenidenZamani: ReturnType<typeof setTimeout> | null = null;
  private bekci: ReturnType<typeof setInterval> | null = null;
  private acilis = 0;
  private sonOlay = 0;
  private mesajGeldi = false;
  private uyardi = false;
  private readonly suru: Suru;

  constructor(
    private readonly oturum: string,
    private readonly bildir: (d: BaglantiDurumu) => void,
    hafiza: HayvanHafizasi,
    /** Doğrudan bağlı platformlar (ör. «twitch», «youtube», «lumni»): onların satırı buradan alınmaz. */
    private readonly atla: ReadonlySet<string> = new Set(),
    private readonly soketYap: SoketYap = gercekSoket,
  ) {
    this.suru = new Suru("sx", hafiza, () => this.yay);
  }

  baslat(yay: Yayinci): void {
    this.yay = yay;
    if (!OTURUM_BICIMI.test(this.oturum)) {
      this.bildir({ tip: "hata", neden: "Bu bir Social Stream Ninja oturum kimliğine benzemiyor." });
      return;
    }
    this.baglan();
    this.bekci = setInterval(() => this.denetle(), 30_000);
  }

  private denetle(): void {
    if (this.durdu || !this.bagli) return;
    const simdi = Date.now();
    if (simdi - this.sonOlay > SESSIZLIK_MS) {
      // Sessizce yenile: yayıncıya «koptu» denmez, bekleme artmaz.
      this.soketiBirak();
      this.bagli = false;
      this.baglan();
      return;
    }
    if (!this.mesajGeldi && !this.uyardi && simdi - this.acilis > ILK_MESAJ_MS) {
      this.uyardi = true;
      this.bildir({ tip: "bagli", kanalAdi: "Social Stream Ninja", uyari: MESAJ_YOK });
    }
  }

  durdur(): void {
    this.durdu = true;
    this.yay = null;
    if (this.yenidenZamani) clearTimeout(this.yenidenZamani);
    this.yenidenZamani = null;
    if (this.bekci) clearInterval(this.bekci);
    this.bekci = null;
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
      s = this.soketYap(`${SSN_SUNUCUSU}/join/${encodeURIComponent(this.oturum)}/4`);
    } catch {
      return this.kopar();
    }
    this.soket = s;
    s.onopen = () => {
      this.bagli = true;
      this.acilis = this.sonOlay = Date.now();
      this.bildir(this.uyardi && !this.mesajGeldi ? { tip: "bagli", kanalAdi: "Social Stream Ninja", uyari: MESAJ_YOK } : { tip: "bagli", kanalAdi: "Social Stream Ninja" });
    };
    s.onmessage = (e) => {
      this.sonOlay = Date.now();
      let v: unknown;
      try {
        v = JSON.parse(String(e.data));
      } catch {
        return;
      }
      for (const r of satirlar(v)) {
        if (!this.mesajGeldi) {
          this.mesajGeldi = true;
          if (this.uyardi) this.bildir({ tip: "bagli", kanalAdi: "Social Stream Ninja" });
        }
        const o = ssnAktarimSatiri(r, this.atla);
        if (o) this.suru.isle(o);
      }
    };
    s.onclose = () => this.kopar();
    s.onerror = () => this.kopar();
  }

  private kopar(): void {
    if (this.durdu) return;
    this.soketiBirak();
    if (this.bagli) this.bildir({ tip: "hata", neden: "Social Stream Ninja bağlantısı koptu; yeniden bağlanıyor." });
    // Açılıp hemen kapanan bağlantıda bekleme artmaya devam eder; bir süre sağlam kaldıysa baştan başlar.
    if (this.bagli && Date.now() - this.acilis > SAGLAM_MS) this.deneme = 0;
    this.bagli = false;
    if (this.yenidenZamani) return;
    const bekle = [2000, 5000, 10_000, 30_000][Math.min(this.deneme++, 3)];
    this.yenidenZamani = setTimeout(() => {
      this.yenidenZamani = null;
      this.baglan();
    }, bekle);
  }
}
