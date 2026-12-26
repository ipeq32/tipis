// Tıpış masaüstü: olay merkezi (Lumni, Twitch, YouTube, Social Stream Ninja; geliştirmede demo) + gösterim:
//   - masaüstü şeridi: ekranın altında saydam, tıklamaları arkaya geçiren pencere
//   - OBS kipi: 127.0.0.1 üzerinde küçük sunucu; OBS «Tarayıcı kaynağı» bu adresi açar, çizimi OBS yapar
//   - ikisi birden
// Lumni bağlantısı: yayıncının Lumni'den kopyaladığı bağlantı anahtarı (lumni_ssn_…, «OBS ile yayın › Sohbet › Social
// Stream Ninja»); bu bilgisayarda şifreli saklanır. Twitch ve YouTube: yalnız kanal adı (ayarlar.json). Kick ve
// ötekiler: Social Stream Ninja oturum kimliği (gizli; şifreli saklanır). Demo yalnız geliştirmede (--demo).
//
// Elle denemeler:
//   electron . --demo                    demo sohbetle aç
//   electron . --kare=/yol/kare.png      ekrana pencere açmadan bir kare çizip PNG yazar (--bekle=ms, --sorgu=a=1&b=2,
//                                        --boyut=GxY, --adres=URL, --kaydir=px, --js=kod)

const { app, BrowserWindow, Menu, Notification, Tray, clipboard, ipcMain, nativeImage, safeStorage, screen } = require("electron");
const fs = require("node:fs");
const path = require("node:path");

const IS_LINUX = process.platform === "linux";
const IS_WIN = process.platform === "win32";
const arg = (ad) => process.argv.find((a) => a.startsWith(`--${ad}=`))?.slice(ad.length + 3) ?? null;
const KARE = arg("kare");
// --bilgi=dosya: sürümü, Store kopyası mı ve güncelleme türünü JSON yazıp çıkar (paket denemesi için).
const BILGI = arg("bilgi");

// --- GPU ve platform (Pofuduk'tan): Linux'ta X11 (XWayland) şart (pencere konumu ve tıklama geçirme), çift GPU'lu
// makinede tümleşik GPU (az güç). Yazılımla çizim yalnız TIPIS_GPU=software ile (işlemciyi yakar).
(function gpuSec() {
  const gpu = process.env.TIPIS_GPU || "igpu";
  if (gpu === "software") {
    app.commandLine.appendSwitch("use-angle", "swiftshader");
    app.commandLine.appendSwitch("enable-unsafe-swiftshader");
  }
  if (!IS_LINUX) return;
  const mesa = "/usr/share/glvnd/egl_vendor.d/50_mesa.json";
  const mesaVar = gpu === "igpu" && fs.existsSync(mesa);
  const wayland = !!process.env.WAYLAND_DISPLAY || process.env.XDG_SESSION_TYPE === "wayland";
  const x11Gerek = wayland && !process.argv.some((a) => /^--ozone-platform(=|$)/.test(a));
  const mesaGerek = mesaVar && process.env.__EGL_VENDOR_LIBRARY_FILENAMES !== mesa;
  const zaman = Number(process.env.TIPIS_YENIDEN);
  const yenidenAcildi = zaman > 1e12 && Math.abs(Date.now() - zaman) < 60_000;
  delete process.env.TIPIS_YENIDEN;
  if ((x11Gerek || mesaGerek) && !yenidenAcildi && !KARE && !BILGI) {
    const env = { ...process.env, TIPIS_YENIDEN: String(Date.now()) };
    if (mesaVar) Object.assign(env, { __GLX_VENDOR_LIBRARY_NAME: "mesa", __EGL_VENDOR_LIBRARY_FILENAMES: mesa });
    const exe = process.env.APPIMAGE || process.execPath;
    const argv = [...(x11Gerek ? ["--ozone-platform=x11"] : []), ...process.argv.slice(1)];
    require("node:child_process").spawn(exe, argv, { env, stdio: "inherit", detached: true }).unref();
    process.exit(0);
  }
  if (!app.commandLine.hasSwitch("ozone-platform")) app.commandLine.appendSwitch("ozone-platform", "x11");
})();
// Gereksiz Chromium hizmetleri kapalı: medya tuşları, yedek işleyici süreci, pencere örtüşme hesabı, Vulkan yoklaması.
app.commandLine.appendSwitch("disable-features", "HardwareMediaKeyHandling,MediaSessionService,SpareRendererForSitePerProcess,CalculateNativeWinOcclusion,Vulkan");
// Deney: TIPIS_BAYRAK="in-process-gpu,disable-gpu-compositing" gibi ek Chromium anahtarları (ölçüm için).
for (const b of (process.env.TIPIS_BAYRAK || "").split(",").filter(Boolean)) {
  const [ad, deger] = b.split("=");
  app.commandLine.appendSwitch(ad, deger ?? "");
}
if (process.env.TIPIS_HATA_AYIKLAMA) app.commandLine.appendSwitch("remote-debugging-port", process.env.TIPIS_HATA_AYIKLAMA);

// OBS kipinde hiçbir pencere çizilmez (çizimi OBS yapar): GPU süreci gereksiz, ~150 MB tutar. Kip açılışta okunur;
// GPU sonradan açılamadığı için kip OBS sınırını geçince uygulama kendini yeniden başlatır.
const ACILIS_GORUNUMU = (() => {
  if (KARE) return null;
  try {
    const k = process.env.TIPIS_AYAR_KLASORU || app.getPath("userData");
    return JSON.parse(fs.readFileSync(path.join(k, "ayarlar.json"), "utf8")).gorunum ?? null;
  } catch {
    return null;
  }
})();
const GPU_KAPALI = ACILIS_GORUNUMU === "obs";
if (GPU_KAPALI) {
  app.disableHardwareAcceleration();
  app.commandLine.appendSwitch("in-process-gpu"); // yazılım birleştirmesi ayrı süreç açmasın (~30 MB)
}
// Ağ hizmeti ayrı süreç olmasın (~27 MB): tek pencereli, tek bağlantılı bir uygulama için yeterli.
app.commandLine.appendSwitch("enable-features", "NetworkServiceInProcess2");

const KOK = path.join(__dirname, "..");
const SAYFA = path.join(KOK, "dist", "index.html");

// ------------------------------------------------------------------------------------------------ ayarlar

const GORUNUMLER = ["masaustu", "obs", "ikisi"];
const VARSAYILAN = {
  boy: 96, yukseklik: 320, hayvan: 24, kalite: "yuksek", gorunur: true, gorunum: "masaustu", obsPort: 43117,
  kimler: "herkes", // Lumni oturumu açıkken: «herkes» ya da «sahipler» (yalnız Lumni hayvanı olanlar)
  twitch: null, // Twitch kanal adı
  youtube: null, // YouTube kanalı (@ad) ya da yayını (video:KİMLİK)
  guncelleme: { denetle: true, duyurulan: null },
  atki: null, // kanal atkısı («sari-kirmizi»): kendi atkısını seçmemiş herkes takar
};
const DEMO = process.argv.includes("--demo") || process.env.TIPIS_DEMO === "1"; // yalnız geliştirme ve ölçüm
let klasor = null;
let ayar = { ...VARSAYILAN };

function ayarOku() {
  try {
    const a = { ...VARSAYILAN, ...JSON.parse(fs.readFileSync(path.join(klasor, "ayarlar.json"), "utf8")) };
    if (!GORUNUMLER.includes(a.gorunum)) a.gorunum = "masaustu";
    if (a.kimler !== "sahipler") a.kimler = "herkes";
    for (const k of ["twitch", "youtube"]) if (typeof a[k] !== "string" || a[k].length > 120) a[k] = null;
    a.guncelleme = { ...VARSAYILAN.guncelleme, ...(a.guncelleme ?? {}) };
    return a;
  } catch {
    return { ...VARSAYILAN };
  }
}
function ayarYaz() {
  fs.mkdirSync(klasor, { recursive: true });
  fs.writeFileSync(path.join(klasor, "ayarlar.json"), JSON.stringify(ayar, null, 2));
}

// --- Lumni bağlantı anahtarı: işletim sisteminin anahtar zinciriyle şifreli (safeStorage). Şifreleme yoksa düz, yalnız
// kişiye açık. Yarım yazılmış dosya bozulmasın diye geçici dosya + yeniden adlandırma.
const ANAHTAR_BICIMI = /^lumni_ssn_[A-Za-z0-9_-]{59}$/;
const anahtarYolu = () => path.join(klasor, "lumni-anahtar.bin");
function guvenliYaz(yol, veri) {
  fs.mkdirSync(path.dirname(yol), { recursive: true });
  const gecici = `${yol}.${process.pid}.gecici`;
  fs.writeFileSync(gecici, veri, { mode: 0o600 });
  fs.renameSync(gecici, yol);
}
function anahtarOku() {
  try {
    const ham = fs.readFileSync(anahtarYolu());
    const metin = safeStorage.isEncryptionAvailable() && !ham.toString("utf8").startsWith("lumni_ssn_") ? safeStorage.decryptString(ham) : ham.toString("utf8");
    return ANAHTAR_BICIMI.test(metin.trim()) ? metin.trim() : null;
  } catch {
    return null;
  }
}
function anahtarYaz(a) {
  if (!a) return fs.rmSync(anahtarYolu(), { force: true });
  guvenliYaz(anahtarYolu(), safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(a) : Buffer.from(a, "utf8"));
}
const maskele = (a) => (a ? `${a.slice(0, 14)}…${a.slice(-4)}` : null);

// --- Social Stream Ninja oturum kimliği (Kick ve ötekiler): kimde varsa oturumu okuyabilir; anahtar gibi şifreli saklanır.
const ssnYolu = () => path.join(klasor, "ssn-oturum.bin");
function ssnOku() {
  try {
    const ham = fs.readFileSync(ssnYolu());
    const metin = (safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(ham) : ham.toString("utf8")).trim();
    return M.ssnOturumu(metin);
  } catch {
    return null;
  }
}
function ssnYaz(o) {
  if (!o) return fs.rmSync(ssnYolu(), { force: true });
  guvenliYaz(ssnYolu(), safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(o) : Buffer.from(o, "utf8"));
}
// Ayar penceresi yayında görünebilir: kısa kimlikten hiçbir şey, uzundan yalnız son iki harf.
const ssnMaskele = (o) => (o ? (o.length >= 10 ? `••••${o.slice(-2)}` : "••••") : null);

// --- İsteğe bağlı Lumni oturumu (gerçek hayvanlar, yayından çıkan): anahtar zinciriyle şifreli. Yalnız okumak için
// kullanılır. Gerçek bir anahtar zinciri yoksa (Linux'ta «basic_text») hesabın yenileme jetonu diske YAZILMAZ: oturum
// yalnız bellekte kalır, Tıpış kapanınca yeniden açılır.
const oturumYolu = () => path.join(klasor, "lumni-oturum.bin");
const oturumSaklanir = () => safeStorage.isEncryptionAvailable() && !(IS_LINUX && safeStorage.getSelectedStorageBackend?.() === "basic_text");
function oturumOku() {
  try {
    if (!oturumSaklanir()) return null;
    const o = JSON.parse(safeStorage.decryptString(fs.readFileSync(oturumYolu())));
    return M.oturumGecerliMi(o) ? o : null;
  } catch {
    return null;
  }
}
function oturumYaz(o) {
  if (!o || !oturumSaklanir()) return fs.rmSync(oturumYolu(), { force: true });
  guvenliYaz(oturumYolu(), safeStorage.encryptString(JSON.stringify(o)));
}

// --- Hayvan hafızası: kişinin seçtiği tür (!hayvan) ve söz sayısı (evre). Sohbet metni YOK. Yazma 3 sn'de bir toplanır.
let hafizaVeri = {};
let hafizaZamani = null;
const hafizaYolu = () => path.join(klasor, "hayvanlar.json");
function hafizaKur() {
  try {
    hafizaVeri = JSON.parse(fs.readFileSync(hafizaYolu(), "utf8")) || {};
  } catch {
    hafizaVeri = {};
  }
  const kaydet = () => {
    hafizaZamani = null;
    // Taşmada önce öteki platformların en eskileri gider (twitch:, yt:, kick:…): kalabalık bir Twitch, Lumni
    // izleyicilerinin seçtiği türü ve izini silmesin. Lumni kimlikleri öneksiz (ya da «ad:») kalır.
    const kisiler = Object.keys(hafizaVeri);
    let fazla = kisiler.length - 5000;
    for (const k of kisiler) {
      if (fazla <= 0) break;
      if (/^[a-z0-9_-]+:/.test(k) && !k.startsWith("ad:")) (delete hafizaVeri[k], fazla--);
    }
    for (const k of kisiler) {
      if (fazla <= 0) break;
      if (k in hafizaVeri) (delete hafizaVeri[k], fazla--);
    }
    try {
      guvenliYaz(hafizaYolu(), JSON.stringify(hafizaVeri));
    } catch {}
  };
  return {
    oku: (kisi) => hafizaVeri[kisi],
    yaz: (kisi, k) => {
      delete hafizaVeri[kisi]; // en son görüleni sona al (taşmada en eskiler gider)
      hafizaVeri[kisi] = {
        ...(k.tur ? { tur: k.tur } : {}),
        sayi: k.sayi,
        ...(k.atki === "yok" || M?.atkiMi(k.atki) ? { atki: k.atki } : {}),
      };
      hafizaZamani ??= setTimeout(kaydet, 3000);
    },
    bitir: () => hafizaZamani && (clearTimeout(hafizaZamani), kaydet()),
  };
}

// ------------------------------------------------------------------------------------------------ merkez

let merkez = null;
let M = null; // merkez paketi (dist-merkez/merkez.cjs)
let anahtar = null;
let ssnOturum = null;
let hafiza = null;
let lumniOturum = null;
let lumniSurum = 0; // her yeni oturumda (giriş, çıkış) artar: merkez aynı oturumun okuyucusunu korur

// Yalnız deneme: TIPIS_SSN_API ile yerel sahte sunucu (http://127.0.0.1:port) ya da Lumni'nin test sitesi.
const SSN_API = /^https:\/\/(app|test)\.lumni\.live$|^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.TIPIS_SSN_API ?? "") ? process.env.TIPIS_SSN_API : undefined;

// Lumni'nin web sayfası (giriş penceresi). Deneme: TIPIS_LUMNI_WEB ile test sitesi ya da yerel sahte sunucu.
const LUMNI_WEB = /^https:\/\/(app|test)\.lumni\.live$|^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.TIPIS_LUMNI_WEB ?? "") ? process.env.TIPIS_LUMNI_WEB : "https://app.lumni.live";
const apiIzinli = (kok) => /^https:\/\/([a-z0-9-]+\.)*lumni\.live$/.test(kok) || (LUMNI_WEB.startsWith("http://127.0.0.1:") && /^http:\/\/127\.0\.0\.1:\d+$/.test(kok));

function merkezBaslat() {
  const lumni = lumniOturum && anahtar && !DEMO
    ? {
        oturum: lumniOturum,
        surum: lumniSurum,
        kimler: ayar.kimler,
        kaydet: (o) => {
          lumniOturum = o;
          try {
            oturumYaz(o);
          } catch {}
          if (!o) {
            menuKur();
            ayarDuyur();
          }
        },
      }
    : null;
  merkez.baslat({ anahtar, twitch: ayar.twitch, youtube: ayar.youtube, ssnOturum, demo: DEMO, hafiza, api: SSN_API, lumni });
}

let girisPenceresi = null;
function lumniGirisi() {
  if (girisPenceresi) return girisPenceresi.odakla();
  const { lumniGirisAc } = require("./lumni-giris.cjs");
  girisPenceresi = lumniGirisAc({
    web: LUMNI_WEB,
    apiIzinli,
    bitti: async (o) => {
      girisPenceresi = null;
      if (!o) return ayarDuyur();
      try {
        // Hemen tazele: Tıpış jetonun tek sahibi olur, oturumun çalıştığı da görülür.
        lumniOturum = await M.lumniOturumuDogrula(o);
        lumniSurum++;
        oturumYaz(lumniOturum);
        lumniNotu = { ok: true, metin: o.misafir ? "Misafir olarak bağlandı." : "Lumni hesabıyla bağlandı.", zaman: Date.now() };
        merkezBaslat();
      } catch {
        lumniNotu = { ok: false, metin: "Oturum alınamadı; yeniden dene.", zaman: Date.now() };
      }
      menuKur();
      ayarDuyur();
      ayarPenceresi?.focus();
    },
  });
  ayarDuyur();
}
let lumniNotu = null;

// ------------------------------------------------------------------------------------------------ şerit

let serit = null;
let seritBirak = null;

function sayfaSorgusu() {
  return { boy: String(ayar.boy), hayvan: String(ayar.hayvan), kalite: ayar.kalite };
}

function seritSiniri() {
  const ekran = screen.getPrimaryDisplay().workArea;
  const H = Math.min(ayar.yukseklik, Math.round(ekran.height * 0.6));
  return { x: ekran.x, y: ekran.y + ekran.height - H, width: ekran.width, height: H };
}

function seritKur() {
  if (serit) return;
  serit = new BrowserWindow({
    ...seritSiniri(),
    transparent: true,
    backgroundColor: "#00000000",
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    focusable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    show: false,
    title: "Tıpış",
    ...(IS_WIN ? { type: "toolbar" } : {}),
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      backgroundThrottling: false,
      spellcheck: false,
      preload: path.join(__dirname, "serit-onyukle.cjs"),
    },
  });
  serit.setIgnoreMouseEvents(true);
  serit.setAlwaysOnTop(true, IS_WIN ? "pop-up-menu" : "floating");
  serit.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  const q = { ...sayfaSorgusu(), kaynak: "ipc" };
  if (arg("sorgu")) Object.assign(q, Object.fromEntries(new URLSearchParams(arg("sorgu"))));
  serit.loadFile(SAYFA, { query: q });
  serit.once("ready-to-show", () => {
    if (ayar.gorunur) serit?.showInactive();
  });
  // backgroundThrottling kapalıyken sayfa görünürlük olayı gelmez: gizleyince çizimi biz durdururuz.
  serit.on("hide", () => serit?.webContents.executeJavaScript("window.tipis?.cizici.duraklat()").catch(() => {}));
  serit.on("show", () => serit?.webContents.executeJavaScript("window.tipis?.cizici.surdur()").catch(() => {}));
  serit.webContents.on("did-start-loading", () => {
    seritBirak?.();
    seritBirak = null;
  });
  serit.on("closed", () => {
    seritBirak?.();
    seritBirak = null;
    serit = null;
  });
}

ipcMain.on("tipis:hazir", (e) => {
  if (!serit || e.sender !== serit.webContents) return;
  seritBirak?.();
  const wc = serit.webContents;
  seritBirak = merkez.dinle({
    olay: (o) => !wc.isDestroyed() && wc.send("tipis:olay", o),
    durum: (d) => !wc.isDestroyed() && wc.send("tipis:durum", d),
    sifirla: () => !wc.isDestroyed() && wc.reload(),
  });
});

function seritKapat() {
  serit?.destroy();
  serit = null;
}

// ------------------------------------------------------------------------------------------------ OBS

let obs = null;
let obsKuruluyor = null;
async function obsKur() {
  if (obs) return;
  // Aynı anda iki çağrı iki sunucu açmasın.
  obsKuruluyor ??= (async () => {
    const { obsSunucusu } = require("./obs-sunucu.cjs");
    obs = await obsSunucusu({ kok: path.join(KOK, "dist"), merkez, port: Number(ayar.obsPort) || 43117, sorgu: sayfaSorgusu });
  })().finally(() => (obsKuruluyor = null));
  await obsKuruluyor;
}
function obsKapat() {
  obs?.kapat();
  obs = null;
}

async function gorunumUygula() {
  const masa = ayar.gorunum !== "obs";
  if (masa === GPU_KAPALI) {
    // OBS ↔ şerit geçişi: GPU açık/kapalı yeniden başlatmayla değişir. AppImage'da bağlı klasör çıkışta kalkar:
    // AppImage dosyasının kendisi yeniden açılır.
    // Ayar penceresi açıksa yeni açılışta da açılsın (kişi pencerenin neden kapandığını merak etmesin).
    const argv = process.argv.slice(1).filter((a) => a !== "--ayarlar");
    if (ayarPenceresi) argv.push("--ayarlar");
    app.relaunch({ execPath: process.env.APPIMAGE || process.execPath, args: argv });
    app.exit(0);
    return;
  }
  const obsAcik = ayar.gorunum !== "masaustu";
  if (masa) seritKur();
  else seritKapat();
  if (obsAcik) await obsKur();
  else obsKapat();
  menuKur();
}

// ------------------------------------------------------------------------------------------------ ayar penceresi ve tepsi

let ayarPenceresi = null;
let tepsi = null;

function ayarPenceresiAc() {
  if (ayarPenceresi) return ayarPenceresi.focus();
  ayarPenceresi = new BrowserWindow({
    width: 480,
    height: 880,
    resizable: false,
    title: "Tıpış ayarları",
    backgroundColor: "#1B1633",
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, sandbox: true, preload: path.join(__dirname, "onyukle.cjs") },
  });
  // Ayar penceresi yalnız kendi sayfasını gösterir: köprülü pencere başka adrese gitmesin, yeni pencere açmasın.
  ayarPenceresi.webContents.on("will-navigate", (e) => e.preventDefault());
  ayarPenceresi.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  ayarPenceresi.loadFile(path.join(__dirname, "ayarlar.html"));
  ayarPenceresi.on("closed", () => (ayarPenceresi = null));
}

let guncelleyici = null;

function ayarGorunumu() {
  return {
    ayar: { boy: ayar.boy, gorunum: ayar.gorunum, kalite: ayar.kalite, atki: M.atkiMi(ayar.atki) ? ayar.atki : null },
    atkiRenkleri: M.ATKI_RENKLERI,
    guncelleme: { ...(guncelleyici?.durum ?? { durum: "bos", surum: app.getVersion() }), denetle: ayar.guncelleme.denetle !== false },
    anahtar: maskele(anahtar),
    durum: merkez.durum,
    platformlar: { twitch: ayar.twitch, youtube: ayar.youtube, ssn: ssnMaskele(ssnOturum) },
    kaynaklar: merkez.kaynakDurumlari,
    lumni: lumniOturum ? { ad: lumniOturum.ad ?? null, misafir: !!lumniOturum.misafir, kalici: oturumSaklanir() } : null,
    lumniNotu: lumniNotu && Date.now() - lumniNotu.zaman < 8000 ? { ok: lumniNotu.ok, metin: lumniNotu.metin } : null,
    girisAcik: !!girisPenceresi,
    kimler: ayar.kimler,
    obsAdresi: obs?.adres() ?? null,
    komutAdresi: obs?.komutAdresi() ?? null,
  };
}
function ayarDuyur() {
  ayarPenceresi?.webContents.send("ayar:degisti", ayarGorunumu());
}

function simge() {
  const img = nativeImage.createFromPath(path.join(__dirname, "simge", IS_LINUX ? "tepsi-32.png" : "tepsi-22.png"));
  return img.isEmpty() ? nativeImage.createEmpty() : img;
}

function durumMetni() {
  const d = merkez?.durum;
  if (!d) return "Açılıyor…";
  if (d.tip === "hata") return `Sorun: ${d.neden}`.slice(0, 80);
  if (d.tip === "baglaniyor") return (d.not || "Bağlanıyor…").slice(0, 80);
  if (d.uyari) return d.uyari.slice(0, 80);
  return d.kanalAdi === "Demo sohbet" ? "Demo sohbet (geliştirme)" : `Bağlı: ${d.kanalAdi}`.slice(0, 80);
}

function menuKur() {
  if (!tepsi) return;
  const ayarla = (degisim, yeniden = false) => async () => {
    Object.assign(ayar, degisim);
    ayarYaz();
    if (yeniden && serit) serit.webContents.reload();
    await gorunumUygula();
    ayarDuyur();
  };
  const menu = Menu.buildFromTemplate([
    { label: durumMetni(), enabled: false },
    { label: "Ayarlar ve sohbet bağlantıları…", click: ayarPenceresiAc },
    ...guncellemeMenusu(),
    // Yayıncının partisi her platformda buradan; Twitch ve YouTube'da yayıncının «!parti»si de başlatır.
    { label: "Parti başlat: herkes dans etsin", click: () => merkez.partiBaslat() },
    { type: "separator" },
    {
      label: "Nerede gösterilsin",
      submenu: [
        { label: "Masaüstü şeridi", type: "radio", checked: ayar.gorunum === "masaustu", click: ayarla({ gorunum: "masaustu" }) },
        { label: "OBS tarayıcı kaynağı", type: "radio", checked: ayar.gorunum === "obs", click: ayarla({ gorunum: "obs" }) },
        { label: "İkisi birden", type: "radio", checked: ayar.gorunum === "ikisi", click: ayarla({ gorunum: "ikisi" }) },
      ],
    },
    { label: "OBS adresini kopyala", enabled: !!obs, click: () => obs && clipboard.writeText(obs.adres()) },
    { label: "Komutlar ekranının adresini kopyala", enabled: !!obs, click: () => obs && clipboard.writeText(obs.komutAdresi()) },
    {
      label: "Boy",
      submenu: [
        { label: "Küçük", type: "radio", checked: ayar.boy === 72, click: ayarla({ boy: 72 }, true) },
        { label: "Orta", type: "radio", checked: ayar.boy === 96, click: ayarla({ boy: 96 }, true) },
        { label: "Büyük", type: "radio", checked: ayar.boy === 128, click: ayarla({ boy: 128 }, true) },
      ],
    },
    {
      label: "Az işlemci (kenar yumuşatma ve çizgi kapalı)", type: "checkbox", checked: ayar.kalite === "dusuk",
      click: (m) => ayarla({ kalite: m.checked ? "dusuk" : "yuksek" }, true)(),
    },
    {
      label: "Şeridi göster", type: "checkbox", checked: !!ayar.gorunur, enabled: ayar.gorunum !== "obs",
      click: (m) => {
        ayar.gorunur = m.checked;
        ayarYaz();
        if (m.checked) serit?.showInactive();
        else serit?.hide();
      },
    },
    { type: "separator" },
    { label: "Çık", click: () => app.quit() },
  ]);
  tepsi.setContextMenu(menu);
  tepsi.setToolTip(`Tıpış — ${durumMetni()}`);
}

function guncellemeMenusu() {
  const g = guncelleyici?.durum;
  if (!g || g.durum === "store") return [];
  if (g.durum === "var" || g.durum === "hata" && g.yeni) return [{ label: `Güncelle: Tıpış ${g.yeni}`, click: () => guncelleyici.kur() }];
  if (g.durum === "iniyor") return [{ label: `Güncelleme iniyor… %${g.yuzde ?? 0}`, enabled: false }];
  if (g.durum === "kuruluyor") return [{ label: "Güncelleme kuruluyor…", enabled: false }];
  return [{ label: g.durum === "denetleniyor" ? "Güncelleme denetleniyor…" : "Güncellemeleri denetle", enabled: g.durum !== "denetleniyor", click: () => guncelleyici.denetle(true) }];
}

// ------------------------------------------------------------------------------------------------ ekrana pencere açmadan tek kare

async function kareAl() {
  const [en, boy] = (arg("boyut") ?? "1280x360").split("x").map(Number);
  const w = new BrowserWindow({
    width: en, height: boy, show: false, transparent: true, frame: false,
    webPreferences: { offscreen: true, backgroundThrottling: false },
  });
  const q = Object.fromEntries(new URLSearchParams(arg("sorgu") ?? "demo=1"));
  if (arg("adres")) await w.loadURL(arg("adres"));
  else await w.loadFile(SAYFA, { query: q });
  if (arg("kaydir")) await w.webContents.executeJavaScript(`scrollTo(0, ${Number(arg("kaydir"))})`);
  if (arg("js")) {
    // Oyun sayfasında betik window.tipis kurulunca çalışır; başka bir adreste (site) hemen.
    const bekle = arg("adres") ? "" : "while (!window.tipis) await new Promise((r) => setTimeout(r, 50));";
    const kod = `(async () => { ${bekle} ${arg("js")} })()`;
    await w.webContents.executeJavaScript(kod).catch((e) => console.error("js:", e.message));
  }
  await new Promise((r) => setTimeout(r, Number(arg("bekle") ?? 6000)));
  const img = await w.webContents.capturePage();
  fs.writeFileSync(KARE, img.toPNG());
  app.quit();
}

// ------------------------------------------------------------------------------------------------ açılış

if (KARE) {
  app.whenReady().then(kareAl);
} else if (BILGI) {
  const { kurulumTuru } = require("./guncelleme.cjs");
  fs.writeFileSync(BILGI, JSON.stringify({ surum: app.getVersion(), windowsStore: !!process.windowsStore, mas: !!process.mas, guncelleme: kurulumTuru() }));
  app.exit(0);
} else if (!app.requestSingleInstanceLock()) {
  app.exit(0);
} else {
  app.on("second-instance", () => ayarPenceresiAc());
  app.whenReady().then(async () => {
    klasor = process.env.TIPIS_AYAR_KLASORU || app.getPath("userData");
    ayar = ayarOku();
    anahtar = anahtarOku();
    hafiza = hafizaKur();
    M = require(path.join(KOK, "dist-merkez", "merkez.cjs"));
    ssnOturum = ssnOku();
    lumniOturum = oturumOku();
    merkez = new M.Merkez();
    merkez.atkiAyarla(ayar.atki);
    merkez.dinle({ olay: () => {}, durum: () => (menuKur(), ayarDuyur()) });
    merkezBaslat();

    ipcMain.handle("ayar:oku", () => ayarGorunumu());
    ipcMain.handle("ayar:yaz", async (_e, yeni) => {
      const boy = [72, 96, 128].includes(Number(yeni?.boy)) ? Number(yeni.boy) : ayar.boy;
      const gorunum = GORUNUMLER.includes(yeni?.gorunum) ? yeni.gorunum : ayar.gorunum;
      const kalite = yeni?.kalite === "dusuk" || yeni?.kalite === "yuksek" ? yeni.kalite : ayar.kalite;
      const kimler = yeni?.kimler === "sahipler" || yeni?.kimler === "herkes" ? yeni.kimler : ayar.kimler;
      const atki = yeni && "atki" in yeni ? (M.atkiMi(yeni.atki) ? yeni.atki : null) : ayar.atki;
      const yeniden = boy !== ayar.boy || kalite !== ayar.kalite;
      const kimlerDegisti = kimler !== ayar.kimler;
      Object.assign(ayar, { boy, gorunum, kalite, kimler, atki });
      ayarYaz();
      merkez.atkiAyarla(atki);
      if (yeniden) serit?.webContents.reload();
      if (kimlerDegisti && lumniOturum) merkezBaslat();
      await gorunumUygula();
      return ayarGorunumu();
    });
    ipcMain.handle("anahtar:yaz", (_e, yeni) => {
      const a = String(yeni ?? "").trim();
      if (!ANAHTAR_BICIMI.test(a)) return { ok: false, neden: "Bu bir Lumni bağlantı anahtarına benzemiyor (lumni_ssn_ ile başlar)." };
      anahtar = a;
      anahtarYaz(a);
      merkezBaslat();
      menuKur();
      return { ok: true, ...ayarGorunumu() };
    });
    // Twitch, YouTube, Social Stream Ninja: girilen biçim burada denetlenir (kanal adresi de olur).
    const PLATFORMLAR = {
      twitch: { coz: (g) => M.twitchKanali(g), yanlis: "Bu bir Twitch kanal adına benzemiyor (ör. kanaladi ya da twitch.tv/kanaladi)." },
      youtube: { coz: (g) => M.youtubeHedefi(g), yanlis: "Bu bir YouTube kanalına ya da yayın bağlantısına benzemiyor (ör. @kanaladi)." },
      ssn: { coz: (g) => M.ssnOturumu(g), yanlis: "Bu bir Social Stream Ninja oturum kimliğine benzemiyor." },
    };
    ipcMain.handle("platform:yaz", (_e, tur, girdi) => {
      const p = PLATFORMLAR[tur];
      if (!p) return { ok: false, neden: "Bilinmeyen platform." };
      const deger = p.coz(String(girdi ?? "").slice(0, 300));
      if (!deger) return { ok: false, neden: p.yanlis };
      if (tur === "ssn") {
        ssnOturum = deger;
        ssnYaz(deger);
      } else {
        ayar[tur] = deger;
        ayarYaz();
      }
      merkezBaslat();
      menuKur();
      return { ok: true, ...ayarGorunumu() };
    });
    ipcMain.handle("platform:sil", (_e, tur) => {
      if (tur === "ssn") {
        ssnOturum = null;
        ssnYaz(null);
      } else if (tur === "twitch" || tur === "youtube") {
        ayar[tur] = null;
        ayarYaz();
      } else return ayarGorunumu();
      merkezBaslat();
      menuKur();
      return ayarGorunumu();
    });
    ipcMain.handle("lumni:ac", () => {
      lumniGirisi();
      return ayarGorunumu();
    });
    ipcMain.handle("lumni:kapat", async () => {
      const o = lumniOturum;
      lumniOturum = null;
      lumniSurum++;
      oturumYaz(null);
      merkezBaslat();
      menuKur();
      if (o) await M.lumniOturumuKapat(o).catch(() => {});
      return ayarGorunumu();
    });
    ipcMain.handle("anahtar:sil", () => {
      anahtar = null;
      anahtarYaz(null);
      merkezBaslat();
      menuKur();
      return ayarGorunumu();
    });
    // --- uygulama içi güncelleme
    const { Guncelleyici } = require("./guncelleme.cjs");
    guncelleyici = new Guncelleyici({
      ayar: () => ayar.guncelleme,
      ayarla: (p) => {
        Object.assign(ayar.guncelleme, p);
        ayarYaz();
      },
      degisti: () => {
        menuKur();
        ayarDuyur();
      },
      duyur: (surum) => {
        if (Notification.isSupported()) {
          const n = new Notification({ title: "Tıpış güncellemesi hazır", body: `Yeni sürüm: ${surum}. Tepsi menüsünden «Güncelle», birkaç saniyede kurulur.` });
          n.on("click", ayarPenceresiAc);
          n.show();
        }
      },
    });
    guncelleyici.baslat();
    ipcMain.handle("guncelleme:denetle", () => guncelleyici.denetle(true).then(() => ayarGorunumu()));
    ipcMain.handle("guncelleme:kur", () => guncelleyici.kur().then(() => ayarGorunumu()));
    ipcMain.handle("guncelleme:otomatik", (_e, acik) => {
      ayar.guncelleme.denetle = !!acik;
      ayarYaz();
      guncelleyici.baslat();
      return ayarGorunumu();
    });
    ipcMain.handle("obs:kopyala", (_e, ne) => {
      if (obs) clipboard.writeText(ne === "komutlar" ? obs.komutAdresi() : obs.adres());
      return !!obs;
    });

    tepsi = new Tray(simge());
    await gorunumUygula();
    // İlk açılış (hiçbir sohbet bağlı değil) ya da kip değişimiyle yeniden açılış: ayar penceresi kendiliğinden açılır.
    const sohbetVar = anahtar || ayar.twitch || ayar.youtube || ssnOturum;
    if ((!sohbetVar && !DEMO) || process.argv.includes("--ayarlar")) ayarPenceresiAc();
    // Ekran değişince yalnız şeridin sınırı güncellenir (sayfa yeniden yüklenmez; sahne yerinde kalır).
    let ekranZamani = null;
    screen.on("display-metrics-changed", () => {
      clearTimeout(ekranZamani);
      ekranZamani = setTimeout(() => serit?.setBounds(seritSiniri()), 300);
    });
  });
  app.on("window-all-closed", () => {});
  app.on("before-quit", () => {
    guncelleyici?.durdur();
    hafiza?.bitir();
    merkez?.durdur();
    obsKapat();
  });
}
