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
//
// Lumni oturumu açıksa (isteğe bağlı, LumniOkuma): kişinin Lumni'de yumurtadan çıkardığı hayvan atanmış olanın yerine
// geçer (tür, evre, solgunluk Lumni'den; «!hayvan» ona işlemez). Kişinin ilk sözü cevap gelene dek bekletilir: önce
// atanmış hayvan inip sonra değişmesin. «Yalnız hayvanı olanlar» seçiliyse hayvanı olmayanın hiçbir şeyi sahneye inmez.
// Gerçek hayvanlar diske yazılmaz ve birkaç dakikada bir yeniden sorulur: Lumni'de hayvanını gizleyen sahneden kalkar.
// Kanalda görünen üyeler 30 sn'de bir okunur: listede görülmüş biri art arda iki okumada yoksa (ve son iki dakikada
// yazmadıysa) hayvanı sahneden yürüyerek ayrılır. Listede hiç görünmeyenler (misafir, gizli izleyen, yayıncı) için
// eskisi gibi uzun sessizlik yeter.

import { sade } from "../cekirdek/metin";
import { ozet } from "../cekirdek/rastgele";
import { TURLER, type Evre, type Tur } from "../cekirdek/tipler";
import { TUR_TANIMLARI } from "../sahne/turler";
import { lumniKisisiMi, type LumniHayvani, type LumniOkuma } from "./lumniOturum";
import type { BaglantiDurumu, Kaynak, Yayinci } from "./tipler";

export const SSN_ANAHTAR_BICIMI = /^lumni_ssn_[A-Za-z0-9_-]{59}$/;
const VARSAYILAN_API = "https://app.lumni.live";
const SORGU_MS = 2000;
const ZAMAN_ASIMI_MS = 15000;
/** Gerçek hayvan bilgisi bu kadar eskiyince yeniden sorulur (gizleyen sahneden kalksın). */
const HAYVAN_TAZE_MS = 5 * 60_000;
/** Bu kadar süredir yazmayan kişinin hayvanı artık yeniden sorulmaz. */
const ILGI_MS = 25 * 60_000;
const SORMA_GECIKMESI_MS = 250;
/** Hayvan sorgusu başarısız olunca bu kadar ara: satırlar beklemeden akar, sonra yeniden sorulur. */
const SORGU_ARASI_MS = 60_000;
const KANAL_MS = 30_000;
/** Yayından çıkmış sayılmak için son sözünden bu kadar geçmiş olmalı. */
const AYRILMA_SESSIZLIGI_MS = 2 * 60_000;

/** Lumni oturumuyla gelen seçenekler. */
export interface LumniSecenegi {
  okuyucu: LumniOkuma;
  /** «herkes»: hayvanı olmayana Tıpış bir hayvan verir · «sahipler»: yalnız Lumni hayvanı olanlar iner. */
  kimler: "herkes" | "sahipler";
}

export interface SsnSecenekleri {
  lumni?: LumniSecenegi | null;
  /** Duvar saati (ms); testler için. */
  saat?: () => number;
}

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

/** Bağlantı anahtarındaki kanal kimliği (anahtarın ilk 16 baytı); anahtar bozuksa null. */
export function ssnKanali(anahtar: string): string | null {
  if (!SSN_ANAHTAR_BICIMI.test(anahtar)) return null;
  let ham: string;
  try {
    ham = atob(anahtar.slice("lumni_ssn_".length).replace(/-/g, "+").replace(/_/g, "/") + "=");
  } catch {
    return null;
  }
  if (ham.length < 16) return null;
  const h = Array.from(ham.slice(0, 16), (c) => c.charCodeAt(0).toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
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
  const id = dizge(s.userid);
  const kisi = id ? (lumniKisisiMi(id) ? id.toLowerCase() : id) : `ad:${ad}`;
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

type SatirOlayi = NonNullable<ReturnType<typeof ssnSatiriOku>>;
type Hayvan = { tur: Tur; evre: Evre; solgun: boolean };

export class SsnKaynak implements Kaynak {
  private yay: Yayinci | null = null;
  private son: number | null = null;
  private istek = "";
  private durdu = false;
  private zamanlayici: ReturnType<typeof setTimeout> | null = null;
  private bagli = false;
  private n = 0;
  private gonderilen = new Map<string, Hayvan>();
  private readonly lumni: LumniSecenegi | null;
  private readonly saat: () => number;
  // --- Lumni oturumu (yalnız bellekte)
  /** Kişinin Lumni hayvanı (null: yok ya da gizli) ve ne zaman soruldu. */
  private gercek = new Map<string, { h: LumniHayvani | null; zaman: number }>();
  /** Cevabı beklenen kişilerin bekletilen satırları. */
  private bekletilen = new Map<string, SatirOlayi[]>();
  private sorulacak = new Set<string>();
  private sormaZamani: ReturnType<typeof setTimeout> | null = null;
  private soruluyor = false;
  /** Sorgu başarısız olduysa bu ana dek satırlar bekletilmez, yeni sorgu atılmaz. */
  private durgunSonu = 0;
  private kanalOkunuyor = false;
  /** Kişinin son satırı (duvar ms): kimin hayvanı yeniden sorulur, kim yayından çıkmış sayılabilir. */
  private sonSatir = new Map<string, number>();
  /** Kanal listesinde görülmüş kişiler ve art arda kaç okumada yoklar. */
  private gorulen = new Map<string, number>();
  private kanalZamani: ReturnType<typeof setInterval> | null = null;
  private yenilemeZamani: ReturnType<typeof setInterval> | null = null;
  private oluBildirildi = false;

  constructor(
    private readonly anahtar: string,
    private readonly bildir: (d: BaglantiDurumu) => void = () => {},
    private readonly hafiza: HayvanHafizasi = bellekHafizasi(),
    private readonly api: string = VARSAYILAN_API,
    private readonly getir: typeof fetch = (...a) => fetch(...a),
    secenek: SsnSecenekleri = {},
  ) {
    this.lumni = secenek.lumni ?? null;
    this.saat = secenek.saat ?? (() => Date.now());
  }

  baslat(yay: Yayinci): void {
    this.yay = yay;
    if (!SSN_ANAHTAR_BICIMI.test(this.anahtar)) {
      this.bildir({ tip: "hata", neden: "Bu bir Lumni bağlantı anahtarına benzemiyor (lumni_ssn_ ile başlar)." });
      return;
    }
    this.bildir({ tip: "baglaniyor" });
    void this.sorgula();
    if (this.lumni) {
      this.kanalZamani = setInterval(() => void this.kanaliOku(), KANAL_MS);
      this.yenilemeZamani = setInterval(() => this.hayvanlariYenile(), HAYVAN_TAZE_MS);
    }
  }

  durdur(): void {
    this.durdu = true;
    if (this.zamanlayici) clearTimeout(this.zamanlayici);
    if (this.sormaZamani) clearTimeout(this.sormaZamani);
    if (this.kanalZamani) clearInterval(this.kanalZamani);
    if (this.yenilemeZamani) clearInterval(this.yenilemeZamani);
    this.zamanlayici = this.sormaZamani = this.kanalZamani = this.yenilemeZamani = null;
    this.yay = null;
  }

  private planla(ms: number): void {
    if (this.durdu) return;
    this.zamanlayici = setTimeout(() => {
      this.zamanlayici = null;
      void this.sorgula();
    }, ms);
  }

  private bagliDurumu(): BaglantiDurumu {
    return this.lumni?.okuyucu.olu
      ? { tip: "bagli", kanalAdi: "Lumni", uyari: "Lumni oturumu kapandı: Lumni hayvanları için Ayarlar'dan yeniden oturum aç." }
      : { tip: "bagli", kanalAdi: "Lumni" };
  }

  /** Lumni oturumu düştüyse bir kez söyle (sohbet okunmaya devam eder). */
  private oluyuDenetle(): void {
    if (!this.lumni?.okuyucu.olu || this.oluBildirildi) return;
    this.oluBildirildi = true;
    if (this.bagli) this.bildir(this.bagliDurumu());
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
        this.bildir(this.bagliDurumu());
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
  private hayvanYolla(kisi: string, h: Hayvan): void {
    const once = this.gonderilen.get(kisi);
    if (once && once.tur === h.tur && once.evre === h.evre && once.solgun === h.solgun) return;
    this.gonderilen.set(kisi, h);
    this.yay?.({ tip: "hayvan", bilgi: { kisi, ...h } });
  }

  private atanmis(kisi: string, k: HayvanKaydi): Hayvan {
    return { tur: turSec(kisi, k.tur), evre: evreHesapla(k.sayi), solgun: false };
  }

  private satir(s: SsnSatir): void {
    const o = ssnSatiriOku(s);
    if (!o || !this.yay) return;
    this.sonSatir.set(o.kisi, this.saat());
    if (this.sonSatir.size > 2000) this.sonSatiriBuda();
    if (this.lumni && !this.lumni.okuyucu.olu && lumniKisisiMi(o.kisi)) {
      const g = this.gercek.get(o.kisi);
      const bekleyen = this.bekletilen.get(o.kisi);
      if (bekleyen || (!g && this.saat() >= this.durgunSonu)) {
        // İlk kez görülen kişi: cevap gelene dek bekler (bir sorgu süresi; en çok 20 satır).
        if (!bekleyen) this.bekletilen.set(o.kisi, [o]);
        else if (bekleyen.length < 20) bekleyen.push(o);
        this.sor(o.kisi);
        return;
      }
      // Bilinmiyor (Lumni'ye şu an ulaşılamıyor) ya da eskimiş: elimizdekiyle sürer, arkada sorulur.
      if (!g || this.saat() - g.zaman > HAYVAN_TAZE_MS) this.sor(o.kisi);
    }
    this.isle(o);
  }

  /** Satırı bildiklerimizle sahneye yolla. */
  private isle(o: SatirOlayi): void {
    if (!this.yay) return;
    const kayit: HayvanKaydi = { ...(this.hafiza.oku(o.kisi) ?? { sayi: 0 }) };
    const gercek = this.lumni ? this.gercek.get(o.kisi)?.h ?? null : null;
    if (o.tur === "soz") {
      kayit.sayi += 1;
      const secim = hayvanKomutu(o.metin);
      if (secim && !gercek) kayit.tur = secim; // Lumni hayvanı olanın türü Lumni'den gelir
      this.hafiza.yaz(o.kisi, kayit);
    }
    if (!gercek && this.lumni?.kimler === "sahipler") return; // yalnız Lumni hayvanı olanlar
    this.hayvanYolla(o.kisi, gercek ?? this.atanmis(o.kisi, kayit));
    if (o.tur === "soz") {
      this.yay({ tip: "mesaj", id: `ssn-${++this.n}`, kisi: o.kisi, ad: o.ad, metin: o.metin, hedefKisi: null });
    } else {
      // İkram ve takip: hayvan sahnedeyse kutlar (gerçek bir eylem; üstünlük vermez).
      this.yay({ tip: "ikram", kisi: o.kisi, ad: o.ad, adet: o.adet });
    }
  }

  // ------------------------------------------------------------------------------------------ Lumni hayvanları

  private sor(kisi: string): void {
    this.sorulacak.add(kisi);
    if (this.sormaZamani || this.soruluyor || this.durdu) return;
    this.sormaZamani = setTimeout(() => {
      this.sormaZamani = null;
      void this.sorgu();
    }, Math.max(SORMA_GECIKMESI_MS, this.durgunSonu - this.saat()));
  }

  private async sorgu(): Promise<void> {
    if (!this.lumni || this.durdu || this.soruluyor) return;
    const kisiler = [...this.sorulacak];
    this.sorulacak.clear();
    if (!kisiler.length) return;
    this.soruluyor = true;
    let cevap: Map<string, LumniHayvani> | null = null;
    try {
      cevap = await this.lumni.okuyucu.hayvanlar(kisiler);
    } finally {
      this.soruluyor = false;
    }
    if (this.durdu) return;
    const simdi = this.saat();
    // Okunamadı: bir dakika ara (Lumni'yi ve yayıncının kendi Lumni sekmelerinin istek sınırını yormasın).
    this.durgunSonu = cevap ? 0 : simdi + SORGU_ARASI_MS;
    if (!cevap) for (const kisi of kisiler) if (!this.bekletilen.has(kisi)) this.sorulacak.add(kisi);
    for (const kisi of kisiler) {
      if (cevap) {
        const once = this.gercek.get(kisi);
        const h = cevap.get(kisi) ?? null;
        this.gercek.set(kisi, { h, zaman: simdi });
        if (!this.bekletilen.has(kisi)) this.degisti(kisi, once?.h ?? null, h);
      }
      // Okunamadıysa (ağ, oturum): bekleyen satırlar bildiklerimizle geçer; «herkes» seçiliyse atanmış hayvan iner.
      const bekleyen = this.bekletilen.get(kisi);
      this.bekletilen.delete(kisi);
      for (const o of bekleyen ?? []) this.isle(o);
    }
    if (this.gercek.size > 3000) this.gercegiBuda();
    this.oluyuDenetle();
    if (this.sorulacak.size) this.sor([...this.sorulacak][0]);
  }

  /** Sahnedeki kişinin Lumni hayvanı değişti (büyüdü, soldu, gizlendi, yeni çıktı). */
  private degisti(kisi: string, once: LumniHayvani | null, simdi: LumniHayvani | null): void {
    if (!this.gonderilen.has(kisi)) return; // sahnede değil: bir dahaki sözünde doğrusu iner
    if (simdi) return this.hayvanYolla(kisi, simdi);
    if (!once) return;
    // Lumni hayvanı artık görünmüyor (gizlendi ya da kişi kanaldan yasaklandı): o hayvan sahneden kalkar.
    if (this.lumni?.kimler === "sahipler") {
      this.gonderilen.delete(kisi);
      this.yay?.({ tip: "hayvansiz", kisi });
    } else {
      this.hayvanYolla(kisi, this.atanmis(kisi, this.hafiza.oku(kisi) ?? { sayi: 0 }));
    }
  }

  /** Son yarım saatte yazanların Lumni hayvanını yeniden sor (gizleyen sahneden kalksın, büyüyen büyüsün). */
  private hayvanlariYenile(): void {
    if (!this.lumni || this.lumni.okuyucu.olu) return this.oluyuDenetle();
    const simdi = this.saat();
    for (const [kisi, z] of this.sonSatir) if (simdi - z < ILGI_MS && lumniKisisiMi(kisi)) this.sorulacak.add(kisi);
    if (this.sorulacak.size) this.sor([...this.sorulacak][0]);
  }

  /** Kanalda görünenleri oku: listede görülmüş biri art arda iki okumada yoksa hayvanı sahneden ayrılır. */
  private async kanaliOku(): Promise<void> {
    if (!this.lumni || this.durdu || this.kanalOkunuyor) return;
    if (this.lumni.okuyucu.olu) return this.oluyuDenetle();
    this.kanalOkunuyor = true;
    let r: { kisiler: Set<string>; tam: boolean } | null;
    try {
      r = await this.lumni.okuyucu.kanaldakiler();
    } finally {
      this.kanalOkunuyor = false;
    }
    // Okunamadı (erişim yoksa okuyucu boş liste yerine bunu verir) ya da liste eksik olabilir: kimse çıkarılmaz.
    if (this.durdu || !r || r.tam) return this.oluyuDenetle();
    for (const k of r.kisiler) this.gorulen.set(k, 0);
    const simdi = this.saat();
    for (const [k, yok] of this.gorulen) {
      if (r.kisiler.has(k)) continue;
      if (yok + 1 < 2 || simdi - (this.sonSatir.get(k) ?? 0) < AYRILMA_SESSIZLIGI_MS) {
        this.gorulen.set(k, yok + 1);
        continue;
      }
      this.gorulen.delete(k);
      if (this.gonderilen.delete(k)) this.yay?.({ tip: "ayrildi", kisi: k });
    }
    if (this.gorulen.size > 1000) for (const [k, yok] of this.gorulen) if (yok > 0) this.gorulen.delete(k);
  }

  private sonSatiriBuda(): void {
    const simdi = this.saat();
    for (const [k, z] of this.sonSatir) if (simdi - z > ILGI_MS) this.sonSatir.delete(k);
  }

  private gercegiBuda(): void {
    const simdi = this.saat();
    for (const [k, g] of this.gercek) if (simdi - g.zaman > ILGI_MS && !this.gonderilen.has(k)) this.gercek.delete(k);
  }
}
