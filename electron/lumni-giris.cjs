// «Lumni'de oturum aç» penceresi: üstte Tıpış'ın küçük bilgi şeridi, altında Lumni'nin KENDİ sayfası (app.lumni.live).
// Kişi orada hesabıyla girer ya da misafir kalır; şifre, kod, bot denetimi Lumni'nin sayfasında kalır, Tıpış hiçbirini
// görmez. Tıpış yalnız şunları alır:
//   - Lumni sayfasının kendi veri isteklerinden sunucu kökü ve açık anahtar (apikey başlığı; yayımlanmış, gizli değil),
//   - sayfanın tarayıcı deposundaki oturum (…-auth-token): erişim ve yenileme jetonu.
// Oturum alınınca pencere kapanır ve geçici depo silinir: jetonun tek sahibi Tıpış olur (sayfa da tazeleseydi Lumni
// eski jetonu yeniden kullanılmış sayıp oturumu kapatabilirdi). Depo kalıcı değil (persist: yok); her açılış temiz.

const { BaseWindow, WebContentsView, ipcMain, session } = require("electron");
const crypto = require("node:crypto");
const path = require("node:path");

let UST = 140; // bilgi şeridinin yüksekliği (px); şerit sayfası kendi yüksekliğini bildirir (yazı tipi sisteme göre değişir)

/** Lumni sayfasındaki depodan oturumları okuyan betik (sayfanın betiklerinden ayrı, yalıtılmış dünyada çalışır). */
const DEPO_BETIGI = `(() => {
  const o = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.endsWith("-auth-token")) o.push(localStorage.getItem(k));
  }
  return o;
})()`;

function oturumuAyikla(ham) {
  let j;
  try {
    j = JSON.parse(ham);
  } catch {
    return null;
  }
  if (!j || typeof j.access_token !== "string" || typeof j.refresh_token !== "string") return null;
  const k = j.user ?? {};
  const meta = k.user_metadata ?? {};
  const misafir = k.is_anonymous === true;
  const eposta = typeof k.email === "string" && k.email.includes("@") ? k.email.replace(/^(.).*?(@.*)$/, "$1•••$2") : null;
  const ad = misafir ? null : String(meta.display_name || meta.full_name || meta.name || meta.user_name || eposta || "Lumni hesabı").slice(0, 60);
  return { erisim: j.access_token, yenileme: j.refresh_token, bitis: Number(j.expires_at) || 0, misafir, ad };
}

/**
 * Pencereyi aç. Kişi girince (ya da misafir olarak bağlanınca) `bitti(oturum)`, vazgeçince `bitti(null)` bir kez çağrılır.
 * @param {{ web: string, apiIzinli: (origin: string) => boolean, bitti: (o: object|null) => void }} a
 */
function lumniGirisAc({ web, apiIzinli, bitti }) {
  const webKoku = new URL(web).origin;
  const ses = session.fromPartition(`lumni-giris-${crypto.randomUUID()}`); // persist: yok → yalnız bellekte
  // Google gibi sağlayıcılar gömülü tarayıcıyı ayırt ediyor: kimlik satırında Electron ve Tıpış adı geçmesin.
  ses.setUserAgent(ses.getUserAgent().replace(/\s(Electron|Tipis|tipis)\/\S+/g, ""));
  ses.setPermissionRequestHandler((_wc, _izin, cb) => cb(false));
  ses.setPermissionCheckHandler(() => false);
  ses.on("will-download", (e) => e.preventDefault());

  let api = null;
  let apikey = null;
  ses.webRequest.onBeforeSendHeaders({ urls: ["<all_urls>"] }, (d, cb) => {
    try {
      const u = new URL(d.url);
      // Yalnız Lumni sayfasının KENDİ istekleri (başka bir sitenin lumni.live'a isteği anahtarı ezmesin).
      const kaynak = d.frame?.url || d.referrer || "";
      const lumnidenMi = kaynak.startsWith(webKoku + "/") || kaynak === webKoku;
      if (lumnidenMi && (u.pathname.startsWith("/rest/v1/") || u.pathname.startsWith("/auth/v1/")) && apiIzinli(u.origin)) {
        const k = Object.entries(d.requestHeaders).find(([ad]) => ad.toLowerCase() === "apikey")?.[1];
        if (k) {
          api = u.origin;
          apikey = k;
        }
      }
    } catch {}
    cb({ requestHeaders: d.requestHeaders });
  });

  const pencere = new BaseWindow({ width: 480, height: 820, minWidth: 380, minHeight: 560, title: "Lumni'de oturum aç · Tıpış", backgroundColor: "#1B1633", autoHideMenuBar: true });
  const ust = new WebContentsView({
    webPreferences: { contextIsolation: true, sandbox: true, preload: path.join(__dirname, "giris-onyukle.cjs") },
  });
  const lumni = new WebContentsView({
    webPreferences: { session: ses, contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false },
  });
  pencere.contentView.addChildView(ust);
  pencere.contentView.addChildView(lumni);
  const yerlestir = () => {
    const { width, height } = pencere.getContentBounds();
    ust.setBounds({ x: 0, y: 0, width, height: UST });
    lumni.setBounds({ x: 0, y: UST, width, height: Math.max(0, height - UST) });
  };
  yerlestir();
  pencere.on("resize", yerlestir);

  ust.webContents.on("will-navigate", (e) => e.preventDefault());
  ust.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  ust.webContents.loadFile(path.join(__dirname, "giris.html"));

  // Lumni görünümü: yalnız https (deneme sunucusu hariç); yeni pencere ve indirme yok.
  const izinli = (adres) => {
    try {
      const u = new URL(adres);
      return u.protocol === "https:" || u.origin === webKoku;
    } catch {
      return false;
    }
  };
  lumni.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  lumni.webContents.on("will-navigate", (e, adres) => !izinli(adres) && e.preventDefault());
  lumni.webContents.on("will-redirect", (e, adres) => !izinli(adres) && e.preventDefault());
  lumni.webContents.loadURL(webKoku + "/");

  let bitmis = false;
  let misafirOturumu = null;
  let son = "";
  const durumYolla = (d) => {
    const s = JSON.stringify(d);
    if (s === son || ust.webContents.isDestroyed()) return;
    son = s;
    ust.webContents.send("giris:durum", d);
  };
  const adres = () => {
    try {
      const u = new URL(lumni.webContents.getURL());
      return { adres: u.host, guvenli: u.protocol === "https:" };
    } catch {
      return { adres: "", guvenli: false };
    }
  };

  const bitir = (o) => {
    if (bitmis) return;
    bitmis = true;
    clearInterval(zaman);
    ipcMain.removeListener("giris:boy", boy);
    ipcMain.removeListener("giris:misafir", misafir);
    ipcMain.removeListener("giris:vazgec", vazgec);
    bitti(o);
    if (!pencere.isDestroyed()) pencere.close();
  };

  const denetle = async () => {
    if (bitmis || lumni.webContents.isDestroyed()) return;
    let kok = "";
    try {
      kok = new URL(lumni.webContents.getURL()).origin;
    } catch {}
    if (kok !== webKoku) {
      // Lumni dışında (ör. sağlayıcının giriş sayfası): yalnız nerede olunduğunu göster.
      misafirOturumu = null;
      return durumYolla({ ...adres(), misafir: false });
    }
    let hamlar = [];
    try {
      hamlar = await lumni.webContents.executeJavaScriptInIsolatedWorld(1001, [{ code: DEPO_BETIGI }]);
    } catch {}
    const oturum = (Array.isArray(hamlar) ? hamlar : []).map(oturumuAyikla).find(Boolean) ?? null;
    if (oturum && api && apikey) {
      if (!oturum.misafir) return bitir({ api, apikey, ...oturum });
      misafirOturumu = { api, apikey, ...oturum };
    } else misafirOturumu = null;
    durumYolla({ ...adres(), misafir: !!misafirOturumu });
  };
  const zaman = setInterval(() => void denetle(), 800);
  lumni.webContents.on("did-navigate", () => void denetle());
  lumni.webContents.on("did-navigate-in-page", () => void denetle());

  const boy = (e, n) => {
    if (e.sender !== ust.webContents || !Number.isFinite(n)) return;
    UST = Math.min(240, Math.max(100, Math.ceil(n)));
    if (!pencere.isDestroyed()) yerlestir();
  };
  const misafir = (e) => {
    if (e.sender === ust.webContents && misafirOturumu) bitir(misafirOturumu);
  };
  const vazgec = (e) => {
    if (e.sender === ust.webContents) bitir(null);
  };
  ipcMain.on("giris:boy", boy);
  ipcMain.on("giris:misafir", misafir);
  ipcMain.on("giris:vazgec", vazgec);

  pencere.on("closed", () => {
    bitir(null);
    ses.clearStorageData().catch(() => {});
    ses.clearCache().catch(() => {});
    if (!ust.webContents.isDestroyed()) ust.webContents.close();
    if (!lumni.webContents.isDestroyed()) lumni.webContents.close();
  });

  return {
    odakla: () => !pencere.isDestroyed() && pencere.focus(),
    kapat: () => !pencere.isDestroyed() && pencere.close(),
  };
}

module.exports = { lumniGirisAc };
