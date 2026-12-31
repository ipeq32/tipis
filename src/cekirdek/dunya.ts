// Tıpış dünyası: sahnedeki hayvanların saf simülasyonu. Çizici her karede `adim(dt)` çağırır, sonra hayvanları
// ve efektleri okur. Zaman saniye; konum dünya birimi (1 ≈ olgun hayvan boyu), x şeridin solundan, y yerden.
//
// His kuralları (Lumni CLAUDE.md):
// - Görülmek: hayvan yalnız sahibinin GERÇEK sözüyle iner; sahte hareketle «fark edilme» üretilmez.
// - Bağ: iki kişi KARŞILIKLI cevaplaşınca hayvanları birbirine koşar; tek yönlü anma yalnız bakış çevirir.
// - Kapışma rızayla başlar: davet edilen «!kabul» yazmadıkça kavga yok (kontrol davet edilende).
// - Hiçbir üstünlük satın alınmaz: kapışmanın kazananı yazı-turadır, evre ya da ikram etkilemez.
// - Tepki (gülme, sevgi…) yalnız sahibin gerçek sözünden; coşku ve dalga yalnız gerçekten yazanları birleştirir.
// - Rövanş (rovans.ts, kullanıcı 2026-12-31): mozaik_panda kapışmada kaybederse yeneni iki posta döver, tacı alır, lafını
//   söyler. Yazı-tura değişmez, kapışma yine rızayla başlar, başka hiçbir hayvan etkilenmez.
// - Sürüyü etkileyen tek istisna yayıncının partisi (kullanıcı 2026-12-27): yayıncının çağrısı bütün sürüyü dans ettirir. Kimsenin
//   «son eylemi» sayılmaz (sessiz izleyicinin hayvanı sahnede tutulmaz), kimsenin ağzına söz konmaz, kapışma, iniş, koşu
//   ve gidiş bölünmez; parti sırasında sahibin kendi komutu yine geçerlidir.

import { ATKI_RENK_LISTESI, atkiAdi, atkiKomutu, type AtkiKomutu } from "./atki";
import { komutOku, adEsle, anmaBul, balonMetni, balonSuresi, type Komut } from "./metin";
import { aralik, type Rastgele } from "./rastgele";
import { ROVANS_SOZLERI, Rovans, rovansciMi } from "./rovans";
import { ggMi, tepkiBul, type Tepki } from "./tepki";
import { topAdimi, topaVur, topHareketli, topKur, type Top } from "./top";
import { hayvanKomutu, turAdi } from "./turSecimi";
import {
  TURLER,
  VARSAYILAN_AYARLAR,
  type Ayarlar,
  type Durum,
  type Efekt,
  type Hayvan,
  type HayvanBilgisi,
  type KaynakOlayi,
  type Tur,
} from "./tipler";

const YER_UST = 7;           // iniş bu yükseklikten başlar
const INIS_HIZI = 2.4;
const YURUME = 0.85;
const KOSU = 2.8;
const YERCEKIMI = 16;
const KARSILIKLI_SN = 180;   // karşılıklı cevaplaşma penceresi
const DAVET_SN = 30;         // kapışma daveti bu kadar açık kalır
const DAVET_ARASI_SN = 45;   // bir kişi bu sıklıkta davet edebilir
const KAPISMA_SN = 3.2;
const TAC_SN = 180;
const BEKLEYEN_SN = 8;       // hayvan bilgisi gelmeden önceki söz bu kadar bekler
const PAT_SOZLERI = ["PAT!", "ÇAT!", "BAM!", "HOP!", "PıT!", "ZIRT!", "TAK!"];
const TEPKI_ARASI_SN = 2;    // bir hayvan bu sıklıkta tepki verir
const COSKU_SN = 8;          // bu pencerede…
const COSKU_KISI = 4;        // …bu kadar farklı kişi aynı şeyi hissederse coşku
const COSKU_ARASI_SN = 30;   // aynı coşku bu sıklıkta
const DALGA_TOPLAMA_SN = 6;  // «!dalga» katılımı bu kadar açık
const DALGA_ARASI_SN = 20;
const PARTI_ARASI_SN = 15;
const BUYUK_PARTI_SN = 8;          // yayıncının partisi bu kadar sürer…
const BUYUK_PARTI_ARASI_SN = 20;   // …ve bu sıklıkta başlar (art arda yazılan «!parti» sahneyi boğmasın)
/** Hayvan listesinin kısa adresi (balonda, yayında görünür; site ana sayfanın listesine götürür). */
export const HAYVAN_LISTESI = "tipis.kshup.com/hayvanlar";
/** Kısa tepki durumları: sahibinin sözüyle başlar, kendiliğinden biter, her an bölünebilir. */
const TEPKI_DURUMLARI: ReadonlySet<Durum> = new Set(["guluyor", "mutlu", "uzgun", "alkis", "el", "esniyor", "kizgin"]);

export interface Kapisma {
  a: string;
  b: string;
  x: number;
  basi: number;
  bitis: number;
  /** Bulut kuruldu mu (iki taraf da vardı). */
  basladi: boolean;
}

interface Davet {
  kimden: string;
  kime: string | null;
  bitis: number;
}

export type Etkinlik = "bos" | "uyku" | "bosta" | "aktif";

/** Bilinen hayvan bilgisi sınırı (kaynak aynı bilgiyi 20 dakikada bir yeniden yollar; düşen yeniden gelir). */
const EN_COK_BILGI = 4000;

export class Dunya {
  readonly ayar: Ayarlar;
  simdi = 0;
  readonly hayvanlar = new Map<string, Hayvan>();
  readonly kapismalar: Kapisma[] = [];
  /** Süren rövanşlar (neredeyse hep boş). */
  private rovanslar: Rovans[] = [];
  private sonLaf = -1;
  private lafSayisi = 0;
  private efektler: Efekt[] = [];
  private bilgiler = new Map<string, HayvanBilgisi>();
  /** Hayvan bilgisi gelmeden önceki söz. Hem simülasyon hem duvar saatiyle düşer: sahne boşken simülasyon saati durur. */
  private bekleyen = new Map<string, { olay: Extract<KaynakOlayi, { tip: "mesaj" }>; zaman: number; duvar: number; kutla: boolean }>();
  /** İnerken «!kabul» yazanın kabulü: yere değince kapışma başlar. */
  private bekleyenKabul = new Map<string, string>();
  private yonelme = new Map<string, { kime: string; zaman: number }>();
  private davetler: Davet[] = [];
  private sonDavet = new Map<string, number>();
  private patSirasi = 0;
  /** Şeritteki top (yoksa null). */
  top: Top | null = null;
  /** Coşku: tepki → (kişi → son zaman). */
  private coskular = new Map<Tepki, Map<string, number>>();
  private sonCosku = new Map<Tepki, number>();
  private dalga: { katilan: Set<string>; bitis: number } | null = null;
  private sonDalga = -Infinity;
  private sonParti = -Infinity;
  /** Süren yayıncı partisi: bitişi ve sıradaki havai fişeğin zamanı. */
  private buyukParti: { bitis: number; sonraki: number } | null = null;
  private sonBuyukParti = -Infinity;
  /** Sıralı zıplamalar (dalga, coşku). */
  private planli: { kisi: string; zaman: number; hiz: number }[] = [];
  /** Topun çarptığı hayvanların yeri (her karede yeniden kurulmasın diye tek dizi). */
  private readonly engeller: number[] = [];

  constructor(
    ayar: Partial<Ayarlar> = {},
    private readonly rnd: Rastgele = Math.random,
    private readonly duvar: () => number = () => Date.now() / 1000,
    private readonly rovansSozleri: readonly string[] = ROVANS_SOZLERI,
  ) {
    this.ayar = { ...VARSAYILAN_AYARLAR, ...ayar };
  }

  // ------------------------------------------------------------------------------------------------ olaylar

  olay(o: KaynakOlayi): void {
    switch (o.tip) {
      case "hayvan":
        return this.bilgiGeldi(o.bilgi);
      case "hayvansiz":
        return this.hayvaniKaldir(o.kisi);
      case "ayrildi": {
        // Yayından çıktı: bekleyen sözü düşer; hayvan eldeki işi (kapışma dahil) bitince yürüyerek ayrılır.
        this.bekleyen.delete(o.kisi);
        this.bekleyenKabul.delete(o.kisi);
        const h = this.hayvanlar.get(o.kisi);
        if (h) h.ayrildi = true;
        return;
      }
      case "mesaj":
        return this.mesaj(o);
      case "parti":
        return this.partiBaslat();
      case "sil":
        for (const h of this.hayvanlar.values()) if (h.balon?.id === o.id) h.balon = null;
        for (const [k, b] of this.bekleyen) if (b.olay.id === o.id) this.bekleyen.delete(k);
        return;
      case "duzenle":
        for (const h of this.hayvanlar.values()) {
          if (h.balon?.id === o.id) h.balon = { ...h.balon, metin: balonMetni(o.metin) };
        }
        return;
      case "ikram": {
        let h = this.hayvanlar.get(o.kisi);
        if (!h) {
          // Yazmadan ikram eden de görülsün: hayvanı biliniyorsa iner, yere değince kutlar.
          const b = this.bilgiler.get(o.kisi);
          if (!b) return;
          h = this.sahneyeAl(b, o.ad, true) ?? undefined;
          if (h) h.inisteKutla = true;
          return;
        }
        h.sonEylem = this.simdi;
        this.kutla(h, Math.min(3, 1.5 + o.adet * 0.3));
        return;
      }
      case "catladi":
      case "buyudu": {
        const h = this.hayvanlar.get(o.kisi);
        if (h) this.kutla(h, 3);
        else {
          // Bekleyen gerçek bir söz varsa üstüne yazılmaz; yalnız kutlama işareti eklenir.
          const b = this.bekleyen.get(o.kisi);
          if (b) b.kutla = true;
          else this.bekleyen.set(o.kisi, { olay: { tip: "mesaj", id: "", kisi: o.kisi, ad: o.ad, metin: "", hedefKisi: null }, zaman: this.simdi, duvar: this.duvar(), kutla: true });
        }
        return;
      }
    }
  }

  private bilgiGeldi(b: HayvanBilgisi): void {
    const eski = this.bilgiler.get(b.kisi);
    // En son gelen sona; kalabalık bir yayında tablo sınırlı kalır (sahnedeki ve sözü bekleyen kalır).
    this.bilgiler.delete(b.kisi);
    this.bilgiler.set(b.kisi, b);
    if (this.bilgiler.size > EN_COK_BILGI) {
      for (const k of this.bilgiler.keys()) {
        if (this.hayvanlar.has(k) || this.bekleyen.has(k)) continue;
        this.bilgiler.delete(k);
        break;
      }
    }
    const h = this.hayvanlar.get(b.kisi);
    if (h) {
      const buyudu = h.evre < b.evre;
      h.tur = b.tur;
      h.evre = b.evre;
      h.solgun = b.solgun;
      h.atki = b.atki;
      if (buyudu && eski) this.kutla(h, 3);
      return;
    }
    const bek = this.bekleyen.get(b.kisi);
    if (bek && !this.bayat(bek)) {
      this.bekleyen.delete(b.kisi);
      const yeni = this.sahneyeAl(b, bek.olay.ad, !bek.olay.gecmis);
      if (yeni && bek.olay.metin) this.mesaj(bek.olay);
      if (yeni && bek.kutla) {
        if (yeni.durum === "iniyor") yeni.inisteKutla = true;
        else this.kutla(yeni, 3);
      }
    }
  }

  private mesaj(o: Extract<KaynakOlayi, { tip: "mesaj" }>): void {
    let h = this.hayvanlar.get(o.kisi);
    if (!h) {
      const b = this.bilgiler.get(o.kisi);
      if (!b) {
        // Bilgi henüz yok (kaynak soruyor): söz bekler; hayvanı olmayanın sözü süre dolunca düşer.
        const eski = this.bekleyen.get(o.kisi);
        this.bekleyen.set(o.kisi, { olay: o, zaman: this.simdi, duvar: this.duvar(), kutla: eski?.kutla ?? false });
        return;
      }
      h = this.sahneyeAl(b, o.ad, !o.gecmis) ?? undefined;
      if (!h) return;
    }
    h.ad = o.ad;
    if (o.gecmis) return;
    h.sonEylem = this.simdi;
    h.ayrildi = false; // yazdıysa buradadır
    if (h.durum === "gidiyor") {
      // Çıkarken geri çağrıldı: şeridin içine yürüyerek döner (ekran dışında kalmasın).
      h.hedefX = this.sinirla(h.x);
      this.durumYap(h, "yuruyor", 10);
    } else if (h.durum === "uyuyor") this.durumYap(h, "duruyor", aralik(this.rnd, 1, 2));
    h.gorunur = 1;

    const komut = komutOku(o.metin);
    if (komut) return this.komut(h, komut, o.id);
    const secim = hayvanKomutu(o.metin);
    if (secim !== undefined) return this.hayvanSecildi(h, secim, o.id, o.metin);
    const atki = atkiKomutu(o.metin);
    if (atki && this.atkiSecildi(h, atki, o.id)) return;

    h.balon = { id: o.id, metin: balonMetni(o.metin), bitis: this.simdi + balonSuresi(o.metin), ...(o.simgeler?.length ? { simgeler: o.simgeler } : {}) };
    if (h.durum === "duruyor" || h.durum === "yuruyor") this.durumYap(h, "konusuyor", Math.min(3, balonSuresi(o.metin)));

    const hedef = o.hedefKisi ?? anmaBul(o.metin, [...this.hayvanlar.values()].filter((x) => x.kisi !== o.kisi))?.kisi ?? null;
    if (hedef && hedef !== o.kisi) this.yoneldi(h, hedef);

    const tepki = tepkiBul(o.metin);
    if (tepki) this.tepkiVer(h, tepki, o.metin);
  }

  /**
   * «!hayvan …» yazanın balonu: seçtiği tür olduysa söyler; yoksa ya da tür yazmadıysa hayvan listesinin adresini verir
   * (izleyici hangi türlerin olduğunu bilmeyebilir). Seçimi kaynak yapar (hayvan bilgisi bu sözden önce gelir).
   */
  private hayvanSecildi(h: Hayvan, secim: Tur | null, id: string, metin: string): void {
    let yazi: string;
    if (secim === null) {
      yazi = /^\s*!hayvan\s*$/iu.test(metin) ? `${TURLER.length} hayvan var, liste: ${HAYVAN_LISTESI}` : `Öyle bir hayvan yok 🙈 Liste: ${HAYVAN_LISTESI}`;
    } else if (h.tur === secim) {
      yazi = `${turAdi(secim)} oldum! ✨`;
      if (this.serbest(h)) this.zipla(h, 4);
      this.efekt({ tip: "parilti", x: h.x, y: 1.1 });
    } else yazi = "Lumni'deki hayvanım burada 🙂"; // kişinin kendi Lumni hayvanı iner, seçim ona işlemez
    h.balon = { id, metin: yazi, bitis: this.simdi + (secim === null ? 7 : 4) };
    if (h.durum === "duruyor" || h.durum === "yuruyor") this.durumYap(h, "konusuyor", 2);
  }

  /**
   * «!atkı …» yazanın balonu. Atkıyı kaynak takar (hayvan bilgisi bu sözden önce gelir); balon yalnız gerçekten takılanı
   * söyler. Kaynak atkıyı işlemediyse (ör. atkısız gömme) false: söz sıradan balon olur.
   */
  private atkiSecildi(h: Hayvan, k: AtkiKomutu, id: string): boolean {
    let yazi: string;
    if (k.tip === "liste") yazi = `Atkı renkleri: ${ATKI_RENK_LISTESI}. Örnek: !atkı sarı kırmızı`;
    else if (k.tip === "yok") {
      if (h.atki && h.atki !== "yok") return false;
      yazi = "Atkımı çıkardım.";
    } else {
      if (h.atki !== k.atki) return false;
      yazi = `${atkiAdi(k.atki)} atkımı taktım! 🧣`;
      if (this.serbest(h)) this.zipla(h, 4);
      this.efekt({ tip: "parilti", x: h.x, y: 0.7 });
    }
    h.balon = { id, metin: yazi, bitis: this.simdi + (k.tip === "liste" ? 8 : 4) };
    if (h.durum === "duruyor" || h.durum === "yuruyor") this.durumYap(h, "konusuyor", 2);
    return true;
  }

  // ------------------------------------------------------------------------------------------------ tepkiler

  /** Hayvan tepki verebilecek kadar boşta mı (koşu, kapışma, iniş, kutlama sürüyorsa beden değişmez). */
  private rahat(h: Hayvan): boolean {
    return !this.rovansta(h.kisi) && (h.durum === "duruyor" || h.durum === "konusuyor" || h.durum === "yuruyor" || TEPKI_DURUMLARI.has(h.durum)) && h.y <= 0.01;
  }

  private tepkiVer(h: Hayvan, t: Tepki, metin: string): void {
    this.coskuKaydet(h, t);
    if (this.simdi - h.sonTepki < TEPKI_ARASI_SN) return;
    h.sonTepki = this.simdi;
    const rahat = this.rahat(h);
    switch (t) {
      case "gul":
        if (rahat) this.durumYap(h, "guluyor", 1.8);
        this.efekt({ tip: "ha", x: h.x });
        return;
      case "kalp":
        if (rahat) this.durumYap(h, "mutlu", 1.8);
        this.efekt({ tip: "kalp", x: h.x, y: 1.3 });
        return;
      case "uzgun":
        if (rahat) this.durumYap(h, "uzgun", 2.6);
        this.efekt({ tip: "damla", x: h.x });
        return;
      case "vay":
        if (rahat) this.zipla(h, 4.6);
        this.efekt({ tip: "yildiz", x: h.x, y: 1.3 });
        return;
      case "ates":
        if (rahat) this.zipla(h, 3);
        this.efekt({ tip: "alev", x: h.x });
        return;
      case "alkis":
        if (rahat) this.durumYap(h, "alkis", 1.8);
        this.efekt(ggMi(metin) ? { tip: "pat", x: h.x, metin: "GG!" } : { tip: "parilti", x: h.x, y: 1.2 });
        return;
      case "muzik":
        if (rahat) this.durumYap(h, "dans", 2.6);
        this.efekt({ tip: "nota", x: h.x, y: 1.4 });
        return;
      case "selam":
        if (rahat) this.durumYap(h, "el", 1.8);
        return;
      case "uyku":
        if (rahat) this.durumYap(h, "esniyor", 1.8);
        this.efekt({ tip: "zzz", x: h.x, y: 0.9 });
        return;
      case "kizgin":
        if (rahat) this.durumYap(h, "kizgin", 1.6);
        this.efekt({ tip: "buhar", x: h.x });
        return;
    }
  }

  /**
   * Coşku: birkaç saniye içinde birçok kişi aynı şeyi hissetti (hep birlikte gülmek, «GG» yağmuru). Yalnız yazanların
   * hayvanları birlikte zıplar; sahnenin ortasında o anın büyük yazısı çıkar.
   */
  private coskuKaydet(h: Hayvan, t: Tepki): void {
    let m = this.coskular.get(t);
    if (!m) this.coskular.set(t, (m = new Map()));
    m.set(h.kisi, this.simdi);
    for (const [k, z] of m) if (this.simdi - z > COSKU_SN) m.delete(k);
    if (m.size < COSKU_KISI || this.simdi - (this.sonCosku.get(t) ?? -Infinity) < COSKU_ARASI_SN) return;
    this.sonCosku.set(t, this.simdi);
    const katilan = [...m.keys()]
      .map((k) => this.hayvanlar.get(k))
      .filter((x): x is Hayvan => !!x && x.durum !== "gidiyor" && x.durum !== "kapisma");
    m.clear();
    katilan.forEach((x) => this.planla(x.kisi, this.simdi + aralik(this.rnd, 0, 0.25), 4.8));
    this.efekt({ tip: "cosku", tepki: t, xler: katilan.map((x) => x.x) });
  }

  private planla(kisi: string, zaman: number, hiz: number): void {
    if (this.planli.length < 64) this.planli.push({ kisi, zaman, hiz });
  }

  /** A, B'ye cevap verdi/andı. B de az önce A'ya yönelmişse karşılıklı: hayvanlar buluşur. */
  private yoneldi(h: Hayvan, hedef: string): void {
    this.yonelme.set(h.kisi, { kime: hedef, zaman: this.simdi });
    const o = this.hayvanlar.get(hedef);
    if (!o || o.durum === "gidiyor") return;
    h.yon = o.x >= h.x ? 1 : -1;
    const karsi = this.yonelme.get(hedef);
    if (karsi && karsi.kime === h.kisi && this.simdi - karsi.zaman <= KARSILIKLI_SN && this.serbest(h) && this.serbest(o)) {
      this.yonelme.delete(hedef);
      this.kos(h, o, "selam");
    }
  }

  // ------------------------------------------------------------------------------------------------ komutlar

  private komut(h: Hayvan, k: Komut, id: string): void {
    const digerleri = [...this.hayvanlar.values()].filter((x) => x.kisi !== h.kisi && x.durum !== "gidiyor");
    const hedef = k.hedefAd ? adEsle(k.hedefAd, digerleri) : null;
    switch (k.ad) {
      case "zipla":
        if (this.serbest(h)) this.zipla(h, 5.2);
        return;
      case "dans":
      case "parti": // izleyicinin «!parti»si kendi hayvanını dans ettirir; herkesi yalnız yayıncınınki
        if (this.serbest(h)) {
          this.durumYap(h, "dans", 4);
          this.efekt({ tip: "nota", x: h.x, y: 1.4 });
          this.partiBak();
        }
        return;
      case "takla":
        if (this.serbest(h) && h.y <= 0.01) {
          this.zipla(h, 6.4);
          this.durumYap(h, "takla", 1.2);
        }
        return;
      case "beslik":
        if (hedef && this.serbest(h) && this.serbest(hedef)) this.kos(h, hedef, "beslik");
        else if (this.serbest(h)) {
          this.zipla(h, 3.5);
          this.efekt({ tip: "parilti", x: h.x, y: 1.2 });
        }
        return;
      case "kalp":
        if (hedef) {
          // Kalpler ona uçar; o da kalplerin geldiği yöne bakar (gerçek bir kişinin ona yönelmesi).
          if (this.rahat(h)) h.yon = hedef.x >= h.x ? 1 : -1;
          if (this.rahat(hedef)) hedef.yon = h.x >= hedef.x ? 1 : -1;
          this.efekt({ tip: "kalpOk", x1: h.x, x2: hedef.x });
        } else this.efekt({ tip: "kalp", x: h.x, y: 1.3 });
        if (this.rahat(h)) this.zipla(h, 2.6);
        return;
      case "top":
        return this.topOyna(h);
      case "dalga":
        return this.dalgayaKatil(h, id);
      case "uyu":
        if (this.serbest(h)) this.durumYap(h, "uyuyor", 1e9);
        return;
      case "selam":
      case "saril":
        if (hedef && this.serbest(h) && this.serbest(hedef)) this.kos(h, hedef, "selam");
        else if (this.serbest(h)) {
          this.zipla(h, 3.5);
          this.efekt({ tip: "parilti", x: h.x, y: 1.2 });
        }
        return;
      case "kapis":
        return this.davetEt(h, hedef, id);
      case "kabul":
        return this.kabulEt(h, id);
      case "pas": {
        const d = this.davetler.find((x) => x.kime === h.kisi && x.bitis > this.simdi);
        if (!d) return;
        this.davetler = this.davetler.filter((x) => x !== d);
        h.balon = { id, metin: "Bu sefer pas 🙂", bitis: this.simdi + 3 };
        return;
      }
    }
  }

  private davetEt(h: Hayvan, hedef: Hayvan | null, id: string): void {
    const son = this.sonDavet.get(h.kisi);
    if (son !== undefined && this.simdi - son < DAVET_ARASI_SN) return;
    if (!this.serbest(h)) return;
    this.sonDavet.set(h.kisi, this.simdi);
    this.davetler = this.davetler.filter((d) => d.kimden !== h.kisi);
    this.davetler.push({ kimden: h.kisi, kime: hedef?.kisi ?? null, bitis: this.simdi + DAVET_SN });
    const metin = hedef ? `⚔️ ${hedef.ad}, kapışır mısın? (!kabul)` : "⚔️ Kim kapışır? (!kabul)";
    h.balon = { id, metin, bitis: this.simdi + 6 };
    if (hedef) h.yon = hedef.x >= h.x ? 1 : -1;
    this.zipla(h, 3.8);
  }

  private kabulEt(h: Hayvan, id: string): void {
    const d =
      this.davetler.find((x) => x.kime === h.kisi && x.bitis > this.simdi) ??
      this.davetler.find((x) => x.kime === null && x.kimden !== h.kisi && x.bitis > this.simdi);
    if (!d) return;
    const a = this.hayvanlar.get(d.kimden);
    if (!a) {
      this.davetler = this.davetler.filter((x) => x !== d);
      return;
    }
    if (h.durum === "iniyor") {
      // Henüz iniyor: kabul yere değince geçerli olur, davet o ana dek durur.
      this.bekleyenKabul.set(h.kisi, id);
      return;
    }
    if (!this.serbest(a) || !this.serbest(h)) return; // davet yerinde kalır, birazdan yeniden denenebilir
    this.davetler = this.davetler.filter((x) => x !== d);
    h.balon = { id, metin: "Varım! 💪", bitis: this.simdi + 3 };
    const orta = this.sinirla((a.x + h.x) / 2, 1);
    this.kapismalar.push({ a: a.kisi, b: h.kisi, x: orta, basi: this.simdi, bitis: Infinity, basladi: false });
    for (const [x, y] of [[a, h], [h, a]] as const) {
      x.esKisi = y.kisi;
      x.hedefX = orta + (x.x < orta ? -0.35 : 0.35);
      x.varinca = "kapisma";
      this.durumYap(x, "kosuyor", 12);
    }
  }

  /** Aynı anda üç ve daha çok hayvan dans ediyorsa parti: ortada konfeti ve «PARTİ!». */
  private partiBak(): void {
    if (this.simdi - this.sonParti < PARTI_ARASI_SN) return;
    const dansedenler = [...this.hayvanlar.values()].filter((x) => x.durum === "dans");
    if (dansedenler.length < 3) return;
    this.sonParti = this.simdi;
    const orta = dansedenler.reduce((t, x) => t + x.x, 0) / dansedenler.length;
    this.efekt({ tip: "konfeti", x: orta });
    this.efekt({ tip: "pat", x: orta, metin: "PARTİ!" });
    for (const x of dansedenler) this.efekt({ tip: "nota", x: x.x, y: 1.4 });
  }

  /**
   * Yayıncının partisi: sahnedeki herkes zıplayıp dans eder, ortada «PARTİ!», konfeti yağar; parti boyunca havai fişekler
   * (adim'da, birer birer: parçacık havuzu sınırlı). Kapışan, inen, koşan, giden bölünmez; kimsenin son eylemi değişmez.
   */
  private partiBaslat(): void {
    if (this.simdi - this.sonBuyukParti < BUYUK_PARTI_ARASI_SN) return;
    this.sonBuyukParti = this.simdi;
    this.sonParti = this.simdi + BUYUK_PARTI_SN; // üç kişilik küçük parti bunun üstüne binmesin
    let toplam = 0;
    let sayi = 0;
    for (const h of this.hayvanlar.values()) {
      if (!this.serbest(h)) continue;
      this.durumYap(h, "dans", BUYUK_PARTI_SN - aralik(this.rnd, 0, 1));
      this.zipla(h, aralik(this.rnd, 3, 4.6));
      if (sayi < 8) this.efekt({ tip: "nota", x: h.x, y: 1.4 });
      toplam += h.x;
      sayi++;
    }
    const en = this.ayar.genislik;
    this.efekt({ tip: "parti", x: sayi ? this.sinirla(toplam / sayi, 2) : en / 2, en });
    this.buyukParti = { bitis: this.simdi + BUYUK_PARTI_SN, sonraki: this.simdi + 0.35 };
  }

  private partiAdimi(t: number): void {
    const p = this.buyukParti!;
    if (t >= p.bitis) {
      this.buyukParti = null;
      return;
    }
    if (t < p.sonraki) return;
    const en = this.ayar.genislik;
    this.efekt({ tip: "fisek", x: aralik(this.rnd, 1.2, en - 1.2), y: aralik(this.rnd, 2.4, 3.6), en });
    p.sonraki = t + aralik(this.rnd, 0.7, 1.1);
  }

  /** İlk «!top» topu yazanın önüne düşürür; sonrakiler yazanın hayvanını topa koşturup vurdurur. */
  private topOyna(h: Hayvan): void {
    if (!this.serbest(h)) return;
    if (!this.top) {
      this.top = topKur(this.sinirla(h.x + h.yon * 0.8, 0.5), this.simdi);
      this.efekt({ tip: "parilti", x: this.top.x, y: 2.2 });
      return;
    }
    h.esKisi = null;
    h.hedefX = this.topYani(h);
    this.durumYap(h, "kosuyor", 6);
    h.varinca = "top";
  }

  /** Topa vurmak için durulacak yer: topun hayvan tarafındaki yanı. */
  private topYani(h: Hayvan): number {
    const t = this.top!;
    return this.sinirla(t.x + (h.x <= t.x ? -0.42 : 0.42), 0.4);
  }

  /** «!dalga»: ilk yazan dalgayı başlatır, birkaç saniye içinde yazan herkes katılır; sonra soldan sağa sırayla zıplarlar. */
  private dalgayaKatil(h: Hayvan, id: string): void {
    if (this.dalga) {
      if (!this.dalga.katilan.has(h.kisi)) {
        this.dalga.katilan.add(h.kisi);
        if (this.rahat(h)) this.zipla(h, 2.4);
      }
      return;
    }
    if (this.simdi - this.sonDalga < DALGA_ARASI_SN) return;
    this.dalga = { katilan: new Set([h.kisi]), bitis: this.simdi + DALGA_TOPLAMA_SN };
    h.balon = { id, metin: "🌊 Dalga! Katılmak için: !dalga", bitis: this.simdi + DALGA_TOPLAMA_SN };
    if (this.rahat(h)) this.zipla(h, 3);
  }

  private dalgaBaslat(): void {
    const d = this.dalga!;
    this.dalga = null;
    this.sonDalga = this.simdi;
    const katilan = [...d.katilan]
      .map((k) => this.hayvanlar.get(k))
      .filter((x): x is Hayvan => !!x && x.durum !== "gidiyor" && x.durum !== "kapisma")
      .sort((a, b) => a.x - b.x);
    katilan.forEach((x, i) => this.planla(x.kisi, this.simdi + i * 0.18, 5.2));
    if (katilan.length >= 3) {
      const orta = (katilan[0].x + katilan[katilan.length - 1].x) / 2;
      this.efekt({ tip: "pat", x: orta, metin: "DALGA!" });
    }
  }

  // ------------------------------------------------------------------------------------------------ sahne

  private sahneyeAl(b: HayvanBilgisi, ad: string, inerek: boolean): Hayvan | null {
    if (this.hayvanlar.size >= this.ayar.enCokHayvan) {
      // Yer yok: en uzun süredir sessiz olan (kavgada olmayan) yer açar.
      let en: Hayvan | null = null;
      for (const h of this.hayvanlar.values()) {
        if (h.durum === "kapisma" || h.durum === "kosuyor" || this.rovansta(h.kisi)) continue;
        if (!en || h.sonEylem < en.sonEylem) en = h;
      }
      if (!en) return null;
      this.hayvanlar.delete(en.kisi);
    }
    const x = this.bosYer();
    const h: Hayvan = {
      kisi: b.kisi,
      ad,
      tur: b.tur,
      evre: b.evre,
      solgun: b.solgun,
      atki: b.atki,
      x,
      y: inerek ? YER_UST : 0,
      vy: 0,
      yon: this.rnd() < 0.5 ? 1 : -1,
      durum: inerek ? "iniyor" : "duruyor",
      durumBasi: this.simdi,
      durumSonu: inerek ? Infinity : this.simdi + aralik(this.rnd, 1, 4),
      hedefX: null,
      varinca: null,
      esKisi: null,
      sonEylem: this.simdi,
      balon: null,
      ifade: "acik",
      tacSonu: 0,
      adim: this.rnd() * 10,
      gorunur: 1,
      ezilme: 1,
      inisteKutla: false,
      sonTepki: -Infinity,
      beden: null,
    };
    this.hayvanlar.set(b.kisi, h);
    if (inerek) this.efekt({ tip: "inis", x });
    return h;
  }

  /** Şeritte en kalabalıktan uzak nokta (8 aday). */
  private bosYer(): number {
    const kenar = 1.2;
    let enIyi = this.ayar.genislik / 2;
    let enUzak = -1;
    for (let i = 0; i < 8; i++) {
      const x = aralik(this.rnd, kenar, Math.max(kenar, this.ayar.genislik - kenar));
      let yakin = Infinity;
      for (const h of this.hayvanlar.values()) yakin = Math.min(yakin, Math.abs(h.x - x));
      if (yakin > enUzak) {
        enUzak = yakin;
        enIyi = x;
      }
    }
    return enIyi;
  }

  private sinirla(x: number, kenar = 0.8): number {
    return Math.min(this.ayar.genislik - kenar, Math.max(kenar, x));
  }

  private serbest(h: Hayvan): boolean {
    return (
      h.durum !== "kapisma" && h.durum !== "kosuyor" && h.durum !== "iniyor" && h.durum !== "gidiyor" && h.durum !== "selam" &&
      h.durum !== "beslik" && h.durum !== "takla" && !this.rovansta(h.kisi)
    );
  }

  private durumYap(h: Hayvan, d: Durum, sure: number): void {
    h.durum = d;
    h.durumBasi = this.simdi;
    h.durumSonu = this.simdi + sure;
    h.ifade =
      d === "uyuyor" || d === "esniyor" ? "kapali"
      : d === "sersem" || d === "savruluyor" ? "sersem"
      : d === "kazandi" || d === "kutluyor" || d === "dans" || d === "selam" || d === "guluyor" || d === "mutlu" || d === "alkis" || d === "el" || d === "beslik" ? "mutlu"
      : "acik";
    if (d !== "kosuyor") h.varinca = null;
  }

  private kos(h: Hayvan, o: Hayvan, varinca: "selam" | "kapisma" | "beslik"): void {
    const yan = h.x <= o.x ? -1 : 1;
    h.hedefX = this.sinirla(o.x + yan * 0.75);
    h.varinca = varinca;
    h.esKisi = o.kisi;
    this.durumYap(h, "kosuyor", 10);
  }

  private zipla(h: Hayvan, hiz: number): void {
    if (h.y > 0.01) return;
    h.vy = hiz;
    h.ezilme = 0.75;
  }

  private kutla(h: Hayvan, sure: number): void {
    if (!this.serbest(h) && h.durum !== "iniyor") return;
    if (h.durum === "iniyor") return; // inişin sonunda zaten toz + parıltı var
    this.durumYap(h, "kutluyor", sure);
    this.efekt({ tip: "konfeti", x: h.x });
    this.efekt({ tip: "parilti", x: h.x, y: 1.3 });
  }

  private efekt(e: Efekt): void {
    if (this.efektler.length < 64) this.efektler.push(e);
  }

  efektleriAl(): Efekt[] {
    const e = this.efektler;
    this.efektler = [];
    return e;
  }

  /** Kare hızı seçimi için sahnenin ne kadar hareketli olduğu. */
  etkinlik(): Etkinlik {
    if (this.buyukParti || this.rovanslar.length) return "aktif"; // sahne boş olsa da fişekler oynasın
    if (this.hayvanlar.size === 0) {
      if (this.kapismalar.length || (this.top && topHareketli(this.top))) return "aktif";
      return this.top ? "bosta" : "bos"; // duran top solarken tam hızda çizmeye gerek yok
    }
    let uyuyan = 0;
    for (const h of this.hayvanlar.values()) {
      if (h.durum === "uyuyor") {
        uyuyan++;
        continue;
      }
      if (h.durum !== "duruyor" || h.y > 0 || Math.abs(h.ezilme - 1) > 0.01) return "aktif";
      if (h.balon && this.simdi - (h.balon.bitis - balonSuresi(h.balon.metin)) < konusmaSuresi(h.balon.metin)) return "aktif";
    }
    if (this.kapismalar.length || (this.top && topHareketli(this.top))) return "aktif";
    return uyuyan === this.hayvanlar.size ? "uyku" : "bosta";
  }

  // ------------------------------------------------------------------------------------------------ adım

  adim(dt: number): void {
    dt = Math.min(dt, 0.25); // sekme uykusundan dönüşte ışınlanma yok
    this.simdi += dt;
    const t = this.simdi;

    for (const [k, b] of this.bekleyen) if (this.bayat(b)) this.bekleyen.delete(k);
    this.davetler = this.davetler.filter((d) => d.bitis > t);
    if (this.dalga && t >= this.dalga.bitis) this.dalgaBaslat();
    if (this.buyukParti) this.partiAdimi(t);
    if (this.planli.length) {
      this.planli = this.planli.filter((p) => {
        if (p.zaman > t) return true;
        const h = this.hayvanlar.get(p.kisi);
        if (h && this.serbest(h)) this.zipla(h, p.hiz);
        return false;
      });
    }

    for (const h of [...this.hayvanlar.values()]) this.hayvanAdimi(h, dt, t);
    this.aral(dt);
    this.kapismaAdimi(t, dt);
    if (this.rovanslar.length) this.rovanslar = this.rovanslar.filter((r) => r.adim(dt));
    if (this.top) {
      const engeller = this.engeller;
      engeller.length = 0;
      for (const h of this.hayvanlar.values()) if (h.y < 0.5 && h.durum !== "gidiyor" && h.durum !== "kapisma") engeller.push(h.x);
      if (!topAdimi(this.top, dt, this.ayar.genislik, engeller, t)) this.top = null;
    }
  }

  private hayvanAdimi(h: Hayvan, dt: number, t: number): void {
    if (h.balon && h.balon.bitis <= t) h.balon = null;

    // Zıplama ve yerçekimi (iniş hariç: o süzülür; rövanşta yüksekliği koreografi yazar).
    if (h.durum !== "iniyor" && h.durum !== "dovuyor" && h.durum !== "savruluyor" && (h.y > 0 || h.vy > 0)) {
      h.vy -= YERCEKIMI * dt;
      h.y += h.vy * dt;
      if (h.y <= 0) {
        h.y = 0;
        h.vy = 0;
        h.ezilme = 0.8;
      }
    }
    h.ezilme += (1 - h.ezilme) * Math.min(1, dt * 9);
    if (Math.abs(1 - h.ezilme) < 0.003) h.ezilme = 1;
    if (this.rovansta(h.kisi)) return; // durumları koreografi yönetir

    const sessiz = t - h.sonEylem;
    switch (h.durum) {
      case "iniyor":
        h.y -= INIS_HIZI * dt;
        if (h.y <= 0) {
          h.y = 0;
          h.ezilme = 0.6;
          this.efekt({ tip: "toz", x: h.x });
          this.durumYap(h, "duruyor", aralik(this.rnd, 1.5, 3));
          if (h.balon) this.durumYap(h, "konusuyor", 2.5);
          if (h.inisteKutla) {
            h.inisteKutla = false;
            this.kutla(h, 3);
          }
          const kabul = this.bekleyenKabul.get(h.kisi);
          if (kabul !== undefined) {
            this.bekleyenKabul.delete(h.kisi);
            this.kabulEt(h, kabul);
          }
        }
        return;
      case "duruyor":
      case "konusuyor":
        if (sessiz > this.ayar.gidisSn || (h.ayrildi && !this.kapismada(h.kisi))) return this.git(h);
        if (sessiz > this.ayar.uykuSn && !h.balon) {
          this.durumYap(h, "uyuyor", 1e9);
          return;
        }
        if (t >= h.durumSonu) this.sonrakiIs(h);
        return;
      case "yuruyor":
      case "kosuyor":
      case "gidiyor":
        return this.yuru(h, dt, t);
      case "uyuyor":
        if (sessiz > this.ayar.gidisSn || h.ayrildi) return this.git(h);
        if (Math.floor((t - h.durumBasi) / 3) !== Math.floor((t - dt - h.durumBasi) / 3)) this.efekt({ tip: "zzz", x: h.x, y: 0.9 });
        if (t >= h.durumSonu) this.durumYap(h, "duruyor", 2);
        return;
      case "dans": {
        // Büyük partide notalar seyrek: herkes dans ederken parçacık havuzu fişeklere ve konfetiye kalsın.
        const ara = this.buyukParti ? 2.6 : 1.1;
        if (Math.floor((t - h.durumBasi) / ara) !== Math.floor((t - dt - h.durumBasi) / ara)) this.efekt({ tip: "nota", x: h.x, y: 1.4 });
        if (t >= h.durumSonu) this.durumYap(h, "duruyor", 2);
        return;
      }
      case "kutluyor":
      case "kazandi":
        if (h.y <= 0 && h.vy <= 0 && t < h.durumSonu - 0.4) this.zipla(h, 4.4);
        if (t >= h.durumSonu) this.durumYap(h, "duruyor", 2);
        return;
      case "selam":
        if (t >= h.durumSonu) this.durumYap(h, "duruyor", aralik(this.rnd, 1, 3));
        return;
      case "sersem":
        if (Math.floor((t - h.durumBasi) / 0.9) !== Math.floor((t - dt - h.durumBasi) / 0.9)) this.efekt({ tip: "yildiz", x: h.x, y: 1.3 });
        if (t >= h.durumSonu) this.durumYap(h, "duruyor", 2);
        return;
      case "kapisma":
        return; // bulut yönetir
      case "takla":
        // Havada bir tur; yere değince biter.
        if ((h.y <= 0 && h.vy <= 0 && t - h.durumBasi > 0.2) || t >= h.durumSonu) this.durumYap(h, "duruyor", aralik(this.rnd, 1, 2.5));
        return;
      default:
        // Kısa tepkiler ve çak: süre dolunca durur.
        if (t >= h.durumSonu) this.durumYap(h, "duruyor", aralik(this.rnd, 1, 3));
        return;
    }
  }

  /** Duran hayvanlar iç içe girmesin: yakın komşudan yavaşça uzaklaşır (yürüyen, koşan, kapışan hariç). */
  private aral(dt: number): void {
    const duran = [...this.hayvanlar.values()].filter(
      (h) => (h.durum === "duruyor" || h.durum === "konusuyor" || h.durum === "uyuyor") && h.y === 0 && !this.rovansta(h.kisi),
    );
    for (let i = 0; i < duran.length; i++) {
      for (let j = i + 1; j < duran.length; j++) {
        const a = duran[i], b = duran[j];
        const fark = b.x - a.x;
        const yakin = 0.62 - Math.abs(fark);
        if (yakin <= 0) continue;
        const it = Math.min(yakin, 0.5 * dt) * (fark >= 0 ? 1 : -1);
        a.x = this.sinirla(a.x - it, 0.5);
        b.x = this.sinirla(b.x + it, 0.5);
      }
    }
  }

  private sonrakiIs(h: Hayvan): void {
    if (this.rnd() < 0.55) {
      const d = aralik(this.rnd, 0.6, 4) * (this.rnd() < 0.5 ? -1 : 1);
      h.hedefX = this.sinirla(h.x + d);
      this.durumYap(h, "yuruyor", 20);
    } else {
      this.durumYap(h, "duruyor", aralik(this.rnd, 2, 6));
    }
  }

  private yuru(h: Hayvan, dt: number, t: number): void {
    if (h.varinca === "top") {
      if (!this.top) return this.durumYap(h, "duruyor", 2);
      h.hedefX = this.topYani(h); // top kaçarsa peşinden
    }
    if (h.hedefX === null) return this.durumYap(h, "duruyor", 2);
    const hiz = (h.durum === "kosuyor" ? KOSU : h.durum === "gidiyor" ? YURUME * 1.3 : YURUME) * (h.solgun ? 0.7 : 1);
    const fark = h.hedefX - h.x;
    h.yon = fark >= 0 ? 1 : -1;
    const adim = Math.min(Math.abs(fark), hiz * dt);
    h.x += Math.sign(fark) * adim;
    h.adim += adim * 2.4;
    if (h.durum === "gidiyor") {
      const disari = Math.min(h.x, this.ayar.genislik - h.x);
      h.gorunur = Math.max(0, Math.min(1, (disari + 0.5) / 1.5));
      if (Math.abs(fark) < 0.01 || h.gorunur <= 0) this.hayvanlar.delete(h.kisi);
      return;
    }
    if (Math.abs(fark) > 0.01 && t < h.durumSonu) return;
    // Vardı.
    const varinca = h.varinca;
    const es = h.esKisi ? this.hayvanlar.get(h.esKisi) : undefined;
    if (varinca === "top") {
      const top = this.top;
      if (top && Math.abs(top.x - h.x) < 0.9 && top.y < 1.3) {
        const yon: 1 | -1 = top.x >= h.x ? 1 : -1;
        h.yon = yon;
        topaVur(top, yon, aralik(this.rnd, 4.5, 7.5), aralik(this.rnd, 3.5, 6.5), t);
        this.efekt({ tip: "toz", x: top.x });
        this.zipla(h, 2.4);
      }
      this.durumYap(h, "duruyor", aralik(this.rnd, 1.5, 3));
      return;
    }
    if (varinca === "beslik" && es) {
      h.yon = es.x >= h.x ? 1 : -1;
      es.yon = h.x >= es.x ? 1 : -1;
      this.durumYap(h, "beslik", 1.1);
      this.zipla(h, 3.4);
      if (this.serbest(es)) {
        this.durumYap(es, "beslik", 1.1);
        this.zipla(es, 3.4);
      }
      this.efekt({ tip: "pat", x: (h.x + es.x) / 2, metin: "ŞAP!" });
      this.efekt({ tip: "parilti", x: (h.x + es.x) / 2, y: 1.3 });
      return;
    }
    if (varinca === "selam" && es) {
      h.yon = es.x >= h.x ? 1 : -1;
      es.yon = h.x >= es.x ? 1 : -1;
      this.durumYap(h, "selam", 2.4);
      if (this.serbest(es)) this.durumYap(es, "selam", 2.4);
      this.efekt({ tip: "kalp", x: (h.x + es.x) / 2, y: 1.3 });
      return;
    }
    if (varinca === "kapisma") {
      h.durum = "kapisma"; // bulut kurulana dek bekler
      h.varinca = null;
      return;
    }
    this.durumYap(h, "duruyor", aralik(this.rnd, 2, 6));
  }

  private kapismada(kisi: string): boolean {
    return this.kapismalar.some((k) => k.a === kisi || k.b === kisi);
  }

  private git(h: Hayvan): void {
    h.ayrildi = false;
    h.balon = null;
    h.hedefX = h.x < this.ayar.genislik / 2 ? -1.5 : this.ayar.genislik + 1.5;
    this.durumYap(h, "gidiyor", 60);
  }

  private kapismaAdimi(t: number, dt: number): void {
    for (const k of [...this.kapismalar]) {
      const a = this.hayvanlar.get(k.a);
      const b = this.hayvanlar.get(k.b);
      if (!a || !b) {
        this.kapismalar.splice(this.kapismalar.indexOf(k), 1);
        for (const h of [a, b]) if (h) this.durumYap(h, "duruyor", 2);
        continue;
      }
      if (!k.basladi) {
        if (a.durum === "kapisma" && b.durum === "kapisma") {
          k.basladi = true;
          k.basi = t;
          k.bitis = t + KAPISMA_SN;
          this.efekt({ tip: "toz", x: k.x });
        } else if (t - k.basi > 12) {
          this.kapismalar.splice(this.kapismalar.indexOf(k), 1);
          for (const h of [a, b]) this.durumYap(h, "duruyor", 2);
        }
        continue;
      }
      if (Math.floor((t - k.basi) / 0.55) !== Math.floor((t - dt - k.basi) / 0.55) && t < k.bitis) {
        this.efekt({ tip: "pat", x: k.x + aralik(this.rnd, -0.6, 0.6), metin: PAT_SOZLERI[this.patSirasi++ % PAT_SOZLERI.length] });
      }
      if (t < k.bitis) continue;
      this.kapismalar.splice(this.kapismalar.indexOf(k), 1);
      // Yazı-tura: evre, ikram, sıra hiçbir şey kazandırmaz.
      const [kazanan, kaybeden] = this.rnd() < 0.5 ? [a, b] : [b, a];
      kazanan.x = k.x + (kazanan.x <= k.x ? -0.5 : 0.5);
      kaybeden.x = k.x + (kazanan.x <= k.x ? 0.5 : -0.5);
      kazanan.esKisi = kaybeden.esKisi = null;
      this.durumYap(kazanan, "kazandi", 3);
      kazanan.tacSonu = t + TAC_SN;
      this.durumYap(kaybeden, "sersem", 3);
      this.efekt({ tip: "konfeti", x: kazanan.x });
      this.efekt({ tip: "yildiz", x: kaybeden.x, y: 1.3 });
      this.zipla(kazanan, 5);
      if (rovansciMi(kaybeden.ad) && !rovansciMi(kazanan.ad)) this.rovansBaslat(kaybeden, kazanan);
    }
  }

  private rovansta(kisi: string): boolean {
    return this.rovanslar.some((r) => r.icinde(kisi));
  }

  private rovansBaslat(panda: Hayvan, rakip: Hayvan): void {
    const sahne = {
      efekt: (e: Efekt) => this.efekt(e),
      durum: (h: Hayvan, d: Durum, sure: number) => this.durumYap(h, d, sure),
      sinirla: (x: number, kenar: number) => this.sinirla(x, kenar),
      tacTak: (h: Hayvan) => void (h.tacSonu = this.simdi + TAC_SN),
      soyle: (h: Hayvan, metin: string) => void (h.balon = { id: `rovans-${++this.lafSayisi}`, metin: balonMetni(metin), bitis: this.simdi + balonSuresi(metin) }),
    };
    this.rovanslar.push(new Rovans(panda, rakip, sahne, this.lafSec()?.replaceAll("{ad}", () => rakip.ad) ?? null));
  }

  /** Sıradaki laf: art arda aynısı gelmez. */
  private lafSec(): string | null {
    const n = this.rovansSozleri.length;
    if (!n) return null;
    let i = Math.min(n - 1, Math.floor(this.rnd() * n));
    if (i === this.sonLaf) i = (i + 1) % n;
    this.sonLaf = i;
    return this.rovansSozleri[i];
  }

  private bayat(b: { zaman: number; duvar: number }): boolean {
    return this.simdi - b.zaman > BEKLEYEN_SN || this.duvar() - b.duvar > BEKLEYEN_SN;
  }

  /** Hayvan artık gösterilmiyor: bilgisi, bekleyen sözü, davetleri ve kapışması dahil hemen kalkar (gizlilik). */
  private hayvaniKaldir(kisi: string): void {
    this.bilgiler.delete(kisi);
    this.bekleyen.delete(kisi);
    this.bekleyenKabul.delete(kisi);
    this.yonelme.delete(kisi);
    this.davetler = this.davetler.filter((d) => d.kimden !== kisi && d.kime !== kisi);
    this.dalga?.katilan.delete(kisi);
    for (const m of this.coskular.values()) m.delete(kisi);
    this.planli = this.planli.filter((p) => p.kisi !== kisi);
    for (const k of [...this.kapismalar]) {
      if (k.a !== kisi && k.b !== kisi) continue;
      this.kapismalar.splice(this.kapismalar.indexOf(k), 1);
      const es = this.hayvanlar.get(k.a === kisi ? k.b : k.a);
      if (es) {
        es.esKisi = null;
        this.durumYap(es, "duruyor", 2);
      }
    }
    this.rovanslar = this.rovanslar.filter((r) => {
      if (!r.icinde(kisi)) return true;
      r.birak();
      this.durumYap(r.panda.kisi === kisi ? r.rakip : r.panda, "duruyor", 2);
      return false;
    });
    for (const h of this.hayvanlar.values()) {
      if (h.esKisi === kisi) {
        h.esKisi = null;
        if (h.durum === "kosuyor") this.durumYap(h, "duruyor", 2);
      }
    }
    this.hayvanlar.delete(kisi);
  }
}

/** Balonun ilk kaç saniyesinde ağız oynar (konuşuyor gibi). */
export function konusmaSuresi(metin: string): number {
  return Math.min(2.6, 0.5 + Array.from(metin).length * 0.045);
}

