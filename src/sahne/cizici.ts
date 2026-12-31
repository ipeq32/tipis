// Çizici: three.js sahnesi + uyarlanır kare hızı. Dünya (simülasyon) bu sınıfın kare döngüsünde ilerler.
//
// İşlemci bütçesi (%5): sürekli requestAnimationFrame YOK. Kare hızı sahneye göre seçilir — hareket 30, durgun 15,
// uyku 5, sahne boşken 0 (döngü durur, yeni olay uyandırır). Hayvan başına 2 çizim çağrısı (gövde + dış çizgi),
// gölgeler tek çağrı. Görünmeyen sekmede döngü durur.

import {
  AmbientLight,
  BufferGeometry,
  CircleGeometry,
  Color,
  DirectionalLight,
  Group,
  InstancedMesh,
  Matrix4,
  MeshToonMaterial,
  Mesh,
  MeshBasicMaterial,
  BackSide,
  OrthographicCamera,
  Quaternion,
  Scene,
  SkinnedMesh,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
  BufferAttribute,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { atkiMi, atkiRenkleri, type Atki } from "../cekirdek/atki";
import type { Dunya } from "../cekirdek/dunya";
import type { Hayvan, Tur } from "../cekirdek/tipler";
import { evreOlcegi } from "../cekirdek/olcek";
import { ozet } from "../cekirdek/rastgele";
import { canlandir, pozKur, type Poz } from "./canlandir";
import { malzemeleriKur, type Malzemeler } from "./malzeme";
import { Ust, type EkranNoktasi } from "./ust";
import { iskeletKur, turModeli, type Iskelet, type TurModeli } from "./yaratik";
import { TOP_YARICAP } from "../cekirdek/top";

export interface CiziciAyar {
  /** Olgun bir hayvanın ekrandaki boyu (px). */
  boy: number;
  /** "dusuk": kenar yumuşatma ve dış çizgi kapalı, piksel oranı 1. */
  kalite: "yuksek" | "dusuk";
  /** Kare hızı tavanı (aktif sahne). */
  enCokKare: number;
}

export const VARSAYILAN_CIZICI: CiziciAyar = { boy: 96, kalite: "yuksek", enCokKare: 30 };

interface Gorsel {
  tur: Tur;
  model: TurModeli;
  isk: Iskelet;
  kap: Group;
  govde: SkinnedMesh;
  cizgi: SkinnedMesh | null;
  poz: Poz;
  solgun: boolean;
  /** Kendi derinliği (rövanşta geçici olarak döveninkine yaklaşır). */
  z: number;
  /** Takılı atkı (yoksa null) ve hayvandan gelen ham değer (her karede yeniden denetlenmesin). */
  atki: Atki | null;
  atkiHam: Hayvan["atki"];
}

/** Hayvanın takılı atkısı: geçerli değilse ya da «yok»sa null. */
const takiliAtki = (h: Hayvan): Atki | null => (h.atki && h.atki !== "yok" && atkiMi(h.atki) ? h.atki : null);

const EGIM = 0.17; // kameranın aşağı bakışı (rad): hafif kuşbakışı, oyuncak dioraması
const TOP_Z = 0.55; // top hayvanların önünden yuvarlanır
const BIRIM = new Matrix4();

export class Cizici {
  readonly ayar: CiziciAyar;
  private readonly renderer: WebGLRenderer;
  private readonly sahne = new Scene();
  private readonly kamera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  private readonly mlz: Malzemeler;
  private readonly ust: Ust;
  private readonly gorseller = new Map<string, Gorsel>();
  private readonly golgeler: InstancedMesh;
  private readonly bulutlar: Group[] = [];
  private bulutGeo: BufferGeometry | null = null;
  private topNesnesi: Group | null = null;
  /** Atkılı gövde malzemeleri (atkı + solgunluk başına bir tane; sahnede görülen renkler kadar). */
  private readonly atkiMalzemeleri = new Map<string, MeshToonMaterial>();
  private en = 1;
  private boyPx = 1;
  private sonCizim = 0;
  /** Planlanan sonraki karenin zamanı (performance.now) ve son karenin süresi (ms). */
  private sonrakiZaman = 0;
  private kareMs = 0;
  private zamanlayici: ReturnType<typeof setTimeout> | null = null;
  private rafBekliyor = false;
  private durdu = false;
  private saat = 0;
  /** Ölçüm için: çizilen kare sayısı. */
  kareSayisi = 0;

  constructor(private readonly kap: HTMLElement, private readonly dunya: Dunya, ayar: Partial<CiziciAyar> = {}) {
    this.ayar = { ...VARSAYILAN_CIZICI, ...ayar };
    const dusuk = this.ayar.kalite === "dusuk";
    this.renderer = new WebGLRenderer({ antialias: !dusuk, alpha: true, powerPreference: "low-power", premultipliedAlpha: true });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dusuk ? 1 : 1.5));
    this.renderer.domElement.className = "tipis-tuval";
    kap.appendChild(this.renderer.domElement);
    this.ust = new Ust(kap);
    this.mlz = malzemeleriKur(0.013);

    this.sahne.add(new AmbientLight(0xfff1e6, 1.25));
    const gunes = new DirectionalLight(0xfff4ea, 2.1);
    gunes.position.set(-3, 6, 8);
    this.sahne.add(gunes);
    const arka = new DirectionalLight(0xffb27a, 0.7); // akşam ışığı: arkadan sıcak kenar
    arka.position.set(4, 3, -6);
    this.sahne.add(arka);

    const daire = new CircleGeometry(0.34, 20);
    daire.rotateX(-Math.PI / 2);
    this.golgeler = new InstancedMesh(daire, this.mlz.golge, 64);
    this.golgeler.count = 0;
    this.golgeler.frustumCulled = false;
    this.golgeler.renderOrder = -1;
    this.sahne.add(this.golgeler);

    new ResizeObserver(() => this.boyutla()).observe(kap);
    this.boyutla();
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.duraklat();
      else this.surdur();
    });
  }

  /** Yeni olay geldi: döngü durmuşsa ya da sonraki kare uzaksa hemen çiz. */
  uyandir(): void {
    if (this.durdu) return;
    // Sonraki kare zaten yakınsa (≤ 40 ms) bekle; değilse hemen çiz.
    if (this.zamanlayici !== null && this.sonrakiZaman - performance.now() <= 40) return;
    if (this.zamanlayici !== null) clearTimeout(this.zamanlayici);
    this.zamanlayici = null;
    this.rafBekliyor = false;
    this.istekKare();
  }

  duraklat(): void {
    this.durdu = true;
    if (this.zamanlayici !== null) clearTimeout(this.zamanlayici);
    this.zamanlayici = null;
    this.rafBekliyor = false;
  }

  surdur(): void {
    if (!this.durdu) return;
    this.durdu = false;
    this.sonCizim = performance.now();
    this.uyandir();
  }

  private boyutla(): void {
    const r = this.kap.getBoundingClientRect();
    this.en = Math.max(1, Math.round(r.width));
    this.boyPx = Math.max(1, Math.round(r.height));
    this.renderer.setSize(this.en, this.boyPx, false);
    const W = this.en / this.ayar.boy;
    const H = this.boyPx / this.ayar.boy;
    this.dunya.ayar.genislik = W;
    const k = this.kamera;
    k.left = -W / 2;
    k.right = W / 2;
    k.top = H / 2;
    k.bottom = -H / 2;
    const pay = 30 / this.ayar.boy; // ad etiketine yer
    const ty = (H / 2 - pay) / Math.cos(EGIM);
    k.position.set(W / 2, ty + 20 * Math.sin(EGIM), 20 * Math.cos(EGIM));
    k.lookAt(W / 2, ty, 0);
    k.updateProjectionMatrix();
    k.updateMatrixWorld();
    this.uyandir();
  }

  private ekranNoktasi(x: number, y: number, z = 0): EkranNoktasi {
    const v = new Vector3(x, y, z).project(this.kamera);
    return { x: ((v.x + 1) / 2) * this.en, y: ((1 - v.y) / 2) * this.boyPx };
  }

  // ------------------------------------------------------------------------------------------------ döngü

  /** Kareyi zamanlayıcıyla çiz. requestAnimationFrame KULLANILMAZ: Chromium odak almayan saydam pencerede (masaüstü
   *  şeridi) rAF'ı saniyede ~2'ye kısıyor (ölçüldü); WebGL çizimi rAF'sız da ekrana gider. */
  private istekKare(): void {
    if (this.rafBekliyor || this.durdu) return;
    this.rafBekliyor = true;
    this.zamanlayici = setTimeout(() => {
      this.zamanlayici = null;
      this.rafBekliyor = false;
      this.kare();
    }, 0);
  }

  private planla(): void {
    if (this.durdu) return;
    const et = this.dunya.etkinlik();
    let fps = et === "aktif" ? this.ayar.enCokKare : et === "bosta" ? 15 : et === "uyku" ? 5 : 0;
    fps = Math.max(fps, Math.min(this.ayar.enCokKare, this.ust.istenenKare));
    if (fps === 0) return; // sahne boş: yeni olay uyandırır
    // Yavaş makine (zayıf GPU, yazılımla çizim): kare bütçesini aşan kare hızı kademe düşürür ve iki kare arasında en az
    // bir kare süresi kadar boşluk kalır — döngü bir çekirdeği asla doldurmaz.
    if (this.kareMs > 0) fps = Math.min(fps, Math.max(5, Math.floor(1000 / (this.kareMs * 2))));
    const sonraki = this.sonCizim + 1000 / fps;
    const bekle = Math.max(this.kareMs, sonraki - performance.now() - 1);
    this.sonrakiZaman = performance.now() + bekle;
    this.rafBekliyor = true;
    this.zamanlayici = setTimeout(() => {
      this.zamanlayici = null;
      this.rafBekliyor = false;
      this.kare();
    }, bekle);
  }

  private kare(): void {
    const simdi = performance.now();
    const dt = this.sonCizim ? Math.min(0.25, (simdi - this.sonCizim) / 1000) : 1 / 30;
    this.sonCizim = simdi;
    this.saat += dt;
    this.dunya.adim(dt);
    this.esitle(dt);
    this.renderer.render(this.sahne, this.kamera);
    this.kareSayisi++;
    // Kare süresinin yumuşatılmış ortalaması (anlık takılma kademeyi düşürmesin).
    const sure = performance.now() - simdi;
    this.kareMs = this.kareMs ? this.kareMs * 0.85 + sure * 0.15 : sure;
    this.planla();
  }

  // ------------------------------------------------------------------------------------------------ eşitleme

  private esitle(dt: number): void {
    const d = this.dunya;
    const var_ = new Set<string>();
    let i = 0;
    const m = new Matrix4();
    const q = new Quaternion();
    const s = new Vector3();
    const p = new Vector3();
    const kapisanlar = new Set<string>();
    for (const k of d.kapismalar) if (k.basladi) {
      kapisanlar.add(k.a);
      kapisanlar.add(k.b);
    }

    for (const h of d.hayvanlar.values()) {
      var_.add(h.kisi);
      const g = this.gorsel(h);
      const gizli = kapisanlar.has(h.kisi);
      g.kap.visible = !gizli;
      if (h.esKisi && h.durum === "savruluyor") {
        const es = this.gorseller.get(h.esKisi);
        if (es) g.poz.z += (es.z + 0.12 - g.poz.z) * Math.min(1, dt * 14); // tutanın eliyle aynı derinlikte
      } else if (g.poz.z !== g.z) {
        g.poz.z += (g.z - g.poz.z) * Math.min(1, dt * 3);
        if (Math.abs(g.z - g.poz.z) < 0.004) g.poz.z = g.z;
      }
      if (!gizli) canlandir(h, g.isk, g.kap, g.poz, this.saat, d.simdi, dt);

      const e = evreOlcegi(h.evre);
      // Yatık bedende gölge ve ad gövdenin altında kalır (konum ayaktan tutulur).
      const orta = h.beden ? h.x - Math.sin(h.beden.egim) * Math.cos(h.beden.donus ?? 0) * 0.45 * e.boy : h.x;
      if (!gizli && i < 64) {
        const sol = Math.max(0.35, 1 - h.y * 0.18) * e.boy * (h.durum === "gidiyor" ? h.gorunur : 1);
        p.set(orta, 0.004, g.poz.z);
        s.set(sol, 1, sol);
        this.golgeler.setMatrixAt(i++, m.compose(p, q, s));
      }
      const adX = orta + (h.beden?.adKay ?? 0);
      const tepe = h.y + e.boy * h.ezilme * (0.5 + (g.model.basTepe - 0.5) * e.bas) + 0.06;
      this.ust.etiket(h, this.ekranNoktasi(adX, tepe, g.poz.z), this.ekranNoktasi(adX, 0, g.poz.z), gizli);
    }
    const top = d.top;
    if (top && i < 64) {
      const sol = Math.max(0.3, 1 - top.y * 0.3) * 0.55 * top.gorunur;
      p.set(top.x, 0.004, TOP_Z);
      s.set(sol, 1, sol);
      this.golgeler.setMatrixAt(i++, m.compose(p, q, s));
    }
    this.topuGuncelle();
    this.golgeler.count = i;
    this.golgeler.instanceMatrix.needsUpdate = true;

    for (const [k, g] of this.gorseller) {
      if (!var_.has(k)) {
        this.sahne.remove(g.kap);
        g.isk.iskelet.dispose();
        this.gorseller.delete(k);
      }
    }
    this.ust.temizle(var_);
    this.ust.balonlariDiz();
    this.bulutlariGuncelle();

    const birim = this.ayar.boy;
    for (const e of d.efektleriAl()) this.ust.efekt(e, (x, y) => this.ekranNoktasi(x, y), birim, this.saat);
    this.ust.adim(this.saat, dt);
  }

  private gorsel(h: Hayvan): Gorsel {
    let g = this.gorseller.get(h.kisi);
    if (g && g.tur !== h.tur) {
      this.sahne.remove(g.kap);
      g.isk.iskelet.dispose();
      g = undefined;
    }
    if (!g) {
      const model = turModeli(h.tur);
      const isk = iskeletKur(model);
      const kap = new Group();
      kap.add(isk.kok);
      const atki = takiliAtki(h);
      const govde = new SkinnedMesh(model.geometri, this.govdeMalzemesi(h.solgun, atki));
      govde.bind(isk.iskelet, BIRIM);
      govde.frustumCulled = false;
      kap.add(govde);
      let cizgi: SkinnedMesh | null = null;
      if (this.ayar.kalite !== "dusuk") {
        cizgi = new SkinnedMesh(model.geometri, this.mlz.cizgi);
        cizgi.bind(isk.iskelet, BIRIM);
        cizgi.frustumCulled = false;
        kap.add(cizgi);
      }
      const tohum = ozet(h.kisi);
      kap.position.z = ((tohum % 1000) / 1000 - 0.5) * 0.9;
      kap.rotation.order = "YXZ"; // takla: önce yana dön, sonra kendi yan ekseninde
      this.sahne.add(kap);
      g = { tur: h.tur, model, isk, kap, govde, cizgi, poz: pozKur(model, tohum), solgun: h.solgun, z: kap.position.z, atki, atkiHam: h.atki };
      g.poz.z = kap.position.z;
      g.poz.atkili = atki !== null;
      g.poz.donY = h.yon * 0.45;
      this.gorseller.set(h.kisi, g);
    }
    let yenile = g.solgun !== h.solgun;
    if (g.atkiHam !== h.atki) {
      g.atkiHam = h.atki;
      const atki = takiliAtki(h);
      if (atki !== g.atki) {
        g.atki = atki;
        g.poz.atkili = atki !== null;
        yenile = true;
      }
    }
    if (yenile) {
      g.govde.material = this.govdeMalzemesi(h.solgun, g.atki);
      g.solgun = h.solgun;
    }
    return g;
  }

  private govdeMalzemesi(solgun: boolean, atki: Atki | null): MeshToonMaterial {
    if (!atki) return solgun ? this.mlz.solgun : this.mlz.govde;
    const anahtar = `${atki}|${solgun ? 1 : 0}`;
    let m = this.atkiMalzemeleri.get(anahtar);
    if (!m) {
      m = this.mlz.atkili(solgun, atkiRenkleri(atki));
      this.atkiMalzemeleri.set(anahtar, m);
    }
    return m;
  }

  // ------------------------------------------------------------------------------------------------ top

  private topuGuncelle(): void {
    const t = this.dunya.top;
    if (!t) {
      if (this.topNesnesi) this.topNesnesi.visible = false;
      return;
    }
    if (!this.topNesnesi) {
      const geo = new SphereGeometry(TOP_YARICAP, 20, 14);
      geo.deleteAttribute("uv");
      const pos = geo.getAttribute("position") as BufferAttribute;
      const renk = new Float32Array(pos.count * 3);
      const dilimler = [new Color("#F5651D"), new Color("#FFFBF6"), new Color("#4FD8A0"), new Color("#FFFBF6"), new Color("#FFD36B"), new Color("#FFFBF6")];
      for (let j = 0; j < pos.count; j++) {
        // Plaj topu: boylamına göre altı dilim.
        const a = Math.atan2(pos.getZ(j), pos.getX(j)) + Math.PI;
        const c = dilimler[Math.floor((a / (Math.PI * 2)) * 6) % 6];
        renk.set([c.r, c.g, c.b], j * 3);
      }
      geo.setAttribute("color", new BufferAttribute(renk, 3));
      const grup = new Group();
      grup.add(new Mesh(geo, this.mlz.bulut));
      const kenar = new Mesh(geo, new MeshBasicMaterial({ color: "#2A1E24", side: BackSide }));
      kenar.scale.setScalar(1.09);
      grup.add(kenar);
      this.sahne.add(grup);
      this.topNesnesi = grup;
    }
    const n = this.topNesnesi;
    n.visible = true;
    n.position.set(t.x, t.y, TOP_Z);
    n.rotation.set(0.4, 0, -t.don);
    n.scale.setScalar(Math.max(0.001, t.gorunur));
  }

  // ------------------------------------------------------------------------------------------------ kapışma bulutu

  private bulutGeometrisi(): BufferGeometry {
    if (this.bulutGeo) return this.bulutGeo;
    const parcalar: BufferGeometry[] = [];
    const yumrular: [number, number, number, number][] = [
      [0, 0.45, 0, 0.42], [-0.42, 0.32, 0.05, 0.32], [0.44, 0.34, 0.02, 0.34], [-0.2, 0.78, -0.05, 0.3],
      [0.24, 0.76, 0.04, 0.3], [0.05, 0.2, 0.25, 0.28], [-0.6, 0.12, -0.1, 0.22], [0.62, 0.14, 0, 0.22],
    ];
    const acik = new Color("#FBF4EC");
    const golge = new Color("#E3D6CB");
    for (const [x, y, z, r] of yumrular) {
      const g = new SphereGeometry(r, 16, 12);
      g.deleteAttribute("uv");
      g.translate(x, y, z);
      const pos = g.getAttribute("position") as BufferAttribute;
      const c = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const k = pos.getY(i) < y - r * 0.4 ? golge : acik;
        c.set([k.r, k.g, k.b], i * 3);
      }
      g.setAttribute("color", new BufferAttribute(c, 3));
      parcalar.push(g);
    }
    this.bulutGeo = mergeGeometries(parcalar)!;
    return this.bulutGeo;
  }

  private bulutlariGuncelle(): void {
    const aktif = this.dunya.kapismalar.filter((k) => k.basladi);
    while (this.bulutlar.length < aktif.length) {
      const geo = this.bulutGeometrisi();
      const grup = new Group();
      grup.add(new Mesh(geo, this.mlz.bulut));
      const kenar = new Mesh(geo, new MeshBasicMaterial({ color: "#2A1E24", side: BackSide }));
      kenar.scale.setScalar(1.045);
      kenar.position.y = -0.012;
      grup.add(kenar);
      this.sahne.add(grup);
      this.bulutlar.push(grup);
    }
    this.bulutlar.forEach((b, i) => {
      const k = aktif[i];
      b.visible = !!k;
      if (!k) return;
      const t = this.saat;
      b.position.set(k.x + Math.sin(t * 23) * 0.05, Math.abs(Math.sin(t * 17)) * 0.08, 0.3);
      const nabiz = 1 + Math.sin(t * 29) * 0.05;
      b.scale.set(nabiz * 1.05, (2 - nabiz) * 1.0, 1);
      b.rotation.z = Math.sin(t * 11) * 0.08;
    });
  }
}
