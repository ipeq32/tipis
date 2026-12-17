import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Dunya } from "../cekirdek/dunya";
import { tohumlu } from "../cekirdek/rastgele";
import type { KaynakOlayi } from "../cekirdek/tipler";
import { LumniOkuyucu, type LumniHayvani, type LumniOkuma, type LumniOturumu } from "./lumniOturum";
import { SsnKaynak, bellekHafizasi, ssnKanali } from "./ssn";
import type { BaglantiDurumu } from "./tipler";

const KANAL = "0a0b0c0d-1111-4222-8333-444455556666";
const A = "aaaaaaaa-0000-4000-8000-000000000001";
const B = "bbbbbbbb-0000-4000-8000-000000000002";

function anahtarUret(kanal: string): string {
  const b = new Uint8Array(44);
  kanal.replace(/-/g, "").match(/../g)!.forEach((x, i) => (b[i] = parseInt(x, 16)));
  for (let i = 16; i < 44; i++) b[i] = (i * 37) % 256;
  return "lumni_ssn_" + btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

describe("bağlantı anahtarındaki kanal", () => {
  it("ilk 16 bayt kanal kimliğidir", () => {
    const a = anahtarUret(KANAL);
    expect(a).toMatch(/^lumni_ssn_[A-Za-z0-9_-]{59}$/);
    expect(ssnKanali(a)).toBe(KANAL);
    expect(ssnKanali("lumni_ssn_kisa")).toBeNull();
  });
});

// ------------------------------------------------------------------------------------------------ okuyucu

const OTURUM: LumniOturumu = { api: "https://api.lumni.live", apikey: "acik-anahtar-xyz", erisim: "erisim-1-abcdef", yenileme: "yen-1", bitis: 10_000 };
const cevap = (durum: number, govde: unknown) => new Response(JSON.stringify(govde), { status: durum });

describe("LumniOkuyucu", () => {
  it("bitişe yakınsa önce tazeler; yeni jeton saklanır ve istekte kullanılır", async () => {
    const istekler: { adres: string; yetki?: string; apikey?: string }[] = [];
    const kayitlar: (LumniOturumu | null)[] = [];
    const getir = (async (adres: string, i: RequestInit) => {
      const h = i.headers as Record<string, string>;
      istekler.push({ adres, yetki: h.authorization, apikey: h.apikey });
      if (adres.includes("/auth/v1/token")) return cevap(200, { access_token: "erisim-2-abcdef", refresh_token: "yen-2", expires_in: 3600 });
      return cevap(200, [{ kisi: A, tur: "kedi", evre: 3, solgun: false }]);
    }) as typeof fetch;
    const o = new LumniOkuyucu(OTURUM, (x) => kayitlar.push(x), getir, () => 9_950_000); // bitişe 50 sn
    const m = await o.hayvanlar(KANAL, [A]);
    expect(m?.get(A)).toEqual({ tur: "kedi", evre: 3, solgun: false });
    expect(istekler[0].adres).toBe("https://api.lumni.live/auth/v1/token?grant_type=refresh_token");
    expect(istekler[1]).toMatchObject({ adres: "https://api.lumni.live/rest/v1/rpc/kanal_hayvanlari_sohbet", yetki: "Bearer erisim-2-abcdef", apikey: "acik-anahtar-xyz" });
    expect(kayitlar[0]).toMatchObject({ erisim: "erisim-2-abcdef", yenileme: "yen-2", bitis: 9_950 + 3600 });
  });

  it("401 → bir kez tazeleyip yeniden dener", async () => {
    let n = 0;
    const getir = (async (adres: string) => {
      if (adres.includes("/auth/v1/token")) return cevap(200, { access_token: "erisim-2-abcdef", refresh_token: "yen-2", expires_at: 99_999 });
      return ++n === 1 ? cevap(401, {}) : cevap(200, [{ user_id: A }]);
    }) as typeof fetch;
    const r = await new LumniOkuyucu(OTURUM, () => {}, getir, () => 0).kanaldakiler(KANAL);
    expect(r).toEqual({ kisiler: new Set([A]), tam: false });
  });

  it("yenileme reddedilirse oturum düşer, dosyadan silinir, okuma durur", async () => {
    const kayitlar: (LumniOturumu | null)[] = [];
    let cagri = 0;
    const getir = (async (adres: string) => {
      cagri++;
      return adres.includes("/auth/v1/token") ? cevap(400, { error: "invalid_grant" }) : cevap(401, {});
    }) as typeof fetch;
    const o = new LumniOkuyucu(OTURUM, (x) => kayitlar.push(x), getir, () => 0);
    expect(await o.hayvanlar(KANAL, [A])).toBeNull();
    expect(o.olu).toBe(true);
    expect(kayitlar).toEqual([null]);
    const once = cagri;
    expect(await o.kanaldakiler(KANAL)).toBeNull();
    expect(cagri).toBe(once); // düşmüş oturumla istek atılmaz
  });

  it("yumurta, bilinmeyen tür ve kimliksiz kişi düşer; 100'lük parçalarla sorar", async () => {
    const govdeler: { p_kisiler: string[] }[] = [];
    const getir = (async (_a: string, i: RequestInit) => {
      govdeler.push(JSON.parse(String(i.body)));
      return cevap(200, [
        { kisi: A, tur: "panda", evre: 0, solgun: false },
        { kisi: B, tur: "ejderha", evre: 2, solgun: false },
      ]);
    }) as typeof fetch;
    const kisiler = Array.from({ length: 150 }, (_, i) => `cccccccc-0000-4000-8000-${String(i).padStart(12, "0")}`);
    const m = await new LumniOkuyucu(OTURUM, () => {}, getir, () => 0).hayvanlar(KANAL, [...kisiler, "ad:Ayşe"]);
    expect(m?.size).toBe(0);
    expect(govdeler.map((g) => g.p_kisiler.length)).toEqual([100, 50]);
  });

  it("çıkış: erişim jetonu eskiyse önce tazeler, sonra oturumu Lumni'de kapatır", async () => {
    const adresler: string[] = [];
    const getir = (async (adres: string, i: RequestInit) => {
      adresler.push(`${adres.replace("https://api.lumni.live", "")} ${(i.headers as Record<string, string>).authorization ?? ""}`);
      if (adres.includes("/auth/v1/token")) return cevap(200, { access_token: "erisim-2-abcdef", refresh_token: "yen-2", expires_in: 3600 });
      return new Response(null, { status: 204 });
    }) as typeof fetch;
    const o = new LumniOkuyucu(OTURUM, () => {}, getir, () => 20_000_000); // bitiş çoktan geçti
    await o.kapat();
    expect(adresler).toEqual(["/auth/v1/token?grant_type=refresh_token ", "/auth/v1/logout?scope=local Bearer erisim-2-abcdef"]);
    expect(o.olu).toBe(true);
  });

  it("boş liste: kanalı görebiliyorsa gerçekten boş, göremiyorsa «okunamadı»", async () => {
    for (const erisim of [true, false]) {
      const sorulan: string[] = [];
      const getir = (async (adres: string) => {
        sorulan.push(adres.split("/").at(-1)!);
        return cevap(200, adres.endsWith("my_channel_access") ? erisim : []);
      }) as typeof fetch;
      const r = await new LumniOkuyucu(OTURUM, () => {}, getir, () => 0).kanaldakiler(KANAL);
      expect(r).toEqual(erisim ? { kisiler: new Set(), tam: false } : null);
      expect(sorulan).toEqual(["channel_roster", "my_channel_access"]);
    }
  });

  it("200 satır: liste tam (eksik olabilir) işaretlenir", async () => {
    const getir = (async () => cevap(200, Array.from({ length: 200 }, (_, i) => ({ user_id: `u${i}` })))) as typeof fetch;
    expect((await new LumniOkuyucu(OTURUM, () => {}, getir, () => 0).kanaldakiler(KANAL))?.tam).toBe(true);
  });
});

// ------------------------------------------------------------------------------------------------ kaynak

class SahteOkuma implements LumniOkuma {
  olu = false;
  hayvan = new Map<string, LumniHayvani>();
  kanal: Set<string> | null = new Set();
  tam = false;
  sorulan: string[][] = [];
  cevapsiz = false;
  async hayvanlar(k: string[]) {
    this.sorulan.push(k);
    return this.olu || this.cevapsiz ? null : new Map([...this.hayvan].filter(([x]) => k.includes(x)));
  }
  async kanaldakiler() {
    return this.kanal ? { kisiler: new Set(this.kanal), tam: this.tam } : null;
  }
}

function kur(kimler: "herkes" | "sahipler") {
  let saat = 1_000_000;
  const okuma = new SahteOkuma();
  const olaylar: KaynakOlayi[] = [];
  const durumlar: BaglantiDurumu[] = [];
  const getir = (() => new Promise<Response>(() => {})) as typeof fetch; // sohbet sorgusu bekler; satırları elle veririz
  const k = new SsnKaynak(anahtarUret(KANAL), (d) => durumlar.push(d), bellekHafizasi(), "https://x", getir, { lumni: { okuyucu: okuma, kimler }, saat: () => saat });
  k.baslat((o) => olaylar.push(o));
  const ic = k as unknown as { satir(s: object): void; kanaliOku(): Promise<void>; hayvanlariYenile(): void; bagli: boolean };
  return {
    okuma, olaylar, durumlar, ic,
    soz: (kisi: string, metin: string, ad = "Ayşe") => ic.satir({ chatname: ad, chatmessage: metin, userid: kisi }),
    ilerle: (ms: number) => (saat += ms),
    bitir: () => k.durdur(),
  };
}

describe("SsnKaynak + Lumni oturumu", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("ilk söz cevaba dek bekler; Lumni hayvanı atanmışın yerine geçer, «!hayvan» ona işlemez", async () => {
    const t = kur("herkes");
    t.okuma.hayvan.set(A, { tur: "panda", evre: 4, solgun: true });
    t.soz(A, "selam");
    expect(t.olaylar).toEqual([]);
    await vi.advanceTimersByTimeAsync(300);
    expect(t.olaylar[0]).toEqual({ tip: "hayvan", bilgi: { kisi: A, tur: "panda", evre: 4, solgun: true } });
    expect(t.olaylar[1]).toMatchObject({ tip: "mesaj", kisi: A, metin: "selam" });
    t.soz(A, "!hayvan kedi");
    expect(t.olaylar.filter((o) => o.tip === "hayvan")).toHaveLength(1);
    expect(t.okuma.sorulan).toEqual([[A]]); // taze bilgi: yeniden sorulmaz
    t.bitir();
  });

  it("«herkes»: hayvanı olmayana atanmış hayvan; «sahipler»: hayvanı olmayanın hiçbir şeyi inmez", async () => {
    const h = kur("herkes");
    h.soz(B, "merhaba");
    await vi.advanceTimersByTimeAsync(300);
    expect(h.olaylar.map((o) => o.tip)).toEqual(["hayvan", "mesaj"]);
    h.bitir();

    const s = kur("sahipler");
    s.soz(B, "merhaba");
    s.ic.satir({ chatname: "Ayşe", hasDonation: "Çay ×2", userid: B });
    await vi.advanceTimersByTimeAsync(300);
    expect(s.olaylar).toEqual([]);
    s.bitir();
  });

  it("Lumni'de gizlenen hayvan: «sahipler»de sahneden kalkar, «herkes»te atanmışa döner", async () => {
    for (const kimler of ["sahipler", "herkes"] as const) {
      const t = kur(kimler);
      t.okuma.hayvan.set(A, { tur: "panda", evre: 3, solgun: false });
      t.soz(A, "selam");
      await vi.advanceTimersByTimeAsync(300);
      t.okuma.hayvan.delete(A);
      t.ilerle(6 * 60_000);
      t.ic.hayvanlariYenile();
      await vi.advanceTimersByTimeAsync(300);
      const son = t.olaylar.at(-1)!;
      if (kimler === "sahipler") expect(son).toEqual({ tip: "hayvansiz", kisi: A });
      else expect(son).toMatchObject({ tip: "hayvan", bilgi: { kisi: A, solgun: false } });
      t.bitir();
    }
  });

  it("kanalda görülen kişi art arda iki okumada yoksa ve iki dakikadır yazmadıysa ayrılır", async () => {
    const t = kur("herkes");
    t.okuma.hayvan.set(A, { tur: "kedi", evre: 2, solgun: false });
    t.soz(A, "selam");
    await vi.advanceTimersByTimeAsync(300);
    t.okuma.kanal = new Set([A]);
    await t.ic.kanaliOku();
    t.okuma.kanal = new Set();
    await t.ic.kanaliOku(); // bir kez yok: bekle
    t.ilerle(30_000);
    await t.ic.kanaliOku(); // iki kez yok ama yeni yazdı: bekle
    expect(t.olaylar.some((o) => o.tip === "ayrildi")).toBe(false);
    t.ilerle(2 * 60_000);
    await t.ic.kanaliOku();
    expect(t.olaylar.at(-1)).toEqual({ tip: "ayrildi", kisi: A });
    // Döner ve yazarsa hayvan bilgisi yeniden gelir.
    t.soz(A, "geri geldim");
    expect(t.olaylar.slice(-2).map((o) => o.tip)).toEqual(["hayvan", "mesaj"]);
    t.bitir();
  });

  it("listede hiç görünmeyen (misafir, gizli izleyen), okunamayan ya da dolu liste kimseyi çıkarmaz", async () => {
    const t = kur("herkes");
    t.soz(B, "selam");
    await vi.advanceTimersByTimeAsync(300);
    t.ilerle(10 * 60_000);
    for (let i = 0; i < 4; i++) await t.ic.kanaliOku(); // B hiç görülmedi
    t.okuma.kanal = new Set([B]);
    await t.ic.kanaliOku();
    t.okuma.kanal = null; // okunamadı
    await t.ic.kanaliOku();
    await t.ic.kanaliOku();
    t.okuma.kanal = new Set();
    t.okuma.tam = true; // 200'e dayandı
    await t.ic.kanaliOku();
    await t.ic.kanaliOku();
    expect(t.olaylar.some((o) => o.tip === "ayrildi")).toBe(false);
    t.bitir();
  });

  it("hayvan sorgusu başarısızsa satırlar bekletilmez; bir dakika sonra yeniden sorulur ve doğrusu iner", async () => {
    const t = kur("herkes");
    t.okuma.cevapsiz = true;
    t.soz(A, "bir");
    await vi.advanceTimersByTimeAsync(300);
    expect(t.olaylar.map((o) => o.tip)).toEqual(["hayvan", "mesaj"]); // atanmış hayvanla geçti
    t.soz(A, "iki");
    t.soz(B, "üç");
    expect(t.olaylar.filter((o) => o.tip === "mesaj")).toHaveLength(3); // bekletilmedi
    expect(t.okuma.sorulan).toHaveLength(1); // ara bitmeden yeniden sorulmadı
    t.okuma.cevapsiz = false;
    t.okuma.hayvan.set(A, { tur: "panda", evre: 4, solgun: false });
    t.ilerle(61_000);
    await vi.advanceTimersByTimeAsync(61_000);
    expect(t.okuma.sorulan.at(-1)?.sort()).toEqual([A, B].sort());
    expect(t.olaylar.at(-1)).toEqual({ tip: "hayvan", bilgi: { kisi: A, tur: "panda", evre: 4, solgun: false } });
    t.bitir();
  });

  it("oturum düşünce durum uyarısı; «herkes»te sohbet atanmış hayvanlarla sürer", async () => {
    const t = kur("herkes");
    t.ic.bagli = true;
    t.okuma.olu = true;
    t.soz(B, "selam");
    await vi.advanceTimersByTimeAsync(300);
    expect(t.olaylar.map((o) => o.tip)).toEqual(["hayvan", "mesaj"]);
    await t.ic.kanaliOku();
    expect(t.durumlar.at(-1)).toMatchObject({ tip: "bagli", uyari: expect.stringContaining("oturum") });
    t.bitir();
  });
});

describe("sahnede yayından çıkan", () => {
  it("ayrılan hayvan yürüyerek çıkar; kapışmadaysa önce kapışma biter; yeniden yazan kalır", () => {
    const d = new Dunya({ genislik: 12 }, tohumlu(5));
    for (const [kisi, ad] of [["a", "Ayşe"], ["b", "Mert"], ["c", "Can"]]) {
      d.olay({ tip: "hayvan", bilgi: { kisi, tur: "kedi", evre: 2, solgun: false } });
      d.olay({ tip: "mesaj", id: kisi, kisi, ad, metin: "selam", hedefKisi: null });
    }
    for (let i = 0; i < 300; i++) d.adim(1 / 30); // iniş bitsin
    d.olay({ tip: "mesaj", id: "k1", kisi: "a", ad: "Ayşe", metin: "!kapış @Mert", hedefKisi: null });
    d.olay({ tip: "mesaj", id: "k2", kisi: "b", ad: "Mert", metin: "!kabul", hedefKisi: null });
    d.olay({ tip: "ayrildi", kisi: "a" });
    d.olay({ tip: "ayrildi", kisi: "c" });
    expect(d.kapismalar).toHaveLength(1); // kapışma gerçekten kuruldu
    let kapismadaGitti = false;
    for (let i = 0; i < 30 * 40 && d.kapismalar.length; i++) {
      d.adim(1 / 30);
      if (d.hayvanlar.get("a")?.durum === "gidiyor") kapismadaGitti = true;
    }
    expect(d.kapismalar).toHaveLength(0);
    expect(kapismadaGitti).toBe(false); // kapışma sürerken çıkmadı
    for (let i = 0; i < 30 * 40 && (d.hayvanlar.has("a") || d.hayvanlar.has("c")); i++) d.adim(1 / 30);
    expect(d.hayvanlar.has("a")).toBe(false); // kapışma bitince o da çıktı
    expect(d.hayvanlar.has("c")).toBe(false);
    d.olay({ tip: "ayrildi", kisi: "b" });
    d.olay({ tip: "mesaj", id: "m", kisi: "b", ad: "Mert", metin: "buradayım", hedefKisi: null });
    for (let i = 0; i < 30 * 5; i++) d.adim(1 / 30);
    expect(d.hayvanlar.get("b")?.durum).not.toBe("gidiyor");
  });
});
