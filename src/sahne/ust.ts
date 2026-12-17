// Ekran üstü katman (DOM): ad etiketi, konuşma balonu, parçacıklar (kalp, yıldız, zzz, nota, konfeti, PAT!, iniş ışığı).
// Parçacıklar CSS animasyonuyla DEĞİL kendi kare döngümüzle oynar: CSS/WAAPI ekran tazeleme hızında işler ve hayvanlar
// uyurken bile işlemciyi uyanık tutar (Pofuduk'ta ölçülen ders).

import type { Efekt, Hayvan } from "../cekirdek/tipler";
import { ozet } from "../cekirdek/rastgele";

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

const HAVUZ = 120;
const KONFETI = ["#F5651D", "#FF9F43", "#E8407E", "#FFD36B", "#4FD8A0", "#8FD3FF", "#C7A6FF"];

export class Ust {
  readonly kap: HTMLDivElement;
  private etiketler = new Map<string, Etiket>();
  private parcaciklar: Parcacik[] = [];
  private bos: HTMLDivElement[] = [];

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
      e = { kok, ad, balon, balonId: null, balonMetin: "", gorunur: true, sonX: NaN, sonY: NaN, en: 0, boy: 0, yuk: 0, sonYuk: NaN };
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
        e.balon.textContent = b.metin;
        e.balon.classList.remove("acik");
        e.en = e.balon.offsetWidth; // ölçüm: pop-in'i de yeniden başlatır
        e.boy = e.balon.offsetHeight;
        e.balon.classList.add("acik");
      } else e.balon.classList.remove("acik");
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
        e.kok.remove();
        this.etiketler.delete(k);
      }
    }
  }

  // ------------------------------------------------------------------------------------------------ parçacık

  private parca(sinif: string, metin: string, x: number, y: number, o: Partial<Parcacik> & { renk?: string }, simdi: number): void {
    const kare = sinif === "zzz" ? 8 : sinif === "nota" || sinif === "inis" ? 15 : 30;
    if (this.parcaciklar.length >= HAVUZ) return;
    const el = this.bos.pop() ?? document.createElement("div");
    el.className = `tipis-p ${sinif}`;
    el.textContent = metin;
    el.style.background = "";
    el.style.color = "";
    if (o.renk) sinif === "konfeti" ? (el.style.background = o.renk) : (el.style.color = o.renk);
    el.style.opacity = "0";
    if (!el.isConnected) this.kap.appendChild(el);
    this.parcaciklar.push({
      el, x, y, vx: o.vx ?? 0, vy: o.vy ?? 0, g: o.g ?? 0, don: o.don ?? 0, vdon: o.vdon ?? 0,
      t0: simdi + (o.t0 ?? 0), omur: o.omur ?? 1.2, olcek: o.olcek ?? 1, buyu: o.buyu ?? 0, kare,
    });
  }

  /** Simülasyon efektini ekrana dök. nokta: dünya (x, y) → ekran px. birim: 1 dünya birimi kaç px. */
  efekt(e: Efekt, nokta: (x: number, y: number) => EkranNoktasi, birim: number, simdi: number): void {
    const r = Math.random;
    switch (e.tip) {
      case "kalp":
        for (let i = 0; i < 5; i++) {
          const p = nokta(e.x + (r() - 0.5) * 0.6, e.y);
          this.parca("kalp", "♥", p.x, p.y, { vx: (r() - 0.5) * 30, vy: -60 - r() * 50, omur: 1.6, t0: i * 0.12, olcek: 0.8 + r() * 0.6, buyu: 0.3 }, simdi);
        }
        break;
      case "yildiz":
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2;
          const p = nokta(e.x, e.y);
          this.parca("yildiz", "★", p.x, p.y, { vx: Math.cos(a) * 40, vy: Math.sin(a) * 16 - 20, omur: 0.9, vdon: 360, t0: i * 0.05 }, simdi);
        }
        break;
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
