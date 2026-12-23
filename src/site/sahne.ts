// Sitenin canlı sahnesi: ana bölümdeki akşam ufkunda demo sohbet. Ziyaretçi yazınca kendi hayvanı iner; «@Ad» yazarsa
// o kişi cevap verir ve hayvanlar buluşur (karşılıklı cevaplaşma); «!kapış @Pofi» yazarsa Pofi kabul eder.
// Sözleşme (site/src/sayfa.mjs): #tipis-sahne (kap), #tipis-sohbet (ol), #tipis-yaz (form), .komut-cipi[data-komut].

import css from "../web/sahne.css?inline";
import { Dunya } from "../cekirdek/dunya";
import { atkiKomutu, type Atki } from "../cekirdek/atki";
import { adEsle, komutOku } from "../cekirdek/metin";
import { ozet } from "../cekirdek/rastgele";
import type { KaynakOlayi, Tur } from "../cekirdek/tipler";
import { DemoKaynak } from "../kaynak/demo";
import { hayvanKomutu } from "../kaynak/ssn";
import { Cizici } from "../sahne/cizici";

const kap = document.getElementById("tipis-sahne");
const sohbet = document.getElementById("tipis-sohbet");
const form = document.getElementById("tipis-yaz") as HTMLFormElement | null;
const ingilizce = document.documentElement.lang.startsWith("en");
const SEN = ingilizce ? "You" : "Sen";
const az = matchMedia("(prefers-reduced-motion: reduce)").matches;

function webglVar(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

if (kap && webglVar()) {
  const stil = document.createElement("style");
  stil.textContent = css;
  document.head.append(stil);

  const boy = Math.round(Math.min(118, Math.max(62, kap.clientHeight * 0.34)));
  const dunya = new Dunya({ enCokHayvan: 14, uykuSn: 90, gidisSn: 600 });
  const cizici = new Cizici(kap, dunya, { boy, kalite: devicePixelRatio > 2 ? "dusuk" : "yuksek" });
  // Sohbet Pofi'nin selamından sonra başlar: ilk izlenim bir karşılama olsun, kapışma değil.
  const demo = new DemoKaynak({ tohum: 7, kisiSayisi: 7, aralik: az ? 7 : 3.2, oyun: !az, hepsiSelam: false, ilkGecikme: az ? 2 : 4.2 });
  demo.kisiDegistir(0, "Pofi", "panda", 4);
  const kadro = demo.kadro;
  // Yeni kuşlar ve atkı ilk bakışta görünsün.
  demo.kisiDegistir(2, kadro[2].ad, "kartal", 4, "siyah-beyaz");
  demo.kisiDegistir(4, kadro[4].ad, "kanarya", 3, "sari-lacivert");
  const ZIYARETCI_TURLERI: Tur[] = ["kedi", "tilki", "tavsan", "koala", "tekboynuz", "kopek", "aslan", "rakun"];
  let ziyaretciTuru = ZIYARETCI_TURLERI[Math.floor(Math.random() * ZIYARETCI_TURLERI.length)];
  let ziyaretciAtkisi: Atki | undefined;

  const satirlar: HTMLLIElement[] = [];
  function satir(ad: string, metin: string, ben: boolean, kisi: string): void {
    if (!sohbet) return;
    const li = document.createElement("li");
    li.className = ben ? "satir ben" : "satir";
    const b = document.createElement("b");
    b.className = "ad";
    b.textContent = ad;
    b.style.setProperty("--renk", `hsl(${ozet(kisi) % 360} 70% 62%)`);
    const m = document.createElement("span");
    m.className = "metin";
    m.textContent = metin;
    li.append(b, " ", m);
    sohbet.append(li);
    satirlar.push(li);
    while (satirlar.length > 8) satirlar.shift()?.remove();
  }

  const yay = (o: KaynakOlayi) => {
    dunya.olay(o);
    cizici.uyandir();
    if (o.tip === "mesaj" && !o.gecmis) satir(o.ad, o.metin, o.kisi === "ziyaretci", o.kisi);
    if (o.tip === "ikram") satir(o.ad, ingilizce ? "sent a treat 🎁" : "ikram etti 🎁", false, o.kisi);
  };
  demo.baslat(yay);
  // Açılış: Pofi ilk sözüyle iner (sayfanın tek düzenlenmiş anından hemen sonra).
  setTimeout(() => demo.soyle(kadro[0], ingilizce ? "hi! type something below 👇" : "selam! aşağıya bir şey yaz 👇", null), az ? 200 : 1600);

  function gonder(metin: string): void {
    metin = metin.trim().slice(0, 90);
    if (!metin) return;
    const secim = hayvanKomutu(metin); // «!hayvan kedi»: ziyaretçinin hayvanı o türe döner
    if (secim) ziyaretciTuru = secim;
    const atki = atkiKomutu(metin); // «!atkı sarı kırmızı»
    if (atki?.tip === "atki") ziyaretciAtkisi = atki.atki;
    else if (atki?.tip === "yok") ziyaretciAtkisi = undefined;
    const komut = komutOku(metin);
    const anilan = /@(\S.*)$/u.exec(metin)?.[1];
    const hedef = anilan ? adEsle(anilan, kadro) : null;
    demo.ziyaretci(metin, SEN, ziyaretciTuru, komut ? null : hedef?.kisi ?? null, ziyaretciAtkisi);
    if (komut?.ad === "kapis") {
      const rakip = hedef ?? kadro[Math.floor(Math.random() * kadro.length)];
      setTimeout(() => demo.soyle(rakip, "!kabul", null), 1600);
    } else if (!komut && hedef) {
      const cevap = ingilizce ? ["hey! 😄", "welcome!", "nice to see you"] : ["hoş geldin! 😄", "selam selam!", "iyi ki geldin"];
      setTimeout(() => demo.soyle(hedef, `@${SEN} ${cevap[Math.floor(Math.random() * cevap.length)]}`, "ziyaretci"), 1400);
    }
  }

  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    const girdi = form.elements.namedItem("metin") as HTMLInputElement | null;
    if (!girdi) return;
    gonder(girdi.value);
    girdi.value = "";
  });
  for (const c of document.querySelectorAll<HTMLElement>("[data-komut]")) {
    c.addEventListener("click", () => gonder(c.dataset.komut ?? ""));
  }

  // Ekranda değilken çizme (işlemci kuralı sitede de geçerli).
  new IntersectionObserver(([g]) => (g?.isIntersecting ? cizici.surdur() : cizici.duraklat())).observe(kap);
  kap.classList.add("hazir");
}
