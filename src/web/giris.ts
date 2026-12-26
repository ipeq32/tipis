// Web girişi: masaüstü şeridi (Electron), OBS tarayıcı kaynağı ve Lumni'ye gömme aynı sayfayı kullanır.
// Adres parametreleri:
//   ?kaynak=ipc|sse  olaylar masaüstü uygulamasından (şerit: IPC, OBS: yerel sunucu); Lumni bağlantısı orada
//   ?demo            uydurma sohbet (yalnız site, geliştirme, ölçüm; kurulu uygulamada yok)
//   ?simge           (demoyla) sözlerin yarısında hareketli bir ifade: ifadelerin işlemci yükünü ölçmek için
//   ?parti=10        (demoyla) 10 sn'de bir yayıncı partisi: partinin işlemci yükünü ölçmek için
//   (parametresiz: boş sahne)
//   ?kopru=origin    üst pencereden postMessage ile olay al (Lumni web'e gömme)
//   ?boy=96          olgun hayvanın boyu (px)
//   ?hayvan=24       aynı anda en çok hayvan
//   ?kalite=dusuk    kenar yumuşatma ve dış çizgi kapalı
//   ?kare=30         en yüksek kare hızı

import "./stil.css";
import { Dunya } from "../cekirdek/dunya";
import { Cizici } from "../sahne/cizici";
import { DemoKaynak } from "../kaynak/demo";
import type { BaglantiDurumu, Kaynak, Yayinci } from "../kaynak/tipler";
import { TURLER, turMu, type KaynakOlayi } from "../cekirdek/tipler";
import { atkiMi } from "../cekirdek/atki";
import { TUR_TANIMLARI } from "../sahne/turler";

const p = new URLSearchParams(location.search);
// Hafif kabuk (Tauri) parametreleri adres yerine önceden enjekte eder.
const enjekte = (window as { __TIPIS_SORGU?: string }).__TIPIS_SORGU;
if (enjekte) for (const [k, v] of new URLSearchParams(enjekte)) p.set(k, v);
const sayi = (ad: string, vars: number, alt: number, ust: number) => {
  const v = Number(p.get(ad));
  return Number.isFinite(v) && v > 0 ? Math.min(ust, Math.max(alt, v)) : vars;
};

if (p.has("onizleme")) document.body.classList.add("onizleme");
if (p.has("etiketsiz")) document.body.classList.add("etiketsiz");

const dunya = new Dunya({
  enCokHayvan: sayi("hayvan", 24, 1, 60),
  uykuSn: sayi("uyku", 5 * 60, 2, 3600),
  gidisSn: sayi("gidis", 25 * 60, 5, 24 * 3600),
});
const cizici = new Cizici(document.getElementById("sahne")!, dunya, {
  boy: sayi("boy", 96, 40, 260),
  kalite: p.get("kalite") === "dusuk" ? "dusuk" : "yuksek",
  enCokKare: sayi("kare", 30, 5, 60),
});
const yay: Yayinci = (o: KaynakOlayi) => {
  dunya.olay(o);
  cizici.uyandir();
};

const durumKutusu = document.getElementById("durum")!;
let durumZamani: ReturnType<typeof setTimeout> | null = null;
function durum(metin: string | null, kalici = false): void {
  if (durumZamani) clearTimeout(durumZamani);
  durumKutusu.hidden = !metin;
  durumKutusu.textContent = metin ?? "";
  if (metin && !kalici) durumZamani = setTimeout(() => (durumKutusu.hidden = true), 6000);
}

async function kaynakSec(): Promise<Kaynak | null> {
  const kopru = p.get("kopru");
  const uzak = p.get("kaynak");
  // Masaüstü şeridinde ve OBS'te durum yazısı ekrana (yayına) çıkmaz: durum tepside ve ayarlarda görünür.
  const bildir = (_d: BaglantiDurumu) => {};
  if (uzak === "ipc" || uzak === "sse") {
    const { IpcKaynak, SseKaynak } = await import("../kaynak/uzak");
    return uzak === "ipc" ? new IpcKaynak(bildir) : new SseKaynak(bildir);
  }
  if (kopru !== null) {
    const { KopruKaynak } = await import("../kaynak/kopru");
    return new KopruKaynak(kopru);
  }
  // Demo yalnız açıkça istenince (site, geliştirme, ölçüm). Parametresiz sayfa boş sahnedir.
  if (!p.has("demo")) return null;
  return new DemoKaynak({
    tohum: sayi("tohum", 42, 1, 1e6),
    kisiSayisi: sayi("kisi", 8, 1, 24),
    aralik: sayi("aralik", 2.4, 0.3, 100000),
    hepsiSelam: p.has("selam"),
    simge: p.has("simge"),
    parti: sayi("parti", 0, 0, 3600),
  });
}

/**
 * ?vitrin: bütün türler yan yana, kıpırdamadan (görsel denetim, site galerisi). ?evre=1..4 · ?poz=alkis (tepki pozları) ·
 * ?top · ?atki=sari-kirmizi (virgülle birden çok: sırayla dağıtılır)
 */
const VITRIN_POZLARI = new Set<string>(["guluyor", "mutlu", "uzgun", "alkis", "el", "esniyor", "kizgin", "dans", "selam", "uyuyor"]);
function vitrin(): void {
  const evre = Math.min(4, Math.max(1, Number(p.get("evre")) || 4)) as 1 | 2 | 3 | 4;
  const poz = p.get("poz") ?? "";
  const secili = (p.get("vitrin") || "").split(",").filter(turMu);
  const liste = secili.length ? secili : [...TURLER];
  const W = dunya.ayar.genislik;
  const atkilar = (p.get("atki") || "").split(",").filter(atkiMi);
  liste.forEach((tur, i) => {
    const kisi = `vitrin-${tur}`;
    const atki = atkilar.length ? atkilar[i % atkilar.length] : undefined;
    yay({ tip: "hayvan", bilgi: { kisi, tur, evre, solgun: false, ...(atki ? { atki } : {}) } });
    yay({ tip: "mesaj", id: kisi, kisi, ad: TUR_TANIMLARI[tur].ad, metin: ".", hedefKisi: null, gecmis: true });
    const h = dunya.hayvanlar.get(kisi);
    if (h) {
      h.x = ((i + 0.5) / liste.length) * W;
      h.yon = 1;
      h.durumSonu = Infinity;
      h.sonEylem = Infinity;
      if (VITRIN_POZLARI.has(poz)) h.durum = poz as typeof h.durum;
    }
  });
  // ?top: ilk hayvan topu getirir (topun görünüşünü denetlemek için).
  if (p.has("top") && liste[0]) yay({ tip: "mesaj", id: "vitrin-top", kisi: `vitrin-${liste[0]}`, ad: TUR_TANIMLARI[liste[0]].ad, metin: "!top", hedefKisi: null });
}

if (p.has("vitrin")) vitrin();
// Elle deneme ve ölçüm için (tarayıcı konsolu, Electron ölçüm betiği).
const tipis: Record<string, unknown> = { dunya, cizici, yay, kaynak: null };
Object.assign(window, { tipis });
// Ölçüm: ?olcumAdresi=http://127.0.0.1:port → kare sayacı 2 sn'de bir bildirilir (WebKit'te hata ayıklama kanalı yok).
const olcum = p.get("olcumAdresi");
if (olcum && /^http:\/\/127\.0\.0\.1:\d+$/.test(olcum)) {
  setInterval(() => {
    void fetch(`${olcum}/kare?n=${cizici.kareSayisi}&h=${dunya.hayvanlar.size}`, { mode: "no-cors" }).catch(() => {});
  }, 2000);
}

try {
  const kaynak = p.has("vitrin") ? null : await kaynakSec();
  tipis.kaynak = kaynak;
  await kaynak?.baslat(yay);
} catch (e) {
  durum(`Kaynak açılamadı: ${e instanceof Error ? e.message : String(e)}`, true);
}
