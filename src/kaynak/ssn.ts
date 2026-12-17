// Lumni bağlantı anahtarı kaynağı (Lumni'nin Social Stream Ninja için açtığı resmî okuma ucu).
//   Yayıncı anahtarı Lumni'de alır: OBS ile yayın › Sohbet › Social Stream Ninja › Bağlantı anahtarı › Kopyala
//   (lumni_ssn_ ile başlar). Uç: POST https://app.lumni.live/api/ssn/olaylar, «Authorization: Bearer <anahtar>»,
//   gövde {son, istek}; ilk çağrı (son: null) yalnız imleç döner, sonrakiler o imleçten sonraki satırları.
//   Satır: {chatname, chatmessage, userid?, chatimg?, event?: "joined"|"follow", hasDonation?, …} (SSN biçimi).
//
// Giriş, Supabase oturumu, çerez yok: yetki yalnız anahtarda. Tıpış Lumni'ye hiçbir şey yazmaz (/api/ssn/yaz kullanılmaz);
// sohbet metni diske yazılmaz.
//
// Hayvanlar: bu uç kişinin Lumni'deki hayvanını taşımaz. Bu yüzden her kişinin bir hayvanı olur: türü kimliğinden sabit
// seçilir (kişi «!hayvan kedi» ile değiştirir), evresi yazdıkça büyür (yavru → olgun). Kazanılır, satın alınmaz. Seçilen
// tür ve söz sayısı yerelde (HayvanHafizasi) tutulur.

import { sade } from "../cekirdek/metin";
import { ozet } from "../cekirdek/rastgele";
import { TURLER, type Evre, type KaynakOlayi, type Tur } from "../cekirdek/tipler";
import { TUR_TANIMLARI } from "../sahne/turler";
import type { BaglantiDurumu, Kaynak, Yayinci } from "./tipler";

export const SSN_ANAHTAR_BICIMI = /^lumni_ssn_[A-Za-z0-9_-]{59}$/;
const VARSAYILAN_API = "https://app.lumni.live";
const SORGU_MS = 2000;
const ZAMAN_ASIMI_MS = 15000;

export interface HayvanKaydi {
  /** Kişinin «!hayvan» ile seçtiği tür (yoksa kimliğinden). */
  tur?: Tur;
  /** Gördüğümüz söz sayısı (evre buna göre). */
  sayi: number;
}

export interface HayvanHafizasi {
  oku(kisi: string): HayvanKaydi | undefined;
  yaz(kisi: string, k: HayvanKaydi): void;
}

/** Bellekte hafıza (web, testler). Masaüstü dosyaya yazan bir hafıza verir. */
export function bellekHafizasi(): HayvanHafizasi {
  const m = new Map<string, HayvanKaydi>();
  return { oku: (k) => m.get(k), yaz: (k, v) => void m.set(k, v) };
}

/** Söz sayısından evre: 0–4 yavru, 5–19 küçük, 20–59 genç, 60+ olgun. */
export function evreHesapla(sayi: number): Evre {
  if (sayi >= 60) return 4;
  if (sayi >= 20) return 3;
  if (sayi >= 5) return 2;
  return 1;
}

/** Kişinin türü: seçtiği ya da kimliğinden sabit (her açılışta aynı). */
export function turSec(kisi: string, secilen?: Tur): Tur {
  return secilen ?? TURLER[ozet(kisi) % TURLER.length];
}

const TUR_ADLARI: [string, Tur][] = TURLER.flatMap((t) => {
  const ad = sade(TUR_TANIMLARI[t].ad);
  return [[t, t], [ad, t], [ad.replace(/\s+/g, ""), t]] as [string, Tur][];
});

/** «!hayvan kedi», «!hayvan Ren geyiği» → tür; tanınmazsa null. Komut değilse undefined. */
export function hayvanKomutu(metin: string): Tur | null | undefined {
  const m = /^\s*!hayvan\b\s*(.*)$/iu.exec(metin);
  if (!m) return undefined;
  const ad = sade(m[1]).replace(/[^a-z\s]/g, "").trim();
  if (!ad) return null;
  return TUR_ADLARI.find(([a]) => a === ad || a === ad.replace(/\s+/g, ""))?.[1] ?? null;
}

type SsnSatir = Record<string, unknown>;
const dizge = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);

/** Bir SSN satırı → olay türü (söz, ikram, takip); işimize yaramayan (katıldı, istek) null. Saf: test edilir. */
export function ssnSatiriOku(s: SsnSatir): { tur: "soz" | "ikram" | "takip"; kisi: string; ad: string; metin: string; adet: number } | null {
  const ad = dizge(s.chatname);
  if (!ad) return null;
  const kisi = dizge(s.userid) ?? `ad:${ad}`;
  const metin = dizge(s.chatmessage) ?? "";
  if (s.event === "joined") return null;
  if (s.event === "follow") return { tur: "takip", kisi, ad, metin, adet: 1 };
  const bagis = dizge(s.hasDonation);
  if (bagis) {
    const adet = Number(/×\s*(\d+)/.exec(bagis)?.[1] ?? 1);
    return { tur: "ikram", kisi, ad, metin, adet: Math.min(99, Math.max(1, adet)) };
  }
  if (s.event || !metin) return null;
  return { tur: "soz", kisi, ad, metin, adet: 1 };
}

export class SsnKaynak implements Kaynak {
  private yay: Yayinci | null = null;
  private son: number | null = null;
  private istek = "";
  private durdu = false;
  private zamanlayici: ReturnType<typeof setTimeout> | null = null;
  private bagli = false;
  private n = 0;
  private gonderilen = new Map<string, { tur: Tur; evre: Evre }>();

  constructor(
    private readonly anahtar: string,
    private readonly bildir: (d: BaglantiDurumu) => void = () => {},
    private readonly hafiza: HayvanHafizasi = bellekHafizasi(),
    private readonly api: string = VARSAYILAN_API,
    private readonly getir: typeof fetch = (...a) => fetch(...a),
  ) {}

  baslat(yay: Yayinci): void {
    this.yay = yay;
    if (!SSN_ANAHTAR_BICIMI.test(this.anahtar)) {
      this.bildir({ tip: "hata", neden: "Bu bir Lumni bağlantı anahtarına benzemiyor (lumni_ssn_ ile başlar)." });
      return;
    }
    this.bildir({ tip: "baglaniyor" });
    void this.sorgula();
  }

  durdur(): void {
    this.durdu = true;
    if (this.zamanlayici) clearTimeout(this.zamanlayici);
    this.zamanlayici = null;
    this.yay = null;
  }

  private planla(ms: number): void {
    if (this.durdu) return;
    this.zamanlayici = setTimeout(() => {
      this.zamanlayici = null;
      void this.sorgula();
    }, ms);
  }

  private async sorgula(): Promise<void> {
    if (this.durdu) return;
    let bekle = SORGU_MS;
    try {
      const k = new AbortController();
      const z = setTimeout(() => k.abort(), ZAMAN_ASIMI_MS);
      let cevap: Response;
      try {
        cevap = await this.getir(`${this.api}/api/ssn/olaylar`, {
          method: "POST",
          cache: "no-store",
          credentials: "omit",
          redirect: "error",
          signal: k.signal,
          headers: { authorization: `Bearer ${this.anahtar}`, "content-type": "application/json" },
          body: JSON.stringify({ son: this.son, istek: this.istek }),
        });
      } finally {
        clearTimeout(z);
      }
      if (this.durdu) return;
      if (cevap.status === 401) {
        this.bagli = false;
        this.bildir({ tip: "hata", neden: "Anahtar geçersiz ya da Lumni'de bağlantı kapalı: Lumni'den yeni anahtar kopyala." });
        return this.planla(60_000); // kişi Lumni'de yeniden açarsa kendiliğinden bağlansın
      }
      const j = (await cevap.json().catch(() => ({}))) as Record<string, unknown>;
      if (cevap.status !== 200 || j.durum !== "ok") throw new Error(`HTTP ${cevap.status}`);
      if (typeof j.son === "number") this.son = j.son;
      if (typeof j.istek === "string") this.istek = j.istek;
      if (!this.bagli) {
        this.bagli = true;
        this.bildir({ tip: "bagli", kanalAdi: "Lumni" });
      }
      if (Array.isArray(j.satirlar)) for (const s of j.satirlar) if (s && typeof s === "object") this.satir(s as SsnSatir);
    } catch {
      if (this.durdu) return;
      if (this.bagli || this.son === null) this.bildir({ tip: "hata", neden: "Lumni'ye şu an ulaşılamıyor; yeniden deneniyor." });
      this.bagli = false;
      bekle = 5000;
    }
    this.planla(bekle);
  }

  /** Kişinin hayvan bilgisini (değiştiyse) yolla. */
  private hayvanYolla(kisi: string, k: HayvanKaydi): void {
    const tur = turSec(kisi, k.tur);
    const evre = evreHesapla(k.sayi);
    const once = this.gonderilen.get(kisi);
    if (once && once.tur === tur && once.evre === evre) return;
    this.gonderilen.set(kisi, { tur, evre });
    this.yay?.({ tip: "hayvan", bilgi: { kisi, tur, evre, solgun: false } });
  }

  private satir(s: SsnSatir): void {
    const o = ssnSatiriOku(s);
    if (!o || !this.yay) return;
    const kayit: HayvanKaydi = { ...(this.hafiza.oku(o.kisi) ?? { sayi: 0 }) };
    if (o.tur === "soz") {
      kayit.sayi += 1;
      const secim = hayvanKomutu(o.metin);
      if (secim) kayit.tur = secim;
      this.hafiza.yaz(o.kisi, kayit);
      this.hayvanYolla(o.kisi, kayit);
      const olay: KaynakOlayi = { tip: "mesaj", id: `ssn-${++this.n}`, kisi: o.kisi, ad: o.ad, metin: o.metin, hedefKisi: null };
      this.yay(olay);
    } else {
      // İkram ve takip: hayvan sahnedeyse kutlar (gerçek bir eylem; üstünlük vermez).
      this.hayvanYolla(o.kisi, kayit);
      this.yay({ tip: "ikram", kisi: o.kisi, ad: o.ad, adet: o.adet });
    }
  }
}
