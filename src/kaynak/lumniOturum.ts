// Lumni oturumuyla YALNIZ OKUMA: kişilerin bu kanaldaki hayvanı ve kanalda şu an kimin olduğu.
//
// Oturumu kişi kendisi açar: Tıpış'ın içinde Lumni'nin kendi sayfası açılır, kişi orada hesabıyla girer ya da misafir
// kalır (electron/lumni-giris.cjs). Tıpış o oturumla yalnız şunları yapar:
//   - kanal_hayvanlari_sohbet(p_kanal, p_kisiler): kişinin Lumni'de yumurtadan çıkardığı hayvan (tür, evre, solgun).
//     Lumni hayvanını sohbette gizleyen, kanaldan yasaklanan, okuyanla engeli olan kişi bu listede yoktur.
//   - channel_roster(p_channel): kanalda son 90 saniyede görünen üyeler (yayından çıkanı anlamak için). Erişim yoksa
//     hata değil boş liste döner: liste boşsa my_channel_access(p_channel) ile erişim sorulur (yoksa «okunamadı»).
//   - oturum tazeleme (auth/v1/token) ve «oturumu kapat» (auth/v1/logout).
// Lumni'ye hiçbir şey yazmaz, kanala izleyici olarak girmez (nabız yollamaz). Sunucu adresi ve açık anahtar giriş
// penceresinde Lumni sayfasının kendi isteğinden okunur; depoda Lumni'ye özgü bir anahtar yoktur.
//
// Kanal kimliği bağlantı anahtarının içindedir (lumni_ssn_ + base64url(kanal 16 bayt ‖ sürüm ‖ imza)): bkz. ssnKanali.

import { evreMi, turMu, type Evre, type Tur } from "../cekirdek/tipler";

export interface LumniOturumu {
  /** Lumni'nin veri sunucusu (ör. https://api.lumni.live). */
  api: string;
  /** Lumni sayfasının kullandığı açık (yayımlanmış) anahtar. */
  apikey: string;
  erisim: string;
  yenileme: string;
  /** Erişim jetonunun bitişi (Unix saniye). */
  bitis: number;
  /** Ayarlarda görünen ad (misafirde boş). */
  ad?: string | null;
  misafir?: boolean;
}

export interface LumniHayvani {
  tur: Tur;
  evre: Evre;
  solgun: boolean;
}

/** SsnKaynak'ın kullandığı okuma yüzü, bir kanala bağlı (testlerde sahtesi verilir). */
export interface LumniOkuma {
  /** Oturum düştü (tazelenemedi ya da kapatıldı): yeniden oturum açılana dek okuma yok. */
  readonly olu: boolean;
  /** Kişilerin hayvanı; okunamazsa null. Hayvanı olmayan (ya da gizleyen) kişi haritada yoktur. */
  hayvanlar(kisiler: string[]): Promise<Map<string, LumniHayvani> | null>;
  /** Kanalda şu an görünen üyeler; okunamazsa null. «tam»: liste sınıra dayandı (eksik olabilir). */
  kanaldakiler(): Promise<{ kisiler: Set<string>; tam: boolean } | null>;
}

/** Tıpış'ın konuşmayı kabul ettiği Lumni sunucuları (yerel sahte sunucu yalnız deneme için). */
export const LUMNI_API_BICIMI = /^https:\/\/([a-z0-9-]+\.)*lumni\.live$|^http:\/\/127\.0\.0\.1:\d+$/;
const KISI_BICIMI = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Lumni kişi kimliği mi (SSN satırındaki userid). «ad:…» gibi kimliksiz kişiler sorulmaz. */
export const lumniKisisiMi = (k: string): boolean => KISI_BICIMI.test(k);

const PARCA = 100; // kanal_hayvanlari bir çağrıda en çok 100 kişiye bakar
const ROSTER_SINIRI = 200;
const ZAMAN_ASIMI_MS = 15000;
const ONCEDEN_TAZELE_SN = 120;

class OturumDustu extends Error {}

/** Oturum biçimi doğru mu (dosyadan ya da giriş penceresinden gelen). */
export function oturumGecerliMi(o: unknown): o is LumniOturumu {
  if (!o || typeof o !== "object") return false;
  const x = o as Record<string, unknown>;
  return (
    typeof x.api === "string" && LUMNI_API_BICIMI.test(x.api) &&
    typeof x.apikey === "string" && x.apikey.length > 10 && x.apikey.length < 2000 &&
    typeof x.erisim === "string" && x.erisim.length > 10 &&
    typeof x.yenileme === "string" && x.yenileme.length > 4 &&
    typeof x.bitis === "number" && Number.isFinite(x.bitis)
  );
}

/** Okuyucuyu bir kanala bağla (SsnKaynak'a verilen yüz). */
export function kanalaBagla(o: LumniOkuyucu, kanal: string): LumniOkuma {
  return {
    get olu() {
      return o.olu;
    },
    hayvanlar: (k) => o.hayvanlar(kanal, k),
    kanaldakiler: () => o.kanaldakiler(kanal),
  };
}

/**
 * Bir oturumun TEK okuyucusu: jetonu yalnız o tazeler (yenileme jetonu her tazelemede değişir; aynı oturumla iki okuyucu
 * olsaydı biri eskisini kullanıp oturumu düşürebilirdi). Merkez yeniden başlasa da okuyucu korunur.
 */
export class LumniOkuyucu {
  private oturum: LumniOturumu;
  private tazeleniyor: Promise<void> | null = null;
  private _olu = false;

  constructor(
    oturum: LumniOturumu,
    /** Tazelenen oturumu sakla; null: oturum düştü (dosyadan sil). */
    private readonly kaydet: (o: LumniOturumu | null) => void = () => {},
    private readonly getir: typeof fetch = (...a) => fetch(...a),
    private readonly saat: () => number = () => Date.now(),
  ) {
    if (!oturumGecerliMi(oturum)) throw new Error("Lumni oturumu bozuk");
    this.oturum = { ...oturum };
  }

  get olu(): boolean {
    return this._olu;
  }

  async hayvanlar(kanal: string, kisiler: string[]): Promise<Map<string, LumniHayvani> | null> {
    const sorulacak = [...new Set(kisiler.filter(lumniKisisiMi))];
    const sonuc = new Map<string, LumniHayvani>();
    try {
      for (let i = 0; i < sorulacak.length; i += PARCA) {
        const satirlar = await this.rpc("kanal_hayvanlari_sohbet", { p_kanal: kanal, p_kisiler: sorulacak.slice(i, i + PARCA) });
        if (!Array.isArray(satirlar)) return null;
        for (const s of satirlar) {
          if (!s || typeof s !== "object") continue;
          const { kisi, tur, evre, solgun } = s as Record<string, unknown>;
          if (typeof kisi !== "string" || !turMu(tur) || !evreMi(evre)) continue; // yumurta (evre 0) ve bilinmeyen tür düşer
          sonuc.set(kisi.toLowerCase(), { tur, evre, solgun: solgun === true });
        }
      }
      return sonuc;
    } catch {
      return null;
    }
  }

  async kanaldakiler(kanal: string): Promise<{ kisiler: Set<string>; tam: boolean } | null> {
    try {
      const satirlar = await this.rpc("channel_roster", { p_channel: kanal, p_limit: ROSTER_SINIRI });
      if (!Array.isArray(satirlar)) return null;
      // Boş liste iki anlama gelir: kanalda kimse yok ya da bu oturum kanalı artık göremiyor (ör. kanal misafirlere
      // kapandı). İkincisinde herkes «çıktı» sayılmasın.
      if (satirlar.length === 0 && (await this.rpc("my_channel_access", { p_channel: kanal })) !== true) return null;
      const kisiler = new Set<string>();
      for (const s of satirlar) {
        const id = s && typeof s === "object" ? (s as Record<string, unknown>).user_id : null;
        if (typeof id === "string") kisiler.add(id.toLowerCase());
      }
      return { kisiler, tam: satirlar.length >= ROSTER_SINIRI };
    } catch {
      return null;
    }
  }

  /** Oturumu Lumni'de de kapat (bu oturumun yenileme jetonu geçersiz olur). Hata yutulur. */
  async kapat(): Promise<void> {
    try {
      // Süresi dolmuş erişim jetonuyla çıkış reddedilir ve oturum Lumni'de açık kalırdı: önce tazele.
      if (this.oturum.bitis - this.saat() / 1000 < ONCEDEN_TAZELE_SN) await this.tazele();
      let c = await this.istek(`${this.oturum.api}/auth/v1/logout?scope=local`, { authorization: `Bearer ${this.oturum.erisim}` }, "{}");
      if (c.status === 401) {
        await this.tazele();
        c = await this.istek(`${this.oturum.api}/auth/v1/logout?scope=local`, { authorization: `Bearer ${this.oturum.erisim}` }, "{}");
      }
    } catch {}
    this._olu = true;
  }

  /** Giriş penceresinden gelen oturumu hemen tazele: Tıpış jetonun tek sahibi olur ve oturumun çalıştığı görülür. */
  async dogrula(): Promise<LumniOturumu> {
    await this.tazele();
    return { ...this.oturum };
  }

  private async rpc(ad: string, govde: object, ikinci = false): Promise<unknown> {
    if (this._olu) throw new OturumDustu();
    if (this.oturum.bitis - this.saat() / 1000 < ONCEDEN_TAZELE_SN) await this.tazele();
    const c = await this.istek(`${this.oturum.api}/rest/v1/rpc/${ad}`, { authorization: `Bearer ${this.oturum.erisim}` }, JSON.stringify(govde));
    if (c.status === 401 && !ikinci) {
      await this.tazele();
      return this.rpc(ad, govde, true);
    }
    if (!c.ok) throw new Error(`HTTP ${c.status}`);
    return c.json();
  }

  private tazele(): Promise<void> {
    this.tazeleniyor ??= (async () => {
      const c = await this.istek(`${this.oturum.api}/auth/v1/token?grant_type=refresh_token`, {}, JSON.stringify({ refresh_token: this.oturum.yenileme }));
      if (c.status === 400 || c.status === 401 || c.status === 403) {
        // Yenileme jetonu geçersiz: oturum Lumni'de kapanmış ya da başka yerde kullanılmış. Yeniden oturum açılmalı.
        this._olu = true;
        this.kaydet(null);
        throw new OturumDustu();
      }
      if (!c.ok) throw new Error(`HTTP ${c.status}`);
      const j = (await c.json()) as Record<string, unknown>;
      const erisim = j.access_token;
      const yenileme = j.refresh_token;
      // Bitiş cihazın saatiyle: ömür (expires_in) + şimdi. Sunucunun expires_at'ı saati ileri/geri cihazda her istekte
      // tazelemeye yol açardı.
      const simdi = Math.floor(this.saat() / 1000);
      const bitis = typeof j.expires_in === "number" ? simdi + j.expires_in : typeof j.expires_at === "number" ? j.expires_at : NaN;
      if (typeof erisim !== "string" || typeof yenileme !== "string" || !Number.isFinite(bitis)) throw new Error("tazeleme cevabı bozuk");
      this.oturum = { ...this.oturum, erisim, yenileme, bitis };
      this.kaydet({ ...this.oturum });
    })().finally(() => {
      this.tazeleniyor = null;
    });
    return this.tazeleniyor;
  }

  private async istek(adres: string, basliklar: Record<string, string>, govde: string): Promise<Response> {
    const k = new AbortController();
    const z = setTimeout(() => k.abort(), ZAMAN_ASIMI_MS);
    try {
      return await this.getir(adres, {
        method: "POST",
        cache: "no-store",
        credentials: "omit",
        redirect: "error",
        signal: k.signal,
        headers: { apikey: this.oturum.apikey, "content-type": "application/json", accept: "application/json", ...basliklar },
        body: govde,
      });
    } finally {
      clearTimeout(z);
    }
  }
}
