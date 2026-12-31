// Tıpış — kaynaktan (Lumni, demo, gömülü köprü) bağımsız ortak tipler.
// Çekirdek three.js'e ve DOM'a dokunmaz: saf veri + saf simülasyon, test edilebilir.

import type { AtkiSecimi } from "./atki";
import type { Simge } from "./simge";
import type { Tepki } from "./tepki";

/**
 * Lumni'nin 28 hayvan türü (Lumni'nin kullandığı tür anahtarlarıyla aynı). Kimlikten tür atama bunlarla yapılır: yeni
 * tür eklenince kimsenin hayvanı değişmesin.
 */
export const LUMNI_TURLERI = [
  "ayi", "kedi", "domuz", "tavsan", "sincap", "kopek", "kaplan", "panda", "aslan", "tilki",
  "inek", "rakun", "maymun", "geyik", "fil", "suaygiri", "boga", "koala", "at", "gergedan",
  "zebra", "tekboynuz", "koyun", "buldok", "ren", "terrier", "esek", "tembel",
] as const;
/**
 * Bütün türler: Lumni'ninkiler + yalnız Tıpış'ta olanlar («!hayvan fok», «!hayvan kartal» ile seçilir; Lumni'de yok).
 * Yeni tür hep SONA eklenir; kimlikten atamaya girmez.
 */
export const TURLER = [...LUMNI_TURLERI, "fok", "kartal", "serce", "kanarya", "baykus", "penguen", "papagan", "kurt"] as const;
export type Tur = (typeof TURLER)[number];

export type Evre = 1 | 2 | 3 | 4;

export const turMu = (v: unknown): v is Tur => typeof v === "string" && (TURLER as readonly string[]).includes(v);
export const evreMi = (v: unknown): v is Evre => v === 1 || v === 2 || v === 3 || v === 4;

/** Bir kişinin bu kanaldaki hayvanı. */
export interface HayvanBilgisi {
  kisi: string;
  tur: Tur;
  evre: Evre;
  /** Bakımı aksamış hayvan: soluk renk, ağır adım. Lumni'deki «solgun» ile aynı. */
  solgun: boolean;
  /**
   * Boynundaki atkı («sari-kirmizi»). Kaynaktan merkeze kişinin seçimi gelir («yok» dahil; yoksa kanalınki takılır),
   * merkezden sahneye takılacak olan. Sahne «yok»u atkısız sayar.
   */
  atki?: AtkiSecimi;
}

/** Kaynakların ürettiği olaylar. Kaynak ne olursa olsun çekirdek yalnız bunları görür. */
export type KaynakOlayi =
  | {
      tip: "mesaj";
      id: string;
      kisi: string;
      ad: string;
      metin: string;
      /** Mesajın yöneldiği kişi (cevap ya da anma). Yoksa null. */
      hedefKisi: string | null;
      /** Geçmişten okunan satır: balon çıkmaz, yalnız hayvan sahneye yerleşir. */
      gecmis?: boolean;
      /** Sözdeki platform ifadeleri (Twitch, YouTube): balonda adlarının yerinde resim. */
      simgeler?: Simge[];
    }
  | { tip: "duzenle"; id: string; metin: string }
  | { tip: "sil"; id: string }
  | { tip: "ikram"; kisi: string; ad: string; adet: number }
  | { tip: "hayvan"; bilgi: HayvanBilgisi }
  /** Kişinin hayvanı artık gösterilmiyor (sohbette gizledi, vedalaştı): hemen sahneden kalkar. */
  | { tip: "hayvansiz"; kisi: string }
  /** Kişi yayından çıktı: hayvanı (kapışmada değilse) yürüyerek sahneden ayrılır. */
  | { tip: "ayrildi"; kisi: string }
  | { tip: "catladi"; kisi: string; ad: string }
  | { tip: "buyudu"; kisi: string; ad: string }
  /**
   * Yayıncının partisi: yayıncı «!parti» yazdı (platform yayıncıyı kendisi işaretler: Twitch, YouTube) ya da tepsideki
   * «Parti başlat»a bastı. Sahnedeki herkes dans eder, konfeti yağar, havai fişek patlar.
   */
  | { tip: "parti" };

/** Sahnede bir şey olduğunda çiziciye giden görsel efekt. */
export type Efekt =
  | { tip: "inis"; x: number }
  | { tip: "kalp"; x: number; y: number }
  | { tip: "yildiz"; x: number; y: number }
  | { tip: "konfeti"; x: number }
  | { tip: "pat"; x: number; metin: string }
  | { tip: "zzz"; x: number; y: number }
  | { tip: "toz"; x: number }
  | { tip: "nota"; x: number; y: number }
  | { tip: "parilti"; x: number; y: number }
  /** Gülme: «ha» yazıları. */
  | { tip: "ha"; x: number }
  /** Üzüntü: gözyaşı damlası. */
  | { tip: "damla"; x: number }
  | { tip: "alev"; x: number }
  /** Kızgınlık: başın üstünde buhar. */
  | { tip: "buhar"; x: number }
  /** «!kalp @ad»: kalpler birinden ötekine uçar. */
  | { tip: "kalpOk"; x1: number; x2: number }
  /** Rövanş: taç yenilenin başından yenenin başına uçar. */
  | { tip: "tac"; x1: number; y1: number; x2: number; y2: number }
  /** Sohbetin çoğu aynı anda aynı şeyi hissetti (coşku): katılanların hepsinde, ortada büyük yazı. */
  | { tip: "cosku"; tepki: Tepki; xler: number[] }
  /** Yayıncının partisi başladı: ortada büyük «PARTİ!», şeridin üstünden konfeti yağar. en: şeridin genişliği. */
  | { tip: "parti"; x: number; en: number }
  /** Partide havai fişek: (x, y)'de patlar, kıvılcımlar saçılır, üstünden biraz konfeti iner. */
  | { tip: "fisek"; x: number; y: number; en: number };

export type Durum =
  | "iniyor"      // gökten süzülüp iniyor (ilk söz)
  | "duruyor"
  | "yuruyor"
  | "kosuyor"     // bir hedefe (selam, kapış) koşuyor
  | "konusuyor"
  | "uyuyor"
  | "selam"       // iki hayvan burun buruna
  | "kapisma"     // toz bulutunun içinde
  | "kazandi"
  | "sersem"      // kapışmayı kaybetti
  | "kutluyor"    // ikram, çatlama, büyüme
  | "dans"
  | "gidiyor"     // sahneden çıkıyor
  // Tepkiler (sahibin sözünün duygusu; kısa sürer)
  | "guluyor"
  | "mutlu"
  | "uzgun"
  | "alkis"
  | "el"          // el sallıyor (selam sözü)
  | "esniyor"
  | "kizgin"
  // Oyunlar
  | "takla"       // havada bir tur döner
  | "beslik"      // iki hayvan çak yapıyor
  // Rövanş (rovans.ts yönetir)
  | "dovuyor"
  | "savruluyor";

export type Ifade = "acik" | "kapali" | "mutlu" | "sersem";

/** Rövanşta bedenin duruşu; yalnız koreografi (rovans.ts) yazar. Açılar radyan. */
export interface Beden {
  /** Ekran düzleminde yatıklık, ayakların çevresinde: 0 ayakta, + sola devrik. */
  egim: number;
  /** Dikey eksende dönüş (pervane); null: her zamanki bakış. */
  donus: number | null;
  /** Kolların uzandığı yön (0 başın üstü, + sağ); null: kollar serbest. */
  tutus: number | null;
  /** Kol ve bacakların savrulması 0..1. */
  savrulma: number;
  /** Rakibinin üstünde oturuyor. */
  otur: boolean;
  /** Ad etiketinin yatay kayması (üst üste gelen iki ad okunsun). */
  adKay: number;
}

export interface Balon {
  id: string;
  metin: string;
  bitis: number;
  simgeler?: Simge[];
}

export interface Hayvan {
  kisi: string;
  ad: string;
  tur: Tur;
  evre: Evre;
  solgun: boolean;
  /** Takılı atkı (yoksa ya da «yok»sa atkısız). */
  atki?: AtkiSecimi;
  /** Şeritteki yatay konum (dünya birimi; 1 birim ≈ olgun hayvanın boyu). */
  x: number;
  /** Yerden yükseklik (iniş, zıplama). */
  y: number;
  vy: number;
  /** 1 sağa, -1 sola bakar. */
  yon: 1 | -1;
  durum: Durum;
  durumBasi: number;
  durumSonu: number;
  hedefX: number | null;
  /** Koşunun sonunda ne olacak. */
  varinca: "selam" | "kapisma" | "beslik" | "top" | null;
  esKisi: string | null;
  /** Sahibin son gerçek eylemi (mesaj, ikram). Uyku ve gidiş buna bakar. */
  sonEylem: number;
  /** Kişi yayından çıktı: eldeki iş bitince sahneden yürüyerek ayrılır. */
  ayrildi?: boolean;
  balon: Balon | null;
  ifade: Ifade;
  /** Kazanılmış taç (kapış): bu ana dek başında durur. */
  tacSonu: number;
  /** Yürüyüş adım evresi (çizim için, sürekli artar). */
  adim: number;
  /** Görünürlük 0..1 (gidişte söner). */
  gorunur: number;
  /** Ezilip esneme yayı: iniş ve zıplamada 1'den sapar. */
  ezilme: number;
  /** Yumurtadan yeni çıktı: inince kutlar. */
  inisteKutla: boolean;
  /** Son tepkinin zamanı (art arda tepki sahneyi boğmasın). */
  sonTepki: number;
  /** Rövanştaki duruş (yoksa null). */
  beden: Beden | null;
}

export interface Ayarlar {
  /** Şeridin genişliği (dünya birimi). Çizici pencere boyundan hesaplar. */
  genislik: number;
  /** Aynı anda sahnedeki en çok hayvan. */
  enCokHayvan: number;
  /** Sahibi bu kadar sessiz kalınca hayvan uyur (sn). */
  uykuSn: number;
  /** Sahibi bu kadar sessiz kalınca hayvan sahneden çıkar (sn). */
  gidisSn: number;
}

export const VARSAYILAN_AYARLAR: Ayarlar = {
  genislik: 20,
  enCokHayvan: 24,
  uykuSn: 5 * 60,
  gidisSn: 25 * 60,
};
