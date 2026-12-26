// Olay merkezi (Electron ana sürecinde, Node): bağlı her sohbet kaynağı (Lumni, Twitch, YouTube, Social Stream Ninja;
// geliştirmede demo) aynı anda çalışır, olaylar her dinleyiciye (masaüstü şeridi, OBS sayfaları) dağıtılır. Yeni bağlanan
// dinleyici sahnedekileri hemen görür: hayvan bilgileri ve kişilerin son sözü (balonsuz, «geçmiş» olarak) yeniden yollanır.
// Her kaynağın durumu ayrı tutulur (ayarlar penceresi), hepsi tek bir genel durumda toplanır (tepsi, rozet).
//
// Sohbet metni yalnız bellekte durur (son 25 dakika, kişi başına bir söz); diske yazılmaz.

import { DemoKaynak } from "../kaynak/demo";
import { LumniOkuyucu, kanalaBagla, oturumGecerliMi, type LumniOturumu } from "../kaynak/lumniOturum";
import { SsnKaynak, SSN_ANAHTAR_BICIMI, bellekHafizasi, ssnKanali, type HayvanHafizasi } from "../kaynak/ssn";
import { SsnOturumKaynak, ssnOturumu } from "../kaynak/ssnOturum";
import { TwitchKaynak, twitchKanali } from "../kaynak/twitch";
import { YoutubeKaynak, youtubeHedefi } from "../kaynak/youtube";
import { ATKI_RENKLERI, atkiMi, type Atki } from "../cekirdek/atki";
import type { HayvanBilgisi, KaynakOlayi } from "../cekirdek/tipler";
import type { BaglantiDurumu, Kaynak } from "../kaynak/tipler";

export type { BaglantiDurumu } from "../kaynak/tipler";
export type { HayvanHafizasi, HayvanKaydi } from "../kaynak/ssn";
export type { LumniOturumu } from "../kaynak/lumniOturum";
export { ATKI_RENKLERI, SSN_ANAHTAR_BICIMI, atkiMi, oturumGecerliMi, ssnKanali, ssnOturumu, twitchKanali, youtubeHedefi };

/** Giriş penceresinden gelen oturumu hemen tazele (Tıpış tek sahibi olur); düşükse hata fırlatır. */
export async function lumniOturumuDogrula(o: LumniOturumu, getir?: typeof fetch): Promise<LumniOturumu> {
  return new LumniOkuyucu(o, () => {}, getir).dogrula();
}

/** «Oturumu kapat»: oturumu Lumni'de de kapatır (hata yutulur). */
export async function lumniOturumuKapat(o: LumniOturumu, getir?: typeof fetch): Promise<void> {
  if (oturumGecerliMi(o)) await new LumniOkuyucu(o, () => {}, getir).kapat();
}

export interface MerkezAyari {
  /** Lumni bağlantı anahtarı (lumni_ssn_…). */
  anahtar: string | null;
  /** Twitch kanal adı (twitchKanali biçiminde). */
  twitch?: string | null;
  /** YouTube kanalı ya da yayını (youtubeHedefi biçiminde). */
  youtube?: string | null;
  /** Social Stream Ninja oturum kimliği (Kick ve ötekiler). */
  ssnOturum?: string | null;
  /** YouTube istekleri için (deneme). */
  getir?: typeof fetch;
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
/**
 * Kalabalık sohbette balon sınırı (işlemci bütçesi): fazlası düşmez, balonsuz iner (hayvan yine iner, evre sayılır).
 * «!» komutları hiç sınırlanmaz (kapışma daveti, kabul kaybolmasın). Her kaynağın kendi kovası var (kalabalık bir
 * Twitch, Lumni'nin sözlerini boğmasın), hepsinin üstünde ortak bir kova. Kova Lumni'nin toplu satırlarını (20) alır.
 */
const KAYNAK_HIZI = 6;
const KAYNAK_KOVASI = 20;
const TOPLAM_HIZI = 8;
const TOPLAM_KOVASI = 24;
/** Yeni açılan sayfaya (OBS, şerit) en çok bu kadar son söz «geçmiş» olarak yollanır. */
const HATIRA_SAYISI = 60;

/** Jeton kovası: saniyede «hiz» jeton dolar, en çok «sigim» birikir. */
export class Kova {
  private jeton: number;
  private zaman = 0;
  constructor(
    private readonly hiz: number,
    private readonly sigim: number,
  ) {
    this.jeton = sigim;
  }
  al(simdi = Date.now()): boolean {
    this.jeton = Math.min(this.sigim, this.jeton + (this.zaman ? ((simdi - this.zaman) / 1000) * this.hiz : 0));
    this.zaman = simdi;
    if (this.jeton < 1) return false;
    this.jeton -= 1;
    return true;
  }
}

/** Kovada hak yoksa söz balonsuz («geçmiş») iner; komut ve zaten geçmiş olan dokunulmadan geçer. Saf: test edilir. */
export function sozuSinirla(o: Mesaj, kova: Kova, simdi = Date.now()): Mesaj {
  if (o.gecmis || o.metin.trimStart().startsWith("!") || kova.al(simdi)) return o;
  return { ...o, gecmis: true };
}

export interface KaynakDurumu {
  ad: string;
  durum: BaglantiDurumu;
}

/** Kaynakların durumu → tek genel durum: biri bağlıysa bağlı (ötekilerin sorunu uyarı olur). Saf: test edilir. */
export function durumlariBirlestir(parcalar: KaynakDurumu[]): BaglantiDurumu {
  const bagli = parcalar.filter((p) => p.durum.tip === "bagli");
  const notlar = parcalar.flatMap((p) => {
    const d = p.durum;
    if (d.tip === "hata") return [`${p.ad}: ${d.neden}`];
    if (d.tip === "baglaniyor" && d.not) return [`${p.ad}: ${d.not}`];
    if (d.tip === "bagli" && d.uyari) return [d.uyari];
    return [];
  });
  if (bagli.length) {
    const uyari = notlar.join(" ") || undefined;
    return { tip: "bagli", kanalAdi: bagli.map((p) => p.ad).join(", "), ...(uyari ? { uyari } : {}) };
  }
  const bekleyen = parcalar.filter((p) => p.durum.tip === "baglaniyor");
  if (bekleyen.length) {
    const not = notlar.join(" ") || undefined;
    return { tip: "baglaniyor", ...(not ? { not } : {}) };
  }
  if (parcalar.length === 1 && parcalar[0].durum.tip === "hata") return parcalar[0].durum;
  return { tip: "hata", neden: notlar.join(" ") || "Sohbete bağlanılamadı." };
}

export class Merkez {
  private kaynaklar: (KaynakDurumu & { k: Kaynak; yay: (o: KaynakOlayi) => void })[] = [];
  private kova = new Kova(TOPLAM_HIZI, TOPLAM_KOVASI);
  private sonTemizlik = 0;
  private readonly dinleyiciler = new Set<Dinleyici>();
  /** Son 25 dakikada görülenlerin hayvan bilgisi (yeni açılan sayfaya yollanır). */
  private readonly hayvanlar = new Map<string, { bilgi: HayvanBilgisi; zaman: number }>();
  private readonly sonSoz = new Map<string, { olay: Mesaj; zaman: number }>();
  private sonDurum: BaglantiDurumu = { tip: "baglaniyor" };
  private kusak = 0;
  /** Lumni oturumunun tek okuyucusu: merkez yeniden başlasa da korunur (tazelenen jeton kaybolmasın). */
  private okuyucu: { surum: number; o: LumniOkuyucu } | null = null;
  private lumniKaydet: ((o: LumniOturumu | null) => void) | null = null;
  /** Yayıncının seçtiği kanal atkısı: kendi atkısını seçmemiş herkes bunu takar. */
  private kanalAtkisi: Atki | null = null;

  /**
   * Kanal atkısını değiştir (ayarlar). Kaynaklar yeniden başlamaz: sahnedeki herkesin hayvan bilgisi yeni atkıyla
   * yeniden yollanır.
   */
  atkiAyarla(atki: string | null): void {
    const yeni = atkiMi(atki) ? atki : null;
    if (yeni === this.kanalAtkisi) return;
    this.kanalAtkisi = yeni;
    const simdi = Date.now();
    for (const { bilgi, zaman } of this.hayvanlar.values()) {
      if (simdi - zaman >= HATIRA_MS || bilgi.atki !== undefined) continue; // kendi seçimi olanınki değişmez
      for (const d of this.dinleyiciler) d.olay({ tip: "hayvan", bilgi: this.giyindir(bilgi) });
    }
  }

  /**
   * Yayıncının partisi (tepsideki «Parti başlat»): her platformda çalışır; Lumni ve Kick (SSN) yayıncıyı işaretlemediği
   * için oralarda «!parti» yalnız yazanın hayvanını dans ettirir. Sıklığı sahne sınırlar; sonradan açılan sayfaya yollanmaz.
   */
  partiBaslat(): void {
    this.dagit({ tip: "parti" });
  }

  /** Sahneye giden bilgi: kişinin atkısı; seçmediyse kanalınki; «yok» dediyse atkısız. */
  private giyindir(b: HayvanBilgisi): HayvanBilgisi {
    const { atki, ...yalin } = b;
    const takili = atki === "yok" ? null : atki ?? this.kanalAtkisi;
    return takili ? { ...yalin, atki: takili } : yalin;
  }

  baslat(a: MerkezAyari): void {
    const oncekiVardi = this.kaynaklar.length > 0;
    this.durdur();
    if (oncekiVardi) for (const d of this.dinleyiciler) d.sifirla?.();
    const kusak = ++this.kusak; // eski kaynaktan geç gelen olay yeni sahneye karışmasın
    const yay = (o: KaynakOlayi) => {
      if (kusak === this.kusak) this.dagit(o);
    };
    const hafiza = a.hafiza ?? bellekHafizasi();
    const ekle = (ad: string, yap: (bildir: (d: BaglantiDurumu) => void) => Kaynak) => {
      const parca: KaynakDurumu & { k: Kaynak; yay: (o: KaynakOlayi) => void } = { ad, durum: { tip: "baglaniyor" }, k: null as unknown as Kaynak, yay };
      const kova = new Kova(KAYNAK_HIZI, KAYNAK_KOVASI);
      parca.yay = (o) => yay(o.tip === "mesaj" ? sozuSinirla(o, kova) : o);
      parca.k = yap((d) => {
        if (kusak !== this.kusak) return;
        parca.durum = d;
        this.durumDagit(durumlariBirlestir(this.kaynaklar));
      });
      this.kaynaklar.push(parca);
    };
    if (a.demo) {
      ekle("Demo sohbet", () => new DemoKaynak({ tohum: (Date.now() % 9973) + 1, kisiSayisi: 8, aralik: 2.6 }));
      this.kaynaklar[0].durum = { tip: "bagli", kanalAdi: "Demo sohbet" };
    } else {
      if (a.anahtar) {
        const anahtar = a.anahtar;
        const kanal = ssnKanali(anahtar);
        const okuyucu = kanal && a.lumni ? this.okuyucuAl(a.lumni) : null;
        if (!okuyucu) this.okuyucuBirak();
        const lumni = okuyucu && kanal && a.lumni ? { okuyucu: kanalaBagla(okuyucu, kanal), kimler: a.lumni.kimler } : null;
        ekle("Lumni", (b) => new SsnKaynak(anahtar, b, hafiza, a.api, undefined, { lumni }));
      } else this.okuyucuBirak();
      const twitch = a.twitch ? twitchKanali(a.twitch) : null;
      if (twitch) ekle("Twitch", (b) => new TwitchKaynak(twitch, b, hafiza));
      const youtube = a.youtube ? youtubeHedefi(a.youtube) : null;
      if (youtube) ekle("YouTube", (b) => new YoutubeKaynak(youtube, b, hafiza, a.getir));
      const ssn = a.ssnOturum ? ssnOturumu(a.ssnOturum) : null;
      if (ssn) {
        const atla = new Set([...(a.anahtar ? ["lumni"] : []), ...(twitch ? ["twitch"] : []), ...(youtube ? ["youtube"] : [])]);
        ekle("Social Stream Ninja", (b) => new SsnOturumKaynak(ssn, b, hafiza, atla));
      }
    }
    if (!this.kaynaklar.length) {
      this.durumDagit({ tip: "hata", neden: "Sohbet bağlantısı yok: Ayarlar'dan Lumni, Twitch, YouTube ya da Kick ekle." });
      return;
    }
    this.durumDagit(durumlariBirlestir(this.kaynaklar));
    for (const p of this.kaynaklar) {
      const hata = (e: unknown) => {
        if (kusak !== this.kusak) return;
        p.durum = { tip: "hata", neden: String(e) };
        this.durumDagit(durumlariBirlestir(this.kaynaklar));
      };
      try {
        void Promise.resolve(p.k.baslat(p.yay)).catch(hata);
      } catch (e) {
        hata(e);
      }
    }
  }

  /** Her kaynağın kendi durumu (ayarlar penceresi). */
  get kaynakDurumlari(): KaynakDurumu[] {
    return this.kaynaklar.map(({ ad, durum }) => ({ ad, durum }));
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
    for (const p of this.kaynaklar) p.k.durdur();
    this.kaynaklar = [];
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
    for (const { bilgi, zaman } of this.hayvanlar.values()) if (simdi - zaman < HATIRA_MS) d.olay({ tip: "hayvan", bilgi: this.giyindir(bilgi) });
    // Son sözler (en yenileri; sahneyi boğmasın)
    const sozler = [...this.sonSoz.values()].filter((s) => simdi - s.zaman < HATIRA_MS).slice(-HATIRA_SAYISI);
    for (const { olay } of sozler) d.olay({ ...olay, gecmis: true });
    d.durum(this.sonDurum);
    return () => this.dinleyiciler.delete(d);
  }

  private dagit(o: KaynakOlayi): void {
    switch (o.tip) {
      case "hayvan":
        this.hayvanlar.set(o.bilgi.kisi, { bilgi: o.bilgi, zaman: Date.now() });
        break;
      case "hayvansiz":
      case "ayrildi":
        this.hayvanlar.delete(o.kisi);
        this.sonSoz.delete(o.kisi);
        break;
      case "mesaj": {
        o = sozuSinirla(o, this.kova);
        const simdi = Date.now();
        this.sonSoz.delete(o.kisi); // en yeni sona
        this.sonSoz.set(o.kisi, { olay: o, zaman: simdi });
        const h = this.hayvanlar.get(o.kisi);
        if (h) h.zaman = simdi;
        break;
      }
      case "sil":
        for (const [k, s] of this.sonSoz) if (s.olay.id === o.id) this.sonSoz.delete(k);
        break;
    }
    if (Date.now() - this.sonTemizlik > 30_000) this.temizle();
    if (o.tip === "hayvan") o = { tip: "hayvan", bilgi: this.giyindir(o.bilgi) };
    for (const d of this.dinleyiciler) d.olay(o);
  }

  private durumDagit(d: BaglantiDurumu): void {
    this.sonDurum = d;
    for (const x of this.dinleyiciler) x.durum(d);
  }

  /**
   * 25 dakikadır görülmeyenin sözü ve hayvan bilgisi gider. Kaynak aynı bilgiyi 20 dakikada bir yeniden yollar
   * (sohbet.ts), bu yüzden yeniden yazan kişinin hayvanı sonradan açılan sayfada da iner.
   */
  private temizle(): void {
    const simdi = Date.now();
    this.sonTemizlik = simdi;
    for (const [k, s] of this.sonSoz) if (simdi - s.zaman > HATIRA_MS) this.sonSoz.delete(k);
    for (const [k, h] of this.hayvanlar) if (simdi - h.zaman > HATIRA_MS) this.hayvanlar.delete(k);
  }
}
