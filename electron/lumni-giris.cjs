// «Lumni'ye bağlan»: Lumni'nin KENDİ sayfası ayrı bir pencerede açılır; kişi orada girer (e-posta/telefon kodu, sosyal
// hesap) ya da bir kanala misafir girer. Lumni'nin bot denetimi kendi sitesinde, gerçek kişiyle çalışır; atlatılmaz.
// «Bu oturumu kullan» denince:
//   - Supabase adresi ve herkese açık anahtar, sitenin kendi isteklerinin başlığından okunur (depoya/pakete hiçbir şey
//     gömülmez),
//   - oturum sitenin deposundan (sb-…-auth-token) alınır,
//   - sitenin kendi kopyası silinir: aynı yenileme anahtarını iki istemci kullanırsa Supabase ikisini birden kapatır.

const { BrowserWindow, session } = require("electron");

const BOLUM = "persist:lumni-giris";
// TIPIS_LUMNI_ADRES yalnız denemeler için (yerel sahte sayfa); http yalnız o zaman kabul edilir.
const DENEME = !!process.env.TIPIS_LUMNI_ADRES;
const LUMNI = process.env.TIPIS_LUMNI_ADRES || "https://lumni.live/";
const LUMNI_KOKEN = new URL(LUMNI).origin;

/** Pencere şu an Lumni'nin kendi sayfasında mı (açılır pencere ya da yönlendirme başka yere götürmüş olabilir). */
function lumnideMi(wc) {
  try {
    return new URL(wc.getURL()).origin === LUMNI_KOKEN;
  } catch {
    return false;
  }
}
let pencere = null;
let yakalanan = { url: null, anahtar: null };

function bolum() {
  const ses = session.fromPartition(BOLUM);
  if (!ses.__tipisKanca) {
    ses.__tipisKanca = true;
    ses.webRequest.onBeforeSendHeaders({ urls: DENEME ? ["<all_urls>"] : ["https://*/*"] }, (d, cb) => {
      const h = d.requestHeaders;
      const anahtar = h.apikey ?? h.Apikey ?? h.APIKEY;
      // Yalnız ana giriş penceresinin ANA ÇERÇEVESİNİN (sayfanın içindeki video/ödeme iframe'i değil), Lumni'nin kendi
      // sayfasındayken attığı istek (açılır pencere ya da başka site değil).
      const bizim =
        pencere && !pencere.isDestroyed() && d.webContentsId === pencere.webContents.id &&
        d.frame != null && d.frame === pencere.webContents.mainFrame && lumnideMi(pencere.webContents);
      if (anahtar && bizim && /\/(rest|auth|storage|functions)\/v1\//.test(d.url)) {
        try {
          const u = new URL(d.url);
          if (u.protocol === "https:" || DENEME) yakalanan = { url: u.origin, anahtar };
        } catch {}
      }
      cb({ requestHeaders: h });
    });
    // Giriş penceresi mikrofon, kamera, konum, bildirim istemesin (Lumni canlı ses/görüntü sitesi; burada yalnız giriş).
    ses.setPermissionRequestHandler((_wc, _izin, cb) => cb(false));
    ses.setPermissionCheckHandler(() => false);
    // Sosyal giriş sağlayıcıları gömülü tarayıcıyı reddedebilir: Electron imzasız, sıradan Chrome kimliği.
    ses.setUserAgent(ses.getUserAgent().replace(/\s(Electron|tipis|Tipis)\/\S+/g, ""));
  }
  return ses;
}

function ac(ust) {
  if (pencere && !pencere.isDestroyed()) {
    pencere.focus();
    return;
  }
  bolum();
  pencere = new BrowserWindow({
    width: 480,
    height: 800,
    title: "Lumni'ye giriş — Tıpış",
    autoHideMenuBar: true,
    parent: ust ?? undefined,
    webPreferences: { partition: BOLUM, contextIsolation: true, sandbox: true },
  });
  // Giriş açılır pencereleri (sosyal hesap) aynı bölümde açılsın ki dönüş bu oturuma gelsin.
  pencere.webContents.setWindowOpenHandler(() => ({
    action: "allow",
    overrideBrowserWindowOptions: { autoHideMenuBar: true, webPreferences: { partition: BOLUM, contextIsolation: true, sandbox: true } },
  }));
  pencere.on("closed", () => (pencere = null));
  pencere.loadURL(LUMNI);
}

function jwtYuku(jwt) {
  try {
    return JSON.parse(Buffer.from(String(jwt).split(".")[1], "base64url").toString("utf8"));
  } catch {
    return {};
  }
}

/** Açık Lumni penceresindeki oturumu al. Döner: { url, anahtar, erisim, yenileme, kim: "üye"|"misafir" } */
async function al() {
  if (!pencere || pencere.isDestroyed()) throw new Error("Önce «Lumni'yi aç» ile Lumni penceresini aç.");
  if (!lumnideMi(pencere.webContents)) throw new Error("Pencere şu an Lumni'nin sayfasında değil: lumni.live'a dönüp yeniden dene.");
  if (!yakalanan.url || !yakalanan.anahtar) {
    pencere.webContents.reload();
    throw new Error("Lumni'nin bağlantı bilgisi henüz görülmedi: sayfa yenilendi, birkaç saniye sonra yeniden dene.");
  }
  // Oturum anahtarının adı Supabase adresinden türer (sb-<adresin ilk parçası>-auth-token): ikisi eşleşmeli.
  const ref = new URL(yakalanan.url).hostname.split(".")[0];
  const ham = await pencere.webContents.executeJavaScript(`localStorage.getItem(${JSON.stringify(`sb-${ref}-auth-token`)})`);
  if (!ham) throw new Error("Lumni'de henüz oturum yok (ya da bağlantı bilgisiyle eşleşmedi): giriş yap ya da bir kanala gir, sonra yeniden dene.");
  let o;
  try {
    o = JSON.parse(ham);
  } catch {
    throw new Error("Lumni oturumu okunamadı.");
  }
  if (!o?.access_token || !o?.refresh_token) throw new Error("Lumni oturumu eksik: sayfayı yenileyip yeniden dene.");
  const yuk = jwtYuku(o.access_token);
  // Erişim anahtarını yayınlayan sunucu yakalanan adresle aynı olmalı (iss: https://<proje>…/auth/v1).
  let yayinci = "";
  try {
    yayinci = new URL(String(yuk.iss)).origin;
  } catch {}
  if (yayinci !== yakalanan.url) {
    yakalanan = { url: null, anahtar: null };
    pencere.webContents.reload();
    throw new Error("Lumni'nin bağlantı bilgisi oturumla eşleşmedi: sayfa yenilendi, birkaç saniye sonra yeniden dene.");
  }
  const sonuc = {
    url: yakalanan.url,
    anahtar: yakalanan.anahtar,
    erisim: o.access_token,
    yenileme: o.refresh_token,
    kim: yuk.is_anonymous ? "misafir" : "üye",
  };
  await pencere.webContents
    .executeJavaScript(`Object.keys(localStorage).filter((k) => /^sb-/.test(k)).forEach((k) => localStorage.removeItem(k)); true`)
    .catch(() => {});
  pencere.destroy(); // close() sitenin «sayfadan ayrıl» sorusuna takılabilir
  return sonuc;
}

/** Giriş penceresinin bölümünü tamamen temizle (Çıkış yap). */
async function temizle() {
  if (pencere && !pencere.isDestroyed()) pencere.destroy();
  await session.fromPartition(BOLUM).clearStorageData().catch(() => {});
}

module.exports = { ac, al, temizle };
