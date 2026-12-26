// Sohbet satırından sahneye: bütün kaynakların (Lumni, Twitch, YouTube, Social Stream Ninja) ortak yolu.
//   Kaynak yalnız satır üretir: kim (platform önekli kimlik), adı, sözü ya da ikramı. Hayvanı burada atanır: türü kimlikten
//   sabit (kişi «!hayvan kedi» ile değiştirir), evresi yazdıkça büyür. Kazanılır, satın alınmaz. Seçilen tür ve söz sayısı
//   yerelde (HayvanHafizasi) tutulur; sohbet metni diske yazılmaz.

import { atkiKomutu, atkiSecimiMi, type AtkiSecimi } from "../cekirdek/atki";
import { ozet } from "../cekirdek/rastgele";
import { komutOku } from "../cekirdek/metin";
import { EN_COK_SIMGE, type Simge } from "../cekirdek/simge";
import { LUMNI_TURLERI, type Evre, type Tur } from "../cekirdek/tipler";
import { hayvanKomutu } from "../cekirdek/turSecimi";
import type { Yayinci } from "./tipler";

export interface HayvanKaydi {
  /** Kişinin «!hayvan» ile seçtiği tür (yoksa kimliğinden). */
  tur?: Tur;
  /** Gördüğümüz söz sayısı (evre buna göre). */
  sayi: number;
  /** «!atkı» ile seçtiği atkı ya da «yok» (yoksa kanalın atkısı takılır). */
  atki?: AtkiSecimi;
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

/**
 * Kişinin türü: seçtiği ya da kimliğinden sabit (her açılışta aynı). Atama Lumni'nin 28 türüyle yapılır: sonradan
 * eklenen tür (fok) kimsenin hayvanını değiştirmez, yalnız «!hayvan» ile seçilir.
 */
export function turSec(kisi: string, secilen?: Tur): Tur {
  return secilen ?? LUMNI_TURLERI[ozet(kisi) % LUMNI_TURLERI.length];
}

export { hayvanKomutu };

/** Olay biçimi kimliği en çok 64 karakter kabul eder: platform öneki + ham kimlik, uzunsa özeti. */
export function kisiKimligi(platform: string, ham: string): string {
  const k = `${platform}:${ham}`;
  return k.length <= 64 ? k : `${platform}:#${ozet(ham).toString(36)}${ham.length.toString(36)}`;
}

/** Bir sohbet satırı (platformdan bağımsız). */
export interface Satir {
  tur: "soz" | "ikram" | "takip";
  /** Platform önekli kimlik (kisiKimligi); Lumni kişileri öneksiz (eski hafıza korunur). */
  kisi: string;
  ad: string;
  metin: string;
  adet: number;
  /** Platformun mesaj kimliği: silinince balon da kalkar. */
  mesajKimligi?: string;
  /** Sözdeki platform ifadeleri (balonda resim olur). */
  simgeler?: Simge[];
  /**
   * Yazan kanalın yayıncısı. Yalnız platformun kendi işaretinden (Twitch: oda kimliği = kişi kimliği; YouTube: sahip
   * rozeti), asla görünen addan. Yayıncının «!parti»si bütün sürüyü dans ettirir.
   */
  yayinci?: boolean;
}

export type Hayvan = { tur: Tur; evre: Evre; solgun: boolean; atki?: AtkiSecimi };

/** Hafızadan okunan atkı seçimi (dosya elle bozulmuş olabilir: geçersizi yok sayar). */
const atkiSecimi = (k: HayvanKaydi): { atki?: AtkiSecimi } => (atkiSecimiMi(k.atki) ? { atki: k.atki } : {});

const EN_COK_KISI = 3000;
/**
 * Aynı hayvan bilgisi bu süreden sonra yeniden yollanır: sonradan açılan sayfa (OBS, şerit) merkezden yalnız son
 * 25 dakikada görüleni alır; uzun susup yeniden yazanın hayvanı orada da insin.
 */
const TAZELE_MS = 20 * 60_000;

/** Bir kaynağın sahneye giden yolu: hayvan atar, sözü ve ikramı yollar, silineni kaldırır. */
export class Suru {
  /** Sahneye yollanmış hayvanlar (kişi → son bilgi). */
  readonly gonderilen = new Map<string, Hayvan & { zaman: number }>();
  private n = 0;
  /** Platform mesaj kimliği → sahnedeki mesaj kimliği (silme için; son 500). */
  private mesajlar = new Map<string, { id: string; kisi: string }>();

  /**
   * @param onEk sahne mesaj kimliklerinin öneki (kaynaklar karışmasın).
   * @param yay kaynak durduysa null döner.
   */
  constructor(
    private readonly onEk: string,
    private readonly hafiza: HayvanHafizasi,
    private readonly yay: () => Yayinci | null,
  ) {}

  /** Kişinin hayvan bilgisini (değiştiyse) yolla. */
  hayvanYolla(kisi: string, h: Hayvan): void {
    const once = this.gonderilen.get(kisi);
    // En son yazan sona; kalabalık yayında tablo sınırlı kalır (çıkarılan çoktan sahneden ayrılmıştır, yazarsa yeniden iner).
    const simdi = Date.now();
    const ayni =
      once && once.tur === h.tur && once.evre === h.evre && once.solgun === h.solgun && once.atki === h.atki && simdi - once.zaman < TAZELE_MS;
    this.gonderilen.delete(kisi);
    this.gonderilen.set(kisi, { ...h, zaman: ayni ? once.zaman : simdi });
    if (this.gonderilen.size > EN_COK_KISI) this.gonderilen.delete(this.gonderilen.keys().next().value as string);
    if (ayni) return;
    this.yay()?.({ tip: "hayvan", bilgi: { kisi, ...h } });
  }

  /** Kişinin gerçek (Lumni) hayvanı + kendi seçtiği atkı. */
  gercekle(kisi: string, h: Hayvan, k: HayvanKaydi = this.hafiza.oku(kisi) ?? { sayi: 0 }): Hayvan {
    const { atki: _, ...yalin } = h;
    return { ...yalin, ...atkiSecimi(k) };
  }

  atanmis(kisi: string, k: HayvanKaydi = this.hafiza.oku(kisi) ?? { sayi: 0 }): Hayvan {
    return { tur: turSec(kisi, k.tur), evre: evreHesapla(k.sayi), solgun: false, ...atkiSecimi(k) };
  }

  /**
   * Satırı sahneye yolla.
   * @param gercek kişinin kendi (Lumni) hayvanı; varsa atanmışın yerine iner, «!hayvan» ona işlemez («!atkı» işler: atkı
   *   kişinin kendi süsüdür, hayvanını değiştirmez).
   * @param yalnizSahipler gerçek hayvanı olmayanın hiçbir şeyi inmez (söz sayısı yine tutulur).
   */
  isle(o: Satir, gercek: Hayvan | null = null, yalnizSahipler = false): void {
    const yay = this.yay();
    if (!yay) return;
    // Parti, yayıncının sözünden sonra yollanır (önce kendi balonu çıkar); sahne sıklığı kendisi sınırlar.
    const parti = o.tur === "soz" && o.yayinci === true && komutOku(o.metin)?.ad === "parti";
    const kayit: HayvanKaydi = { ...(this.hafiza.oku(o.kisi) ?? { sayi: 0 }) };
    if (o.tur === "soz") {
      kayit.sayi += 1;
      const secim = hayvanKomutu(o.metin);
      if (secim && !gercek) kayit.tur = secim;
      const atki = atkiKomutu(o.metin);
      if (atki?.tip === "atki") kayit.atki = atki.atki;
      else if (atki?.tip === "yok") kayit.atki = "yok";
      this.hafiza.yaz(o.kisi, kayit);
    }
    if (!gercek && yalnizSahipler) {
      if (parti) yay({ tip: "parti" });
      return;
    }
    this.hayvanYolla(o.kisi, gercek ? this.gercekle(o.kisi, gercek, kayit) : this.atanmis(o.kisi, kayit));
    const ad = o.ad.slice(0, 80);
    if (o.tur === "soz") {
      const id = `${this.onEk}-${++this.n}`;
      if (o.mesajKimligi) {
        this.mesajlar.set(o.mesajKimligi, { id, kisi: o.kisi });
        if (this.mesajlar.size > 500) this.mesajlar.delete(this.mesajlar.keys().next().value as string);
      }
      const simgeler = o.simgeler?.length ? o.simgeler.slice(0, EN_COK_SIMGE) : undefined;
      yay({ tip: "mesaj", id, kisi: o.kisi, ad, metin: o.metin.slice(0, 2000), hedefKisi: null, ...(simgeler ? { simgeler } : {}) });
      if (parti) yay({ tip: "parti" });
    } else {
      // İkram ve takip: hayvan sahnedeyse kutlar (gerçek bir eylem; üstünlük vermez).
      yay({ tip: "ikram", kisi: o.kisi, ad, adet: Math.min(99, Math.max(1, o.adet)) });
    }
  }

  /** Platformda silinen mesajın balonu kalkar. */
  sil(mesajKimligi: string): void {
    const m = this.mesajlar.get(mesajKimligi);
    if (!m) return;
    this.mesajlar.delete(mesajKimligi);
    this.yay()?.({ tip: "sil", id: m.id });
  }

  /**
   * Moderatör kişinin sözlerini kaldırdı (uzaklaştırma, yasak): sözleri silinir; yasaklandıysa hayvanı da sahneden kalkar.
   */
  kisiyiTemizle(kisi: string, hayvaniDaKalksin: boolean): void {
    for (const [k, m] of this.mesajlar) {
      if (m.kisi !== kisi) continue;
      this.mesajlar.delete(k);
      this.yay()?.({ tip: "sil", id: m.id });
    }
    if (!hayvaniDaKalksin) return;
    // Tablodan çoktan düşmüş olsa da yollanır: sahnede bilgisi kalmış olabilir.
    this.gonderilen.delete(kisi);
    this.yay()?.({ tip: "hayvansiz", kisi });
  }
}
