// Lumni kaynağı: Lumni web'in sohbet okuma yolunun aynısı. Lumni'de değişiklik gerektirmez.
//   Oturum: kişinin kendi oturumu (masaüstünde «Lumni'ye bağlan» penceresinden: üye ya da misafir). Yoksa (yalnız web
//           derlemesi, ayar verilmişse) anonim oturum denenir; Lumni bot denetimi açıksa bu yol kapalıdır.
//   Kanal:  channels tablosundan ada göre kimlik.
//   Canlı:  özel yayın konusu `channelflow:<kanal>` — satır yükleri, «gizlendi», «duzenlendi», «hayvan»/«isaret» dürtüleri.
//   Geçmiş: read_channel_events (son 20 dakikada konuşanların hayvanları sahneye balonsuz yerleşir).
//   Hayvan: kanal_hayvanlari_sohbet (sahibi «sohbette göster»i kapattıysa dönmez → sahneden kalkar).
//
// KESİN KURALLAR: Lumni'ye HİÇBİR ŞEY yazılmaz (mesaj, varlık atışı, beğeni yok — izleyici sayısı sahte şişmez);
// sohbet metni diske yazılmaz. Tarayıcıda ve Node'da (Electron ana süreci) aynı kod çalışır.

import { createClient, isAuthRetryableFetchError, type RealtimeChannel, type Session, type SupabaseClient } from "@supabase/supabase-js";
import { evreMi, turMu, type KaynakOlayi } from "../cekirdek/tipler";
import type { BaglantiDurumu, Kaynak, Yayinci } from "./tipler";

const GECMIS_DK = 20;
const HAYVAN_TAZELE_MS = 10 * 60 * 1000;
const HAYVANSIZ_MS = 5 * 60 * 1000;
const YAZAR_SINIRI = 600;

type Satir = Record<string, unknown>;
const dizge = (v: unknown): string | null => (typeof v === "string" ? v : null);
const kimlik = (v: unknown): string | null => (typeof v === "number" || typeof v === "string" ? String(v) : null);

export interface LumniOturumu {
  erisim: string;
  yenileme: string;
}

export interface LumniBaglanti {
  url: string;
  anahtar: string;
  /** Kişinin oturumu. Verilmezse anonim oturum denenir. */
  oturum?: LumniOturumu | null;
  /** Oturum yenilenince (ya da düşünce: null) haber verir; masaüstü şifreleyip saklar. */
  oturumDegisti?: (o: LumniOturumu | null) => void;
}

/** Web derlemesi için isteğe bağlı ayar (.env, depoya girmez). Node'da import.meta.env yoktur. */
export function lumniAyari(): LumniBaglanti | null {
  const env = ((import.meta as { env?: Record<string, string | undefined> }).env ?? {}) as Record<string, string | undefined>;
  const url = env.VITE_LUMNI_SUPABASE_URL;
  const anahtar = env.VITE_LUMNI_SUPABASE_ANON_KEY;
  return url && anahtar ? { url, anahtar } : null;
}

/** Bir channelflow yükünü (ya da geçmiş satırını) olaya çevirir. Saf: test edilir. */
export function satirOku(s: Satir, yazarlar: ReadonlyMap<string, string>, gecmis = false): KaynakOlayi | null {
  const id = kimlik(s.id);
  const kisi = dizge(s.user_id);
  const ad = dizge(s.display_name) ?? "";
  if (!id || !kisi) return null;
  switch (s.type) {
    case "message": {
      const metin = dizge(s.content)?.trim();
      if (!metin) return null;
      const anilan = Array.isArray(s.anilanlar) ? dizge(s.anilanlar[0]) : null;
      const cevap = kimlik(s.reply_to_id);
      const hedef = dizge(s.mention_user_id) ?? (cevap ? yazarlar.get(cevap) ?? null : null) ?? anilan;
      return { tip: "mesaj", id, kisi, ad, metin, hedefKisi: hedef && hedef !== kisi ? hedef : null, gecmis };
    }
    case "cheers":
      return gecmis ? null : { tip: "ikram", kisi, ad, adet: Math.max(1, Number(s.adet) || 1) };
    case "hayvan_catladi":
      return gecmis ? null : { tip: "catladi", kisi, ad };
    case "hayvan_buyudu":
      return gecmis ? null : { tip: "buyudu", kisi, ad };
  }
  return null;
}

/**
 * Kişinin yazdığı kanal: adres çubuğundaki ad («cay-kosesi»), tam bağlantı («https://lumni.live/cay-kosesi»,
 * «…?room=ic-ad») ya da iç ad. Çözülecek aday adı döndürür (küçük harf, boşluksuz).
 */
export function kanalAdiniAyikla(girdi: string): string {
  let s = girdi.trim();
  try {
    if (/^https?:\/\//i.test(s)) {
      const u = new URL(s);
      s = u.searchParams.get("room") ?? u.pathname.split("/").filter(Boolean).pop() ?? "";
    }
  } catch {
    /* bağlantı değil */
  }
  return s.replace(/^[@/]+/, "").replace(/[?#].*$/, "").trim();
}

/** «hayvan»/«isaret» dürtüsü: yük yalnız kimlik ({ v, kisi }). Kişinin hayvanı yeniden sorulmalı. */
export function durtuKisisi(olay: string, yuk: Satir): string | null {
  if (olay !== "hayvan" && olay !== "isaret") return null;
  return dizge(yuk.kisi);
}

export class LumniKaynak implements Kaynak {
  private sb: SupabaseClient | null = null;
  private kanal: RealtimeChannel | null = null;
  private kanalId = "";
  private yay: Yayinci | null = null;
  private yazarlar = new Map<string, string>();
  /** Kişi → son sorgu zamanı; eksi işaretli: hayvansız bulundu. */
  private hayvanSorgusu = new Map<string, number>();
  /** Sahnede hayvanı olduğu bilinen kişiler (gizlenince «hayvansiz» gönderilsin diye). */
  private hayvanli = new Set<string>();
  private bekleyen = new Set<string>();
  private sorguZamani: ReturnType<typeof setTimeout> | null = null;
  private sorguda = false;
  private gecmisOkundu = false;
  private durdu = false;
  private yetkiAboneligi: { unsubscribe(): void } | null = null;
  /** Kişinin kendi engellediği kişiler: canlı satırları düşer (Lumni web de akışı böyle süzer; geçmişi sunucu süzer). */
  private engelli = new Set<string>();
  private engelZamani: ReturnType<typeof setInterval> | null = null;
  /** Geçici hatada (çevrimdışı, sunucu 5xx) bağlanma yeniden denenir; aralık açılır. */
  private denemeZamani: ReturnType<typeof setTimeout> | null = null;
  private deneme = 0;
  private sorguBekleme = 5000;

  constructor(
    private readonly kanalAdi: string,
    private readonly bildir: (d: BaglantiDurumu) => void = () => {},
    private readonly baglanti: LumniBaglanti | null = lumniAyari(),
  ) {}

  async baslat(yay: Yayinci): Promise<void> {
    this.yay = yay;
    await this.baglan();
  }

  /** Geçici bir hatadan sonra bağlanmayı yeniden dene (2, 4, 8 … 60 sn). Kayıtlı giriş silinmez. */
  private yenidenDene(neden: string): void {
    if (this.durdu) return;
    this.yetkiAboneligi?.unsubscribe();
    this.yetkiAboneligi = null;
    void this.sb?.auth.stopAutoRefresh();
    this.sb = null;
    const sn = Math.min(60, 2 ** Math.min(6, ++this.deneme));
    this.bildir({ tip: "hata", neden: `${neden} ${sn} sn sonra yeniden denenecek.` });
    this.denemeZamani = setTimeout(() => {
      this.denemeZamani = null;
      void this.baglan();
    }, sn * 1000);
  }

  private async baglan(): Promise<void> {
    if (this.durdu) return;
    const b = this.baglanti;
    if (!b) {
      this.bildir({ tip: "hata", neden: "Lumni'ye bağlı değil: masaüstü uygulamasında «Lumni'ye bağlan»." });
      return;
    }
    this.bildir({ tip: "baglaniyor" });
    const sb = createClient(b.url, b.anahtar, {
      auth: { persistSession: false, autoRefreshToken: true, detectSessionInUrl: false },
    });
    this.sb = sb;

    // Oturum değişimini setSession'DAN ÖNCE dinle: süresi dolmuş anahtarla setSession yenileme anahtarını harcar ve yenisini
    // üretir; kaydedilmezse sonraki açılış harcanmış anahtarı yollar ve Supabase oturumu kapatabilir.
    const { data: dinleme } = sb.auth.onAuthStateChange((olay, oturum: Session | null) => {
      if (this.durdu) return;
      if ((olay === "TOKEN_REFRESHED" || olay === "SIGNED_IN") && oturum) {
        b.oturumDegisti?.({ erisim: oturum.access_token, yenileme: oturum.refresh_token });
      }
      if (olay === "SIGNED_OUT") {
        b.oturumDegisti?.(null);
        this.hata("Lumni oturumu kapandı: yeniden bağlan.");
      }
    });
    this.yetkiAboneligi = dinleme.subscription;

    if (b.oturum) {
      const { data, error } = await sb.auth.setSession({ access_token: b.oturum.erisim, refresh_token: b.oturum.yenileme });
      if (this.durdu) return;
      if (error && isAuthRetryableFetchError(error)) return this.yenidenDene("Lumni'ye ulaşılamadı (ağ ya da sunucu).");
      if (error || !data.session) {
        // Kalıcı: oturum gerçekten geçersiz (iptal edilmiş, süresi dolmuş yenileme anahtarı).
        b.oturumDegisti?.(null);
        return this.hata("Lumni oturumu geçersiz ya da süresi dolmuş: yeniden bağlan.");
      }
      b.oturumDegisti?.({ erisim: data.session.access_token, yenileme: data.session.refresh_token });
    } else {
      const { error } = await sb.auth.signInAnonymously();
      if (error && isAuthRetryableFetchError(error)) return this.yenidenDene("Lumni'ye ulaşılamadı (ağ ya da sunucu).");
      if (error) {
        const bot = /captcha/i.test(error.message);
        return this.hata(
          bot
            ? "Lumni misafir girişini bot denetimine bağlamış: masaüstü uygulamasında «Lumni'ye bağlan» ile gir."
            : `Lumni'ye misafir girişi olmadı: ${error.message}`,
        );
      }
    }
    await sb.realtime.setAuth();
    if (this.durdu) return;
    await this.engelleriOku();
    if (this.durdu) return;
    this.engelZamani ??= setInterval(() => void this.engelleriOku(), 5 * 60 * 1000);

    // Adres çubuğundaki ad iç adla aynı değil (Lumni: «adres adı»): önce adres adı çözülür, olmazsa iç ad denenir.
    const aday = kanalAdiniAyikla(this.kanalAdi);
    const { data: cozum } = await sb.rpc("kanal_adresi_coz", { p_adres: aday });
    const cozulen = (Array.isArray(cozum) ? cozum[0] : cozum) as { ad?: unknown } | null;
    const icAd = typeof cozulen?.ad === "string" && cozulen.ad ? cozulen.ad : aday;
    if (this.durdu) return;

    const { data: k, error: kh } = await sb.from("channels").select("id, name, title").eq("name", icAd).maybeSingle();
    if (this.durdu) return;
    if (kh) return this.yenidenDene(`Kanal okunamadı (${kh.message}).`);
    if (!k) return this.hata(`«${this.kanalAdi}» adında bir Lumni kanalı bulunamadı.`);
    this.deneme = 0;
    this.kanalId = String((k as Satir).id);
    const kanalAdi = String((k as Satir).title ?? (k as Satir).name ?? this.kanalAdi);

    this.kanal = sb
      .channel(`channelflow:${this.kanalId}`, { config: { private: true } })
      .on("broadcast", { event: "*" }, (m) => this.akis(m.event, (m.payload ?? m) as Satir))
      .subscribe((durum) => {
        if (durum === "SUBSCRIBED") {
          this.bildir({ tip: "bagli", kanalAdi });
          // Geçmiş yalnız ilk bağlanışta: yeniden bağlanmada sahnede olanlar zaten yerinde.
          if (!this.gecmisOkundu) {
            this.gecmisOkundu = true;
            void this.gecmisOku();
          }
        } else if (durum === "CHANNEL_ERROR") {
          this.bildir({ tip: "hata", neden: "Kanalın canlı akışına girilemedi (kanal kapalı ya da erişim yok)." });
        }
      });
  }

  durdur(): void {
    this.durdu = true;
    if (this.denemeZamani) clearTimeout(this.denemeZamani);
    this.denemeZamani = null;
    if (this.engelZamani) clearInterval(this.engelZamani);
    this.engelZamani = null;
    if (this.sorguZamani) clearTimeout(this.sorguZamani);
    this.sorguZamani = null;
    this.yetkiAboneligi?.unsubscribe();
    // Node'da yenileme saati hep çalışır: durdurulan istemci anahtarı bir daha yenilemesin (yeni istemciyle yarışmasın).
    void this.sb?.auth.stopAutoRefresh();
    if (this.kanal && this.sb) void this.sb.removeChannel(this.kanal);
    this.kanal = null;
    this.yay = null;
  }

  private hata(neden: string): void {
    this.bildir({ tip: "hata", neden });
  }

  private async engelleriOku(): Promise<void> {
    if (!this.sb) return;
    const { data, error } = await this.sb.rpc("my_blocks");
    if (error || !Array.isArray(data)) return; // misafirin listesi yok; hata: eski liste kalır
    const yeni = new Set<string>();
    for (const r of data as Satir[]) {
      const k = dizge(r.user_id) ?? dizge(r.blocked_id);
      if (k) yeni.add(k);
    }
    for (const k of yeni) if (!this.engelli.has(k) && this.hayvanli.delete(k)) this.yay?.({ tip: "hayvansiz", kisi: k });
    this.engelli = yeni;
  }

  private gonder(o: KaynakOlayi | null): void {
    if (!o || !this.yay || this.durdu) return;
    if ("kisi" in o && this.engelli.has(o.kisi)) return; // kendi engellediğin kişi sahneye inmez
    if (o.tip === "mesaj" && o.hedefKisi && this.engelli.has(o.hedefKisi)) o = { ...o, hedefKisi: null };
    if (o.tip === "mesaj") {
      this.yazarlar.set(o.id, o.kisi);
      if (this.yazarlar.size > YAZAR_SINIRI) this.yazarlar.delete(this.yazarlar.keys().next().value as string);
    }
    this.yay(o);
    if (o.tip === "mesaj" || o.tip === "ikram") this.hayvanIste(o.kisi, false);
    // Yeni çatlayan/büyüyen hayvan: kişi az önce «hayvansız» bulunmuş olabilir → zorla sor.
    if (o.tip === "catladi" || o.tip === "buyudu") this.hayvanIste(o.kisi, true);
  }

  private akis(olay: string, yuk: Satir): void {
    if (this.durdu) return;
    if (olay === "gizlendi") {
      const id = kimlik(yuk.id);
      if (id) this.yay?.({ tip: "sil", id });
      return;
    }
    if (olay === "duzenlendi") {
      const id = kimlik(yuk.id);
      const metin = dizge(yuk.content);
      if (id && metin) this.yay?.({ tip: "duzenle", id, metin });
      return;
    }
    const durtu = durtuKisisi(olay, yuk);
    if (durtu) {
      if (!this.engelli.has(durtu)) this.hayvanIste(durtu, true);
      return;
    }
    this.gonder(satirOku(yuk, this.yazarlar));
  }

  private async gecmisOku(): Promise<void> {
    if (!this.sb) return;
    const { data, error } = await this.sb.rpc("read_channel_events", { p_channel_id: this.kanalId, p_limit: 40 });
    if (error || !Array.isArray(data) || this.durdu) return;
    const sinir = Date.now() - GECMIS_DK * 60 * 1000;
    for (const s of (data as Satir[]).slice().reverse()) {
      const zaman = Date.parse(dizge(s.created_at) ?? "");
      if (!(zaman >= sinir)) continue;
      this.gonder(satirOku(s, this.yazarlar, true));
    }
  }

  /** Kişinin hayvanını sor (toplu, 400 ms bekleyerek). Hayvansız bilinen kişi 5 dk sorulmaz; zorla her zaman sorar. */
  private hayvanIste(kisi: string, zorla: boolean): void {
    const son = this.hayvanSorgusu.get(kisi);
    const simdi = Date.now();
    if (!zorla && son !== undefined && simdi - Math.abs(son) < (son < 0 ? HAYVANSIZ_MS : HAYVAN_TAZELE_MS)) return;
    this.bekleyen.add(kisi);
    this.sorguPlanla();
  }

  private sorguPlanla(): void {
    if (this.sorguZamani || this.sorguda || this.durdu || !this.bekleyen.size) return;
    this.sorguZamani = setTimeout(() => {
      this.sorguZamani = null;
      void this.hayvanlariSor();
    }, 400);
  }

  private async hayvanlariSor(): Promise<void> {
    const kisiler = [...this.bekleyen].slice(0, 100);
    if (!this.sb || !kisiler.length || this.durdu) return;
    for (const k of kisiler) this.bekleyen.delete(k);
    this.sorguda = true;
    const { data, error } = await this.sb.rpc("kanal_hayvanlari_sohbet", { p_kanal: this.kanalId, p_kisiler: kisiler });
    this.sorguda = false;
    if (this.durdu) return;
    if (error || !Array.isArray(data)) {
      // Ağ hatası: kimse «hayvansız» sayılmaz, toplu sorgu birazdan yeniden denenir.
      for (const k of kisiler) this.bekleyen.add(k);
      this.sorguZamani = setTimeout(() => {
        this.sorguZamani = null;
        void this.hayvanlariSor();
      }, this.sorguBekleme);
      this.sorguBekleme = Math.min(60_000, this.sorguBekleme * 2);
      return;
    }
    this.sorguBekleme = 5000;
    const simdi = Date.now();
    const bulunan = new Set<string>();
    for (const r of data as Satir[]) {
      const kisi = dizge(r.kisi);
      if (!kisi || !turMu(r.tur) || !evreMi(r.evre)) continue;
      bulunan.add(kisi);
      this.hayvanSorgusu.set(kisi, simdi);
      this.hayvanli.add(kisi);
      this.yay?.({ tip: "hayvan", bilgi: { kisi, tur: r.tur, evre: r.evre, solgun: r.solgun === true } });
    }
    for (const k of kisiler) {
      if (bulunan.has(k)) continue;
      this.hayvanSorgusu.set(k, -simdi);
      // Az önce hayvanı vardı, artık yok (gizledi, vedalaştı): sahneden hemen kalksın.
      if (this.hayvanli.delete(k)) this.yay?.({ tip: "hayvansiz", kisi: k });
    }
    this.sorguPlanla();
  }
}
