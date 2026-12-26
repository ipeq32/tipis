// Gömülü köprü: Tıpış bir iframe içinde (ör. Lumni web'in sohbet panelinin altında) çalışırken olayları üst pencere
// postMessage ile verir. Yalnız izin verilen kaynaktan (origin) gelen, biçimi tutan olay kabul edilir.
//
// Üst pencere:  iframe.contentWindow.postMessage({ tipis: 1, olay: { tip: "mesaj", … } }, "https://tipis…")

import { atkiSecimiMi } from "../cekirdek/atki";
import { simgelerOku } from "../cekirdek/simge";
import { evreMi, turMu, type KaynakOlayi } from "../cekirdek/tipler";
import type { Kaynak, Yayinci } from "./tipler";

const metin = (v: unknown, enCok = 500): v is string => typeof v === "string" && v.length <= enCok;

/** Dışarıdan gelen veriyi KaynakOlayi'ya çevirir; tanınmayanı düşürür. */
export function olayOku(v: unknown): KaynakOlayi | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  switch (o.tip) {
    case "mesaj": {
      if (!metin(o.id, 64) || !metin(o.kisi, 64) || !metin(o.ad, 80) || !metin(o.metin, 2000)) return null;
      const simgeler = simgelerOku(o.simgeler);
      return {
        tip: "mesaj", id: o.id, kisi: o.kisi, ad: o.ad, metin: o.metin, hedefKisi: metin(o.hedefKisi, 64) ? o.hedefKisi : null, gecmis: o.gecmis === true,
        ...(simgeler ? { simgeler } : {}),
      };
    }
    case "sil":
      return metin(o.id, 64) ? { tip: "sil", id: o.id } : null;
    case "duzenle":
      return metin(o.id, 64) && metin(o.metin, 2000) ? { tip: "duzenle", id: o.id, metin: o.metin } : null;
    case "ikram":
      return metin(o.kisi, 64) && metin(o.ad, 80) ? { tip: "ikram", kisi: o.kisi, ad: o.ad, adet: Math.min(99, Math.max(1, Number(o.adet) || 1)) } : null;
    case "hayvansiz":
      return metin(o.kisi, 64) ? { tip: "hayvansiz", kisi: o.kisi } : null;
    case "parti":
      return { tip: "parti" };
    case "ayrildi":
      return metin(o.kisi, 64) ? { tip: "ayrildi", kisi: o.kisi } : null;
    case "catladi":
    case "buyudu":
      return metin(o.kisi, 64) && metin(o.ad, 80) ? { tip: o.tip, kisi: o.kisi, ad: o.ad } : null;
    case "hayvan": {
      const b = o.bilgi as Record<string, unknown> | undefined;
      if (!b || !metin(b.kisi, 64) || !turMu(b.tur) || !evreMi(b.evre)) return null;
      return { tip: "hayvan", bilgi: { kisi: b.kisi, tur: b.tur, evre: b.evre, solgun: b.solgun === true, ...(atkiSecimiMi(b.atki) ? { atki: b.atki } : {}) } };
    }
  }
  return null;
}

export class KopruKaynak implements Kaynak {
  private dinleyici: ((e: MessageEvent) => void) | null = null;

  private readonly izinli: string;

  /** izinli: kabul edilen üst pencere kaynağı (ör. https://lumni.live). Geçersizse hiçbir şey kabul edilmez. */
  constructor(izinli: string) {
    let k = "";
    try {
      k = new URL(izinli).origin;
    } catch {
      k = "";
    }
    this.izinli = k === "null" ? "" : k;
  }

  baslat(yay: Yayinci): void {
    this.dinleyici = (e) => {
      if (!this.izinli || e.origin !== this.izinli || e.source !== window.parent) return;
      const d = e.data as { tipis?: unknown; olay?: unknown } | null;
      if (!d || d.tipis !== 1) return;
      const o = olayOku(d.olay);
      if (o) yay(o);
    };
    window.addEventListener("message", this.dinleyici);
    // Üst pencereye «hazırım»: yalnız gerçekten gömülüysek ve köken geçerliyse (geçersiz köken istisna fırlatır).
    if (window.parent !== window && this.izinli) {
      try {
        window.parent.postMessage({ tipis: 1, hazir: true }, this.izinli);
      } catch {
        /* geçersiz köken: dinlemeye devam, yalnız haber verilmez */
      }
    }
  }

  durdur(): void {
    if (this.dinleyici) window.removeEventListener("message", this.dinleyici);
    this.dinleyici = null;
  }
}
