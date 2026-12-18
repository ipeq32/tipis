// Sohbet simgeleri (Twitch ifadeleri, YouTube özel emojileri): balonda adının geçtiği yerde küçük resim olurlar.
//
// Güvenlik: sohbetten gelen hiçbir adres kullanılmaz. Simge yalnız platformun kimliğini taşır; resim adresi burada,
// sabit kalıptan ve yalnız o platformun kendi sunucusundan kurulur (index.html'deki img-src de yalnız bunlara izin verir).
// Sohbete yazılan bir bağlantı resim olmaz.

export interface Simge {
  /** tw: Twitch ifadesi · yt: YouTube özel emojisi · yerel: yalnız ölçüm demosu (sayfanın kendi dosyası). */
  tur: "tw" | "yt" | "yerel";
  /** Platformun kimliği (tw: ifade kimliği, yt: resim anahtarı). */
  kimlik: string;
  /** Metinde geçen adı (tw: «LUL», yt: «:face-blue-smiling:»). */
  ad: string;
}

/** Bir mesajda en çok kaç simge taşınır; fazlası yazı kalır. */
export const EN_COK_SIMGE = 12;

const TW_KIMLIK = /^(?:\d{1,15}|emotesv2_[0-9a-f]{32})$/;
const YT_KIMLIK = /^[A-Za-z0-9_-]{16,400}$/;
const TW_AD = /^\S{1,60}$/u;
const YT_AD = /^:[^\s:]{1,58}:$/u;

/** Dışarıdan (OBS sayfası, gömme) gelen simgeyi doğrula. «yerel» yalnız sayfanın kendi demosunda üretilir: kabul edilmez. */
export function simgeOku(v: unknown): Simge | null {
  if (!v || typeof v !== "object") return null;
  const s = v as Record<string, unknown>;
  if (typeof s.kimlik !== "string" || typeof s.ad !== "string") return null;
  if (s.tur === "tw" && TW_KIMLIK.test(s.kimlik) && TW_AD.test(s.ad)) return { tur: "tw", kimlik: s.kimlik, ad: s.ad };
  if (s.tur === "yt" && YT_KIMLIK.test(s.kimlik) && YT_AD.test(s.ad)) return { tur: "yt", kimlik: s.kimlik, ad: s.ad };
  return null;
}

/** Simge dizisini doğrula; geçersizler atılır, aynı ad bir kez. Boşsa undefined. */
export function simgelerOku(v: unknown): Simge[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const sonuc: Simge[] = [];
  const adlar = new Set<string>();
  for (const x of v.slice(0, EN_COK_SIMGE)) {
    const s = simgeOku(x);
    if (s && !adlar.has(s.ad)) {
      adlar.add(s.ad);
      sonuc.push(s);
    }
  }
  return sonuc.length ? sonuc : undefined;
}

/**
 * Resim adresi. Twitch'te «default» hareketli ifadeyi hareketli, «static» ilk karesini verir (sabit ifadede ikisi aynı).
 * YouTube emojileri sabittir.
 */
export function simgeAdresi(s: Simge, buyuk: boolean, hareketli: boolean): string {
  switch (s.tur) {
    case "tw":
      return `https://static-cdn.jtvnw.net/emoticons/v2/${s.kimlik}/${hareketli ? "default" : "static"}/dark/${buyuk ? "2.0" : "1.0"}`;
    case "yt":
      return `https://yt3.ggpht.com/${s.kimlik}=w48-h48-c-k-nd`;
    case "yerel":
      return hareketli ? "olcum/simge.gif" : "olcum/simge.png";
  }
}

/** Simge hareketli olabilir mi (sınır yalnız bunları sayar). */
export const hareketliOlabilir = (s: Simge) => s.tur !== "yt";

/**
 * Twitch'in «emotes» etiketi (kimlik:baş-son,baş-son/…) → simgeler. Twitch kod noktası sayar; yine de her sayım
 * doğrulanır: bir kimliğin her konumu sözcük sınırına oturmalı (önü ve arkası boşluk ya da metnin ucu) ve hepsi aynı
 * boşluksuz adı vermeli. Tutmazsa UTF-16 sayımı denenir; o da tutmazsa simge atılır (yazı kalır).
 * @param metinler konumların sayıldığı aday metinler (önce «/me» sarmalı soyulmuş, sonra ham).
 */
export function twitchSimgeleri(etiket: string | undefined, metinler: readonly string[]): Simge[] {
  if (!etiket) return [];
  const sonuc: Simge[] = [];
  const adlar = new Set<string>();
  for (const parca of etiket.split("/")) {
    const iki = parca.indexOf(":");
    if (iki < 1) continue;
    const kimlik = parca.slice(0, iki);
    if (!TW_KIMLIK.test(kimlik)) continue;
    const araliklar: [number, number][] = [];
    for (const r of parca.slice(iki + 1).split(",")) {
      const [b, s] = r.split("-").map(Number);
      if (Number.isInteger(b) && Number.isInteger(s) && b >= 0 && s >= b && s - b < 64) araliklar.push([b, s]);
    }
    if (!araliklar.length) continue;
    const ad = twitchAdi(araliklar, metinler);
    if (!ad || adlar.has(ad)) continue;
    adlar.add(ad);
    sonuc.push({ tur: "tw", kimlik, ad });
    if (sonuc.length >= EN_COK_SIMGE) break;
  }
  return sonuc;
}

/** [b, s] aralığı tam bir sözcük mü (önü ve arkası boşluk ya da metnin ucu). */
function sozcukMu(dizi: string | string[], b: number, s: number): boolean {
  return s < dizi.length && (b === 0 || /\s/.test(dizi[b - 1])) && (s + 1 >= dizi.length || /\s/.test(dizi[s + 1]));
}

function twitchAdi(araliklar: [number, number][], metinler: readonly string[]): string | null {
  for (const m of metinler) {
    const kod = Array.from(m);
    for (const dizi of [kod, m]) {
      const bulunan = new Set(araliklar.map(([b, s]) => (sozcukMu(dizi, b, s) ? (typeof dizi === "string" ? dizi.slice(b, s + 1) : dizi.slice(b, s + 1).join("")) : null)));
      if (bulunan.size !== 1) continue;
      const ad = [...bulunan][0];
      if (ad && TW_AD.test(ad)) return ad;
    }
  }
  return null;
}

/** YouTube emoji nesnesi → simge (özel emojiyse ve adresi YouTube'un resim sunucusundansa). */
export function youtubeSimgesi(emoji: unknown): Simge | null {
  if (!emoji || typeof emoji !== "object") return null;
  const e = emoji as { isCustomEmoji?: unknown; shortcuts?: unknown; image?: { thumbnails?: { url?: unknown }[] } };
  if (e.isCustomEmoji !== true) return null;
  const ad = Array.isArray(e.shortcuts) ? e.shortcuts[0] : undefined;
  const url = e.image?.thumbnails?.[0]?.url;
  if (typeof ad !== "string" || !YT_AD.test(ad) || typeof url !== "string") return null;
  const m = /^https:\/\/yt3\.ggpht\.com\/([A-Za-z0-9_-]{16,400})(?:=[A-Za-z0-9_-]*)?$/.exec(url);
  return m ? { tur: "yt", kimlik: m[1], ad } : null;
}

/**
 * Balon metnini yazı ve simge parçalarına ayır. Twitch adları boşlukla ayrılmış tam sözcük olarak eşleşir («LUL»,
 * «LULW»nin içinde değil); iki nokta arasındaki YouTube adları metnin her yerinde. En çok `enCok` resim; fazlası yazı.
 */
export function simgeParcala(metin: string, simgeler: readonly Simge[], enCok = 8): (string | Simge)[] {
  const tam = new Map<string, Simge>();
  const ici: Simge[] = [];
  for (const s of simgeler) {
    if (s.tur === "yt") ici.push(s);
    else tam.set(s.ad, s);
  }
  const desen = ici.length ? new RegExp(`(${ici.map((s) => s.ad.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "u") : null;
  const ad = new Map(ici.map((s) => [s.ad, s]));
  const sonuc: (string | Simge)[] = [];
  let resim = 0;
  const ekle = (p: string | Simge) => {
    if (typeof p !== "string" && resim >= enCok) p = p.ad;
    if (typeof p !== "string") resim++;
    const son = sonuc[sonuc.length - 1];
    if (typeof p === "string" && typeof son === "string") sonuc[sonuc.length - 1] = son + p;
    else if (p !== "") sonuc.push(p);
  };
  for (const parca of metin.split(/(\s+)/u)) {
    const s = tam.get(parca);
    if (s) ekle(s);
    else if (desen && parca.includes(":")) for (const p of parca.split(desen)) ekle(ad.get(p) ?? p);
    else ekle(parca);
  }
  return sonuc;
}
