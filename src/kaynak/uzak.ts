// Uzak kaynaklar: olaylar başka bir süreçten gelir (Lumni bağlantısı masaüstü uygulamasının ana sürecinde, tek yerde).
//   IpcKaynak: masaüstü şeridi — ön yükleme köprüsü (window.tipisMasaustu) üzerinden.
//   SseKaynak: OBS tarayıcı kaynağı — masaüstü uygulamasının yerel sunucusundan (http://127.0.0.1:…/olaylar).
// Gelen her olay biçim süzgecinden (olayOku) geçer.

import { olayOku } from "./kopru";
import type { BaglantiDurumu, Kaynak, Yayinci } from "./tipler";

interface MasaustuKopru {
  olaylar(fn: (o: unknown) => void): () => void;
  durum(fn: (d: BaglantiDurumu) => void): () => void;
  hazir(): void;
}

export class IpcKaynak implements Kaynak {
  private birak: (() => void)[] = [];
  constructor(private readonly bildir: (d: BaglantiDurumu) => void = () => {}) {}

  baslat(yay: Yayinci): void {
    const k = (window as { tipisMasaustu?: MasaustuKopru }).tipisMasaustu;
    if (!k) {
      this.bildir({ tip: "hata", neden: "Masaüstü köprüsü yok." });
      return;
    }
    this.birak.push(k.olaylar((v) => {
      const o = olayOku(v);
      if (o) yay(o);
    }));
    this.birak.push(k.durum(this.bildir));
    k.hazir(); // ana süreç sahnedekileri yeniden yollasın (sayfa yenilendiyse)
  }

  durdur(): void {
    for (const b of this.birak) b();
    this.birak = [];
  }
}

export class SseKaynak implements Kaynak {
  private es: EventSource | null = null;
  constructor(private readonly bildir: (d: BaglantiDurumu) => void = () => {}) {}

  baslat(yay: Yayinci): void {
    const es = new EventSource("/olaylar");
    this.es = es;
    es.addEventListener("olay", (e) => {
      try {
        const o = olayOku(JSON.parse((e as MessageEvent).data));
        if (o) yay(o);
      } catch {
        /* bozuk satır */
      }
    });
    es.addEventListener("durum", (e) => {
      try {
        this.bildir(JSON.parse((e as MessageEvent).data) as BaglantiDurumu);
      } catch {
        /* bozuk satır */
      }
    });
    es.addEventListener("yenile", () => location.reload());
    // Uygulama yeniden başladıysa (açılış kimliği değişti) eski sahneyi bırak: yeniden yükle.
    let acilis: string | null = null;
    es.addEventListener("kimlik", (e) => {
      const yeni = (e as MessageEvent).data as string;
      if (acilis !== null && acilis !== yeni) location.reload();
      acilis = yeni;
    });
    es.onerror = () => this.bildir({ tip: "hata", neden: "Tıpış masaüstü uygulaması kapalı ya da OBS kipi açık değil." });
  }

  durdur(): void {
    this.es?.close();
    this.es = null;
  }
}
