// Olay merkezi (Electron ana sürecinde, Node): tek kaynak (Lumni ya da demo) çalışır, olaylar her dinleyiciye
// (masaüstü şeridi, OBS sayfaları) dağıtılır. Yeni bağlanan dinleyici sahnedekileri hemen görür: hayvan bilgileri ve
// kişilerin son sözü (balonsuz, «geçmiş» olarak) yeniden yollanır.
//
// Sohbet metni yalnız bellekte durur (son 25 dakika, kişi başına bir söz); diske yazılmaz.

import { DemoKaynak } from "../kaynak/demo";
import { LumniOkuyucu, kanalaBagla, oturumGecerliMi, type LumniOturumu } from "../kaynak/lumniOturum";
import { SsnKaynak, SSN_ANAHTAR_BICIMI, bellekHafizasi, ssnKanali, type HayvanHafizasi } from "../kaynak/ssn";
import type { HayvanBilgisi, KaynakOlayi } from "../cekirdek/tipler";
import type { BaglantiDurumu, Kaynak } from "../kaynak/tipler";

export type { BaglantiDurumu } from "../kaynak/tipler";
export type { HayvanHafizasi, HayvanKaydi } from "../kaynak/ssn";
export type { LumniOturumu } from "../kaynak/lumniOturum";
export { SSN_ANAHTAR_BICIMI, oturumGecerliMi, ssnKanali };

/** Giriş penceresinden gelen oturumu hemen tazele (Tıpış tek sahibi olur); düşükse hata fırlatır. */
export async function lumniOturumuDogrula(o: LumniOturumu, getir?: typeof fetch): Promise<LumniOturumu> {
  return new LumniOkuyucu(o, () => {}, getir).dogrula();
}

/** «Oturumu kapat»: oturumu Lumni'de de kapatır (hata yutulur). */
export async function lumniOturumuKapat(o: LumniOturumu, getir?: typeof fetch): Promise<void> {
  if (oturumGecerliMi(o)) await new LumniOkuyucu(o, () => {}, getir).kapat();
}

export interface MerkezAyari {
  /** Lumni bağlantı anahtarı (lumni_ssn_…). Yoksa sahne boş kalır. */
  anahtar: string | null;
  /** Yalnız geliştirme ve ölçüm (--demo): uydurma sohbet. Kurulu uygulamada hiç görünmez. */
  demo?: boolean;
  /** Kişilerin seçtiği tür ve söz sayısı (masaüstü dosyaya yazar). */
  hafiza?: HayvanHafizasi;
  /** Yalnız deneme: Lumni ucu yerine yerel sahte sunucu. */
  api?: string;
  /** İsteğe bağlı Lumni oturumu: gerçek hayvanlar ve yayından çıkanın hayvanının ayrılması. */
  lumni?: {
    oturum: LumniOturumu;
    /** Oturumun kimliği: yeni oturum açılınca değişir. Aynı kaldıkça okuyucu (ve jetonu) korunur. */
    surum: number;
    kimler: "herkes" | "sahipler";
    /** Tazelenen oturumu sakla; null: oturum düştü. */
    kaydet(o: LumniOturumu | null): void;
  } | null;
}

export interface Dinleyici {
  olay(o: KaynakOlayi): void;
  durum(d: BaglantiDurumu): void;
  /** Kaynak değişti: dinleyici sahnesini boşaltsın (sayfayı yeniler). */
  sifirla?(): void;
}

type Mesaj = Extract<KaynakOlayi, { tip: "mesaj" }>;
const HATIRA_MS = 25 * 60 * 1000;

export class Merkez {
  private kaynak: Kaynak | null = null;
  private readonly dinleyiciler = new Set<Dinleyici>();
  private readonly hayvanlar = new Map<string, HayvanBilgisi>();
  private readonly sonSoz = new Map<string, { olay: Mesaj; zaman: number }>();
  private sonDurum: BaglantiDurumu = { tip: "baglaniyor" };
  private kusak = 0;
  /** Lumni oturumunun tek okuyucusu: merkez yeniden başlasa da korunur (tazelenen jeton kaybolmasın). */
  private okuyucu: { surum: number; o: LumniOkuyucu } | null = null;
  private lumniKaydet: ((o: LumniOturumu | null) => void) | null = null;

  baslat(a: MerkezAyari): void {
    const oncekiVardi = this.kaynak !== null;
    this.durdur();
    if (oncekiVardi) for (const d of this.dinleyiciler) d.sifirla?.();
    const kusak = ++this.kusak; // eski kaynaktan geç gelen olay yeni sahneye karışmasın
    const yay = (o: KaynakOlayi) => {
      if (kusak === this.kusak) this.dagit(o);
    };
    const bildir = (d: BaglantiDurumu) => {
      if (kusak === this.kusak) this.durumDagit(d);
    };
    if (a.demo) {
      this.kaynak = new DemoKaynak({ tohum: (Date.now() % 9973) + 1, kisiSayisi: 8, aralik: 2.6 });
      bildir({ tip: "bagli", kanalAdi: "Demo sohbet" });
    } else if (a.anahtar) {
      const kanal = ssnKanali(a.anahtar);
      const okuyucu = kanal && a.lumni ? this.okuyucuAl(a.lumni) : null;
      if (!okuyucu) this.okuyucuBirak();
      const lumni = okuyucu && kanal && a.lumni ? { okuyucu: kanalaBagla(okuyucu, kanal), kimler: a.lumni.kimler } : null;
      this.kaynak = new SsnKaynak(a.anahtar, bildir, a.hafiza ?? bellekHafizasi(), a.api, undefined, { lumni });
    } else {
      this.kaynak = null;
      bildir({ tip: "hata", neden: "Lumni bağlantı anahtarı yok: Ayarlar'dan ekle." });
      return;
    }
    try {
      void Promise.resolve(this.kaynak.baslat(yay)).catch((e: unknown) => bildir({ tip: "hata", neden: String(e) }));
    } catch (e) {
      bildir({ tip: "hata", neden: String(e) });
    }
  }

  private okuyucuAl(l: NonNullable<MerkezAyari["lumni"]>): LumniOkuyucu | null {
    this.lumniKaydet = l.kaydet;
    if (this.okuyucu && this.okuyucu.surum === l.surum && !this.okuyucu.o.olu) return this.okuyucu.o;
    if (!oturumGecerliMi(l.oturum)) return null;
    const o: LumniOkuyucu = new LumniOkuyucu(l.oturum, (x) => {
      if (this.okuyucu?.o === o) this.lumniKaydet?.(x); // yerine yenisi geçtiyse (çıkış, yeni oturum) söz hakkı yok
    });
    this.okuyucu = { surum: l.surum, o };
    return o;
  }

  private okuyucuBirak(): void {
    this.okuyucu = null;
    this.lumniKaydet = null;
  }

  durdur(): void {
    this.kaynak?.durdur();
    this.kaynak = null;
    this.hayvanlar.clear();
    this.sonSoz.clear();
    // Dinleyicilerin sahnesi de boşalsın.
    this.kusak++;
  }

  get durum(): BaglantiDurumu {
    return this.sonDurum;
  }

  /** Dinleyici ekle; sahnedekiler hemen yollanır. Dönen işlev dinleyiciyi çıkarır. */
  dinle(d: Dinleyici): () => void {
    this.dinleyiciler.add(d);
    const simdi = Date.now();
    for (const b of this.hayvanlar.values()) d.olay({ tip: "hayvan", bilgi: b });
    for (const { olay, zaman } of this.sonSoz.values()) if (simdi - zaman < HATIRA_MS) d.olay({ ...olay, gecmis: true });
    d.durum(this.sonDurum);
    return () => this.dinleyiciler.delete(d);
  }

  private dagit(o: KaynakOlayi): void {
    switch (o.tip) {
      case "hayvan":
        this.hayvanlar.set(o.bilgi.kisi, o.bilgi);
        if (this.hayvanlar.size > 400) this.temizle();
        break;
      case "hayvansiz":
      case "ayrildi":
        this.hayvanlar.delete(o.kisi);
        this.sonSoz.delete(o.kisi);
        break;
      case "mesaj": {
        this.sonSoz.set(o.kisi, { olay: o, zaman: Date.now() });
        if (this.sonSoz.size > 300) this.temizle();
        break;
      }
      case "sil":
        for (const [k, s] of this.sonSoz) if (s.olay.id === o.id) this.sonSoz.delete(k);
        break;
    }
    for (const d of this.dinleyiciler) d.olay(o);
  }

  private durumDagit(d: BaglantiDurumu): void {
    this.sonDurum = d;
    for (const x of this.dinleyiciler) x.durum(d);
  }

  private temizle(): void {
    const simdi = Date.now();
    for (const [k, s] of this.sonSoz) if (simdi - s.zaman > HATIRA_MS) this.sonSoz.delete(k);
    // Uzun süredir konuşmayanın hayvan bilgisi de gitsin (sahnede değil; yeniden konuşunca yeniden sorulur).
    if (this.hayvanlar.size > 400) for (const k of this.hayvanlar.keys()) if (!this.sonSoz.has(k)) this.hayvanlar.delete(k);
  }
}
