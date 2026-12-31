// Ekran üstü katman (DOM): ad etiketi, konuşma balonu, parçacıklar (kalp, yıldız, zzz, nota, konfeti, PAT!, iniş ışığı).
// Parçacıklar CSS animasyonuyla DEĞİL kendi kare döngümüzle oynar: CSS/WAAPI ekran tazeleme hızında işler ve hayvanlar
// uyurken bile işlemciyi uyanık tutar (Pofuduk'ta ölçülen ders).

import type { Balon, Efekt, Hayvan } from "../cekirdek/tipler";
import { ozet } from "../cekirdek/rastgele";
import { hareketliOlabilir, simgeAdresi, simgeParcala, type Simge } from "../cekirdek/simge";
import type { Tepki } from "../cekirdek/tepki";

export interface EkranNoktasi {
  x: number;
  y: number;
}

interface Etiket {
  kok: HTMLDivElement;
  ad: HTMLDivElement;
  balon: HTMLDivElement;
  balonId: string | null;
  balonMetin: string;
  gorunur: boolean;
  sonX: number;
  sonY: number;
  /** Balonun ölçüsü (metin değişince bir kez ölçülür). */
  en: number;
  boy: number;
  yuk: number;
  sonYuk: number;
  /** Balonda hareketli ifade var (sınırdan bir yer tutuyor). */
  hareketli: boolean;
}

interface Parcacik {
  el: HTMLDivElement;
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: number;
  don: number;
  vdon: number;
  t0: number;
  omur: number;
  olcek: number;
  buyu: number;
  /** Bu parçacık akıcı görünsün diye gereken kare hızı (yavaş «z» 8, hızlı konfeti 30). */
  kare: number;
}

const HAVUZ = 150;
const KONFETI = ["#F5651D", "#FF9F43", "#E8407E", "#FFD36B", "#4FD8A0", "#8FD3FF", "#C7A6FF"];
/**
 * Aynı anda en çok kaç balonda ifade hareket eder. Hareketli resim oynadığı sürece sayfa yeniden boyanır (işlemci);
 * fazlası ilk karesinde durur. Balon kapanınca resim kalkar, hareket de biter.
 */
const HAREKETLI_SINIR = 3;
const COSKU_YAZISI: Record<Tepki, string> = {
  gul: "HAHAHA", kalp: "♥ ♥ ♥", uzgun: "", vay: "VAY!", ates: "ALEV ALEV", alkis: "BRAVO!",
  muzik: "♪ ♫ ♪", selam: "SELAM!", uyku: "Zzz", kizgin: "GRRR!",
};

export class Ust {
  readonly kap: HTMLDivElement;
  private etiketler = new Map<string, Etiket>();
  private parcaciklar: Parcacik[] = [];
  private bos: HTMLDivElement[] = [];
  private hareketliSayisi = 0;
  private readonly azHareket = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  constructor(ebeveyn: HTMLElement) {
    this.kap = document.createElement("div");
    this.kap.className = "tipis-ust";
    ebeveyn.appendChild(this.kap);
  }

  /** Canlı parçacıkların istediği en yüksek kare hızı (parçacık yoksa 0). */
  get istenenKare(): number {
    let k = 0;
    for (const p of this.parcaciklar) if (p.kare > k) k = p.kare;
    return k;
  }

  /** Hayvanın etiketi ve balonu. bas: başın tepesi, ayak: ayakların ekran noktası (px). */
  etiket(h: Hayvan, bas: EkranNoktasi, ayak: EkranNoktasi, gizli: boolean): void {
    let e = this.etiketler.get(h.kisi);
    if (!e) {
      const kok = document.createElement("div");
      kok.className = "tipis-etiket";
      const balon = document.createElement("div");
      balon.className = "tipis-balon";
      const ad = document.createElement("div");
      ad.className = "tipis-ad";
      ad.style.setProperty("--ad-renk", `hsl(${ozet(h.kisi) % 360} 70% 62%)`);
      kok.append(balon, ad);
      this.kap.appendChild(kok);
      e = { kok, ad, balon, balonId: null, balonMetin: "", gorunur: true, sonX: NaN, sonY: NaN, en: 0, boy: 0, yuk: 0, sonYuk: NaN, hareketli: false };
      this.etiketler.set(h.kisi, e);
    }
    if (e.ad.textContent !== h.ad) e.ad.textContent = h.ad;
    const gorunur = !gizli;
    if (gorunur !== e.gorunur) {
      e.kok.style.display = gorunur ? "" : "none";
      e.gorunur = gorunur;
    }
    if (!gorunur) return;

    const b = h.balon;
    if ((b?.id ?? null) !== e.balonId || (b && b.metin !== e.balonMetin)) {
      e.balonId = b?.id ?? null;
      e.balonMetin = b?.metin ?? "";
      if (b) {
        this.balonDoldur(e, b);
        e.balon.classList.remove("acik");
        e.en = e.balon.offsetWidth; // ölçüm: pop-in'i de yeniden başlatır (resimlerin boyu sabit: yüklenmeden de doğru)
        e.boy = e.balon.offsetHeight;
        e.balon.classList.add("acik");
      } else {
        e.balon.classList.remove("acik");
        this.hareketiBirak(e);
        // Resimler balon söndükten sonra kalkar (sönerken yazı kaymasın); bu arada yeni balon açıldıysa dokunulmaz.
        if (e.balon.querySelector("img")) setTimeout(() => e.balonId === null && this.resimleriKaldir(e), 250);
      }
    }
    // Ad ayağın altında, balon başın üstünde: kök ayağa yerleşir, balon yukarı taşınır.
    const x = Math.round(ayak.x);
    const y = Math.round(ayak.y);
    if (x !== e.sonX || y !== e.sonY) {
      e.kok.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      e.sonX = x;
      e.sonY = y;
    }
    e.yuk = Math.round(ayak.y - bas.y + 10);
    e.kok.style.opacity = String(h.durum === "gidiyor" ? h.gorunur : 1);
  }

  /** Balonlar çakışmasın: soldan sağa, çakışan balon bir üstekinin üstüne çıkar. */
  balonlariDiz(): void {
    const acik = [...this.etiketler.values()].filter((e) => e.gorunur && e.balonId !== null).sort((a, b) => a.sonX - b.sonX);
    const yerlesen: { sol: number; sag: number; ust: number; alt: number }[] = [];
    for (const e of acik) {
      const sol = e.sonX - e.en / 2 - 4;
      const sag = e.sonX + e.en / 2 + 4;
      let alt = e.sonY - e.yuk; // balonun alt kenarı (ekran y)
      for (let tur = 0; tur < 6; tur++) {
        const cakisan = yerlesen.find((y) => y.sol < sag && sol < y.sag && y.ust < alt && alt - e.boy - 8 < y.alt);
        if (!cakisan) break;
        alt = cakisan.ust - 4;
      }
      yerlesen.push({ sol, sag, ust: alt - e.boy - 8, alt });
      const yuk = Math.round(e.sonY - alt);
      if (yuk !== e.sonYuk) {
        e.balon.style.setProperty("--yuk", `${yuk}px`);
        e.sonYuk = yuk;
      }
    }
  }

  /** Sahnede olmayanların etiketini kaldır. */
  temizle(var_: ReadonlySet<string>): void {
    for (const [k, e] of this.etiketler) {
      if (!var_.has(k)) {
        this.resimleriKaldir(e);
        e.kok.remove();
        this.etiketler.delete(k);
      }
    }
  }

  // ------------------------------------------------------------------------------------------------ ifadeler

  /** Balonun içi: düz yazı ya da yazı + ifade resimleri (DOM ile; HTML olarak hiçbir şey yorumlanmaz). */
  private balonDoldur(e: Etiket, b: Balon): void {
    this.hareketiBirak(e);
    const simgeler = b.simgeler;
    if (!simgeler?.length) {
      e.balon.textContent = b.metin;
      e.balon.classList.remove("simgeli");
      return;
    }
    const parcalar = simgeParcala(b.metin, simgeler);
    const resimler = parcalar.filter((x): x is Simge => typeof x !== "string");
    // Yalnız birkaç ifadeden oluşan söz büyük görünür (Twitch'teki gibi).
    const buyuk = resimler.length > 0 && resimler.length <= 3 && parcalar.every((x) => typeof x !== "string" || !x.trim());
    const hareketli = !this.azHareket && this.hareketliSayisi < HAREKETLI_SINIR && resimler.some(hareketliOlabilir);
    if (hareketli) {
      this.hareketliSayisi++;
      e.hareketli = true;
    }
    e.balon.replaceChildren(...parcalar.map((x) => (typeof x === "string" ? document.createTextNode(x) : this.simgeResmi(e, x, buyuk, hareketli))));
    e.balon.classList.toggle("simgeli", buyuk);
  }

  private simgeResmi(e: Etiket, s: Simge, buyuk: boolean, hareketli: boolean): HTMLImageElement {
    const img = document.createElement("img");
    img.className = "tipis-simge";
    img.width = img.height = buyuk ? 40 : 22;
    img.alt = s.ad;
    img.decoding = "async";
    img.referrerPolicy = "no-referrer";
    img.draggable = false;
    img.onerror = () => {
      // Yüklenemedi: adı yazı olarak kalır; balonun boyu değişti, çakışma denetimi yeni ölçüyle yapılsın.
      img.replaceWith(document.createTextNode(s.ad));
      e.en = e.balon.offsetWidth;
      e.boy = e.balon.offsetHeight;
    };
    img.src = simgeAdresi(s, buyuk, hareketli && hareketliOlabilir(s));
    return img;
  }

  private hareketiBirak(e: Etiket): void {
    if (!e.hareketli) return;
    e.hareketli = false;
    this.hareketliSayisi--;
  }

  /** Kapanan balonun resimleri kalkar: hareketli resim görünmez olsa da oynamayı sürdürürdü. */
  private resimleriKaldir(e: Etiket): void {
    this.hareketiBirak(e);
    for (const img of e.balon.querySelectorAll("img")) img.remove();
  }

  // ------------------------------------------------------------------------------------------------ parçacık

  private kalpler(x: number, y: number, n: number, t0: number, simdi: number): void {
    const r = Math.random;
    for (let i = 0; i < n; i++) {
      this.parca("kalp", "♥", x + (r() - 0.5) * 30, y, { vx: (r() - 0.5) * 30, vy: -60 - r() * 50, omur: 1.6, t0: t0 + i * 0.12, olcek: 0.8 + r() * 0.6, buyu: 0.3 }, simdi);
    }
  }

  /** Bir hayvanın tepki parçacıkları (n: yoğunluk 1 tam, coşkuda azaltılmış). */
  private tepkiParcasi(t: Tepki, x: number, nokta: (x: number, y: number) => EkranNoktasi, simdi: number, n = 1): void {
    const r = Math.random;
    const bas = nokta(x, 1.3);
    switch (t) {
      case "gul":
        for (let i = 0; i < Math.round(3 * n); i++) {
          this.parca("ha", i % 2 ? "HA" : "ha", bas.x + (r() - 0.5) * 24, bas.y, { vx: (i % 2 ? 1 : -1) * (20 + r() * 25), vy: -55 - r() * 20, omur: 1.1, t0: i * 0.18, olcek: 0.8 + i * 0.12, don: (r() - 0.5) * 30 }, simdi);
        }
        return;
      case "kalp":
        return this.kalpler(bas.x, bas.y, Math.round(5 * n), 0, simdi);
      case "uzgun": {
        const goz = nokta(x, 0.95);
        for (let i = 0; i < Math.max(1, Math.round(2 * n)); i++) {
          this.parca("damla", "", goz.x + (i % 2 ? 9 : -9), goz.y, { vx: (i % 2 ? 1 : -1) * 10, vy: 12, g: 170, omur: 0.95, t0: i * 0.4 }, simdi);
        }
        return;
      }
      case "vay":
        for (let i = 0; i < Math.round(4 * n); i++) {
          const a = (i / 4) * Math.PI * 2;
          this.parca("yildiz", "★", bas.x, bas.y, { vx: Math.cos(a) * 40, vy: Math.sin(a) * 16 - 20, omur: 0.9, vdon: 360, t0: i * 0.05 }, simdi);
        }
        return;
      case "ates":
        for (let i = 0; i < Math.round(7 * n); i++) {
          const p = nokta(x + (r() - 0.5) * 0.7, 0.15);
          this.parca("alev", "", p.x, p.y, { vy: -60 - r() * 45, vx: (r() - 0.5) * 16, omur: 0.85, t0: i * 0.06, olcek: 0.7 + r() * 0.6, buyu: -0.55 }, simdi);
        }
        return;
      case "alkis":
      case "selam":
        for (let i = 0; i < Math.round(5 * n); i++) {
          const p = nokta(x + (r() - 0.5) * 0.9, 1.2 + (r() - 0.3) * 0.7);
          this.parca("parilti", "✦", p.x, p.y, { omur: 0.8, t0: i * 0.07, olcek: 0.6 + r() * 0.8, buyu: -0.4, vdon: 120 }, simdi);
        }
        return;
      case "muzik": {
        const p = nokta(x, 1.4);
        for (let i = 0; i < Math.max(1, Math.round(2 * n)); i++) {
          this.parca("nota", r() < 0.5 ? "♪" : "♫", p.x + (r() - 0.5) * 30, p.y, { vx: (r() - 0.5) * 40, vy: -45, omur: 1.6, vdon: (r() - 0.5) * 90, t0: i * 0.3 }, simdi);
        }
        return;
      }
      case "uyku": {
        const p = nokta(x + 0.25, 0.9);
        this.parca("zzz", "z", p.x, p.y, { vx: 18, vy: -26, omur: 2.4, buyu: 0.8, olcek: 0.7 }, simdi);
        return;
      }
      case "kizgin":
        for (let i = 0; i < Math.max(1, Math.round(2 * n)); i++) {
          const yan = i % 2 ? 1 : -1;
          this.parca("buhar", "", bas.x + yan * 16, bas.y, { vx: yan * 40, vy: -32, omur: 0.9, t0: i * 0.15, olcek: 0.6, buyu: 1.3 }, simdi);
        }
        return;
    }
  }

  private parca(sinif: string, metin: string, x: number, y: number, o: Partial<Parcacik> & { renk?: string }, simdi: number): void {
    const kare = sinif === "zzz" ? 8 : sinif === "nota" || sinif === "inis" ? 15 : 30;
    if (this.parcaciklar.length >= HAVUZ) return;
    const el = this.bos.pop() ?? document.createElement("div");
    el.className = `tipis-p ${sinif}`;
    el.textContent = metin;
    el.style.background = "";
    el.style.color = "";
    if (o.renk) sinif === "konfeti" || sinif === "kivilcim" ? (el.style.background = o.renk) : (el.style.color = o.renk);
    el.style.opacity = "0";
    if (!el.isConnected) this.kap.appendChild(el);
    this.parcaciklar.push({
      el, x, y, vx: o.vx ?? 0, vy: o.vy ?? 0, g: o.g ?? 0, don: o.don ?? 0, vdon: o.vdon ?? 0,
      t0: simdi + (o.t0 ?? 0), omur: o.omur ?? 1.2, olcek: o.olcek ?? 1, buyu: o.buyu ?? 0, kare,
    });
  }

  /**
   * Partide şeridin üstünden konfeti yağar: rastgele yerlerden, yere inene dek (en: şeridin dünya genişliği). Havuz
   * sınırlı: yağmur parça parça gelir (her fişekle biraz).
   */
  private yagmur(en: number, n: number, nokta: (x: number, y: number) => EkranNoktasi, simdi: number): void {
    const r = Math.random;
    for (let i = 0; i < n; i++) {
      const x = r() * en;
      const bas = nokta(x, 4.2 + r());
      const d = Math.max(40, nokta(x, 0).y - bas.y);
      const T = 2.4 + r() * 0.7;
      // y(T) = vy·T + g·T²/2 = d: önce hızlı düşer, sonra süzülür gibi değil, yerçekimiyle hızlanır.
      this.parca("konfeti", "", bas.x, bas.y, {
        vx: (r() - 0.5) * 36, vy: (0.5 * d) / T, g: d / (T * T), omur: T, t0: r() * 0.5,
        don: r() * 360, vdon: (r() - 0.5) * 600, renk: KONFETI[i % KONFETI.length],
      }, simdi);
    }
  }

  /** Simülasyon efektini ekrana dök. nokta: dünya (x, y) → ekran px. birim: 1 dünya birimi kaç px. */
  efekt(e: Efekt, nokta: (x: number, y: number) => EkranNoktasi, birim: number, simdi: number): void {
    const r = Math.random;
    switch (e.tip) {
      case "kalp": {
        const p = nokta(e.x, e.y);
        this.kalpler(p.x, p.y, 5, 0, simdi);
        break;
      }
      case "yildiz":
        this.tepkiParcasi("vay", e.x, (x) => nokta(x, e.y), simdi);
        break;
      case "ha":
        this.tepkiParcasi("gul", e.x, nokta, simdi);
        break;
      case "damla":
        this.tepkiParcasi("uzgun", e.x, nokta, simdi);
        break;
      case "alev":
        this.tepkiParcasi("ates", e.x, nokta, simdi);
        break;
      case "buhar":
        this.tepkiParcasi("kizgin", e.x, nokta, simdi);
        break;
      case "kalpOk": {
        // Kalpler bir yaydan ötekine uçar, varınca orada açılır.
        const a = nokta(e.x1, 1.3);
        const b = nokta(e.x2, 1.3);
        const g = 260;
        for (let i = 0; i < 4; i++) {
          const T = 0.9 + i * 0.08;
          this.parca("kalp", "♥", a.x, a.y, { vx: (b.x - a.x) / T, vy: (b.y - a.y - 0.5 * g * T * T) / T, g, omur: T, t0: i * 0.1, olcek: 0.9 }, simdi);
        }
        this.kalpler(b.x, b.y, 4, 1.05, simdi);
        break;
      }
      case "tac": {
        const a = nokta(e.x1, e.y1);
        const b = nokta(e.x2, e.y2);
        const T = 0.6;
        const g = birim * 14;
        // Hava direnci (adim'daki %80/sn) yatay yolu kısaltır: varış yerini tuttursun diye pay.
        this.parca("tac", "👑", a.x, a.y, { vx: ((b.x - a.x) / T) * 1.25, vy: (b.y - a.y - 0.5 * g * T * T) / T, g, omur: T * 1.15, vdon: 540 }, simdi);
        break;
      }
      case "cosku": {
        const xler = e.xler.slice(0, 12);
        for (const x of xler) this.tepkiParcasi(e.tepki, x, nokta, simdi, 0.6);
        const yazi = COSKU_YAZISI[e.tepki];
        if (yazi && xler.length) {
          const orta = nokta(xler.reduce((t, x) => t + x, 0) / xler.length, 2.1);
          this.parca("cosku", yazi, orta.x, orta.y, { vy: -18, omur: 1.7, olcek: 0.55, buyu: 0.6, don: (r() - 0.5) * 10, t0: 0.15 }, simdi);
        }
        if (e.tepki === "alkis" || e.tepki === "ates") {
          const orta = xler.reduce((t, x) => t + x, 0) / Math.max(1, xler.length);
          this.efekt({ tip: "konfeti", x: orta }, nokta, birim, simdi);
        }
        break;
      }
      case "zzz": {
        const p = nokta(e.x + 0.25, e.y);
        this.parca("zzz", "z", p.x, p.y, { vx: 18, vy: -26, omur: 2.4, buyu: 0.8, olcek: 0.7 }, simdi);
        break;
      }
      case "nota":
        for (let i = 0; i < 2; i++) {
          const p = nokta(e.x + (r() - 0.5) * 0.5, e.y);
          this.parca("nota", r() < 0.5 ? "♪" : "♫", p.x, p.y, { vx: (r() - 0.5) * 40, vy: -45, omur: 1.6, vdon: (r() - 0.5) * 90, t0: i * 0.3 }, simdi);
        }
        break;
      case "parilti":
        for (let i = 0; i < 6; i++) {
          const p = nokta(e.x + (r() - 0.5) * 0.9, e.y + (r() - 0.3) * 0.7);
          this.parca("parilti", "✦", p.x, p.y, { omur: 0.8, t0: i * 0.07, olcek: 0.6 + r() * 0.8, buyu: -0.4, vdon: 120 }, simdi);
        }
        break;
      case "konfeti":
        for (let i = 0; i < 26; i++) {
          const p = nokta(e.x, 1.1);
          const a = -Math.PI / 2 + (r() - 0.5) * 1.8;
          const v = 140 + r() * 160;
          this.parca("konfeti", "", p.x, p.y, {
            vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 420, omur: 1.8 + r() * 0.6,
            don: r() * 360, vdon: (r() - 0.5) * 720, renk: KONFETI[i % KONFETI.length],
          }, simdi);
        }
        break;
      case "parti": {
        const p = nokta(e.x, 2);
        this.parca("cosku", "PARTİ!", p.x, p.y, { vy: -8, omur: 2.2, olcek: 0.6, buyu: 0.7, don: (r() - 0.5) * 8, t0: 0.1 }, simdi);
        if (!this.azHareket) this.yagmur(e.en, 14, nokta, simdi);
        break;
      }
      case "fisek": {
        // Havai fişek: bir parlama, çevresine saçılan kıvılcımlar (her fişek tek renk ailesi), üstünden biraz konfeti.
        const p = nokta(e.x, e.y);
        this.parca("flas", "", p.x, p.y, { omur: 0.55, olcek: 0.5, buyu: 2.6 }, simdi);
        if (this.azHareket) break;
        const renk = Math.floor(r() * KONFETI.length);
        const n = 14;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + r() * 0.2;
          const v = birim * (i % 3 ? 1.9 + r() * 0.5 : 1.1 + r() * 0.3); // dış halka hızlı, iç halka yavaş (her üçüncü)
          this.parca("kivilcim", "", p.x, p.y, {
            vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: birim * 1.6, omur: 1 + r() * 0.35, buyu: -0.6,
            renk: KONFETI[(renk + (i % 2)) % KONFETI.length],
          }, simdi);
        }
        this.yagmur(e.en, 4, nokta, simdi);
        break;
      }
      case "toz":
        for (let i = 0; i < 7; i++) {
          const p = nokta(e.x + (i - 3) * 0.12, 0.05);
          this.parca("toz", "", p.x, p.y, { vx: (i - 3) * 18, vy: -14 - r() * 10, omur: 0.8, olcek: 0.6 + r() * 0.5, buyu: 1 }, simdi);
        }
        break;
      case "pat": {
        const p = nokta(e.x, 1.25);
        this.parca("pat", e.metin, p.x, p.y, { vy: -30, omur: 0.75, olcek: 0.6, buyu: 0.9, don: (r() - 0.5) * 30 }, simdi);
        break;
      }
      case "inis": {
        const p = nokta(e.x, 0);
        this.parca("inis", "", p.x, p.y, { omur: 3.2, olcek: birim / 100 }, simdi);
        break;
      }
    }
  }

  /** Parçacıkları ilerlet; biten havuza döner. */
  adim(simdi: number, dt: number): void {
    for (let i = this.parcaciklar.length - 1; i >= 0; i--) {
      const p = this.parcaciklar[i];
      const g = simdi - p.t0;
      if (g < 0) continue;
      const k = g / p.omur;
      if (k >= 1) {
        p.el.style.opacity = "0";
        this.bos.push(p.el);
        this.parcaciklar.splice(i, 1);
        continue;
      }
      p.vy += p.g * dt;
      if (p.g) p.vx *= 1 - Math.min(1, dt * 0.8);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.don += p.vdon * dt;
      const op = k < 0.12 ? k / 0.12 : k > 0.7 ? (1 - k) / 0.3 : 1;
      const s = p.olcek * (1 + p.buyu * k);
      p.el.style.opacity = op.toFixed(3);
      p.el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${p.don.toFixed(0)}deg) scale(${s.toFixed(3)})`;
    }
  }
}
