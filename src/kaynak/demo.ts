// Demo kaynağı: Lumni'ye bağlanmadan bir akşam sohbeti oynatır (geliştirme, site, ölçüm, OBS önizlemesi).
// Kişiler uydurmadır ve böyle görünür; gerçek bir kanal gibi sunulmaz.

import { komutOku } from "../cekirdek/metin";
import type { Atki } from "../cekirdek/atki";
import { aralik, sec, tohumlu, type Rastgele } from "../cekirdek/rastgele";
import type { Simge } from "../cekirdek/simge";
import type { Evre, KaynakOlayi, Tur } from "../cekirdek/tipler";
import type { Kaynak, Yayinci } from "./tipler";

interface Kisi {
  kisi: string;
  ad: string;
  tur: Tur;
  evre: Evre;
  solgun: boolean;
  atki?: Atki;
}

const ADLAR = ["Ayşe", "Mert", "Elif", "Can", "Zeynep", "Deniz", "Burak", "Ece", "Kerem", "Selin", "Emre", "Nazlı", "Ozan", "İpek", "Tolga", "Defne", "Arda", "Melis", "Kaan", "Duru", "Efe", "Lal", "Umut", "Nehir"];
const TURLER: Tur[] = ["kedi", "panda", "tilki", "tavsan", "aslan", "kopek", "koala", "tekboynuz", "fil", "rakun", "kaplan", "inek", "koyun", "sincap", "ayi", "zebra", "maymun", "domuz", "ren", "buldok", "geyik", "esek", "terrier", "suaygiri"];
/** Demoda her üç kişiden biri atkılı (sırayla bu renkler; rastgele sayı tüketmez, demo akışı aynı kalır). */
const ATKILAR: Atki[] = ["sari-kirmizi", "siyah-beyaz", "sari-lacivert", "bordo-mavi", "yesil-beyaz", "mor-turuncu"];
const SOZLER = [
  "selam herkese 👋", "bu akşam çok güzel geçiyor", "çayımı aldım geldim ☕", "hahaha çok iyiydi", "ben de buradayım!",
  "iyi akşamlar", "bugün çok yorgunum ama buradayım", "müzik harika 🎶", "kim ne yapıyor bu akşam?", "aaa çok tatlı",
  "geldim geldim", "biraz sohbet edelim mi?", "bu şarkıyı kim açtı 😄", "yarın da gelirim", "afiyet olsun",
  "gerçekten mi?", "😂😂", "bir çay daha alayım", "dışarıda yağmur var, iyi ki buradayım", "bugün ilk kez geldim",
  "GG 👏", "çok tatlı ❤️", "vay be 😮", "of uykum geldi 🥱", "🔥🔥🔥", "sjsjsjsj",
];
/** Ölçüm demosunun ifadesi (?simge): sayfanın kendi hareketli resmi; gerçek bir platform ifadesi değil. */
const OLCUM_SIMGESI: Simge = { tur: "yerel", kimlik: "olcum", ad: "TipisDans" };
const CEVAPLAR = ["hoş geldin!", "sen de mi buradasın 😄", "aynen öyle", "çok haklısın", "nasılsın?", "iyiyim, sen?", "özlemiştik seni"];

export interface DemoAyar {
  tohum: number;
  /** Aynı anda en çok kaç kişi konuşsun. */
  kisiSayisi: number;
  /** Ortalama mesaj aralığı (sn). */
  aralik: number;
  /** Kapışma, dans gibi oyun anları açık mı. */
  oyun: boolean;
  /** Açılışta herkes ilk 3 saniyede selam versin (ölçüm, site). */
  hepsiSelam: boolean;
  /** İlk sohbet turundan önceki bekleme (sn). */
  ilkGecikme: number;
  /** Sözlerin yarısına hareketli bir ifade ekle (yalnız ölçüm: ifadelerin işlemci yükü). */
  simge: boolean;
  /** Bu kadar saniyede bir yayıncı partisi (0: yok; ölçüm: partinin işlemci yükü). */
  parti: number;
}

export class DemoKaynak implements Kaynak {
  private readonly ayar: DemoAyar;
  private readonly rnd: Rastgele;
  private kisiler: Kisi[] = [];
  private zamanlayici: ReturnType<typeof setTimeout> | null = null;
  private yay: Yayinci | null = null;
  private n = 0;
  private sonKonusan: Kisi | null = null;
  private partiZamani: ReturnType<typeof setInterval> | null = null;

  constructor(ayar: Partial<DemoAyar> = {}) {
    this.ayar = { tohum: 42, kisiSayisi: 8, aralik: 2.4, oyun: true, hepsiSelam: false, ilkGecikme: 0.4, simge: false, parti: 0, ...ayar };
    this.rnd = tohumlu(this.ayar.tohum);
    for (let i = 0; i < this.ayar.kisiSayisi; i++) {
      this.kisiler.push({
        kisi: `demo-${i}`,
        ad: ADLAR[i % ADLAR.length],
        tur: TURLER[(i + this.ayar.tohum) % TURLER.length],
        evre: (1 + ((i * 7 + this.ayar.tohum) % 4)) as Evre,
        solgun: i % 9 === 5,
        ...(i % 3 === 1 ? { atki: ATKILAR[Math.floor(i / 3) % ATKILAR.length] } : {}),
      });
    }
  }

  baslat(yay: Yayinci): void {
    this.yay = yay;
    for (const k of this.kisiler) {
      yay({ tip: "hayvan", bilgi: { kisi: k.kisi, tur: k.tur, evre: k.evre, solgun: k.solgun, ...(k.atki ? { atki: k.atki } : {}) } });
    }
    if (this.ayar.hepsiSelam) {
      this.kisiler.forEach((k, i) => setTimeout(() => this.soyle(k, sec(this.rnd, SOZLER), null), (i / this.kisiler.length) * 3000));
      this.sira(3 + this.ayar.aralik);
    } else this.sira(this.ayar.ilkGecikme);
    if (this.ayar.parti > 0) this.partiZamani = setInterval(() => this.yay?.({ tip: "parti" }), this.ayar.parti * 1000);
  }

  durdur(): void {
    if (this.zamanlayici) clearTimeout(this.zamanlayici);
    if (this.partiZamani) clearInterval(this.partiZamani);
    this.zamanlayici = null;
    this.partiZamani = null;
    this.yay = null;
  }

  /**
   * Ziyaretçinin kendi sözü (site demosu): «Sen» adıyla, kendi hayvanıyla. Sitede yayıncı ziyaretçidir: «!parti»si
   * bütün sürüyü dans ettirir.
   */
  ziyaretci(metin: string, ad = "Sen", tur: Tur = "kedi", hedefKisi: string | null = null, atki?: Atki): void {
    const yay = this.yay;
    if (!yay || !metin.trim()) return;
    yay({ tip: "hayvan", bilgi: { kisi: "ziyaretci", tur, evre: 3, solgun: false, ...(atki ? { atki } : {}) } });
    this.soyle({ kisi: "ziyaretci", ad }, metin, hedefKisi);
    if (komutOku(metin)?.ad === "parti") this.yay?.({ tip: "parti" });
  }

  /** Kadrodaki bir kişiyi yeniden adlandır/türünü değiştir (site: Pofi'yi panda yap). Başlatmadan önce çağır. */
  kisiDegistir(i: number, ad: string, tur: Tur, evre: Evre = 4, atki?: Atki): void {
    const k = this.kisiler[i];
    if (k) Object.assign(k, { ad, tur, evre, solgun: false, atki });
  }

  /** Bir kişi bir şey söylesin (site komut çipleri, testler). */
  soyle(k: Pick<Kisi, "kisi" | "ad">, metin: string, hedefKisi: string | null): void {
    if (this.ayar.simge && !metin.startsWith("!") && this.rnd() < 0.5) {
      this.yay?.({ tip: "mesaj", id: `d${++this.n}`, kisi: k.kisi, ad: k.ad, metin: `${metin} ${OLCUM_SIMGESI.ad}`, hedefKisi, simgeler: [OLCUM_SIMGESI] });
      return;
    }
    this.yay?.({ tip: "mesaj", id: `d${++this.n}`, kisi: k.kisi, ad: k.ad, metin, hedefKisi });
  }

  private sira(sn: number): void {
    this.zamanlayici = setTimeout(() => this.tur(), sn * 1000);
  }

  private tur(): void {
    if (!this.yay) return;
    const r = this.rnd();
    const k = sec(this.rnd, this.kisiler);
    const digeri = sec(this.rnd, this.kisiler.filter((x) => x !== k));
    if (this.ayar.oyun && r < 0.06) {
      // Rızalı kapışma: davet, kısa bir bekleyiş, kabul.
      this.soyle(k, `!kapış @${digeri.ad}`, null);
      setTimeout(() => this.soyle(digeri, this.rnd() < 0.8 ? "!kabul" : "!pas", null), aralik(this.rnd, 1.5, 3.5) * 1000);
      this.sira(aralik(this.rnd, 7, 10));
      return;
    }
    if (this.ayar.oyun && r < 0.14) {
      this.soyle(k, sec(this.rnd, ["!zıpla", "!dans", "!takla", "!top", `!kalp @${digeri.ad}`, `!beşlik @${digeri.ad}`]), null);
    } else if (this.ayar.oyun && r < 0.17) {
      this.yay({ tip: "ikram", kisi: k.kisi, ad: k.ad, adet: 1 + Math.floor(this.rnd() * 3) });
    } else if (r < 0.42 && this.sonKonusan && this.sonKonusan !== k) {
      // Cevap: bir önceki konuşana. Arada karşılıklı olur → hayvanlar buluşur.
      const o = this.sonKonusan;
      this.soyle(k, `@${o.ad} ${sec(this.rnd, CEVAPLAR)}`, o.kisi);
      if (this.rnd() < 0.55) {
        setTimeout(() => this.soyle(o, `@${k.ad} ${sec(this.rnd, CEVAPLAR)}`, k.kisi), aralik(this.rnd, 1.2, 2.6) * 1000);
      }
    } else {
      this.soyle(k, sec(this.rnd, SOZLER), null);
    }
    this.sonKonusan = k;
    this.sira(aralik(this.rnd, this.ayar.aralik * 0.5, this.ayar.aralik * 1.5));
  }

  /** Sahnede görünen kişiler (site çipleri için). */
  get kadro(): readonly Kisi[] {
    return this.kisiler;
  }
}

export type { KaynakOlayi };
