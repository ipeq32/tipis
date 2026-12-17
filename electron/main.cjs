// Tıpış masaüstü: olay merkezi (Lumni ya da demo, tek bağlantı) + gösterim:
//   - masaüstü şeridi: ekranın altında saydam, tıklamaları arkaya geçiren pencere
//   - OBS kipi: 127.0.0.1 üzerinde küçük sunucu; OBS «Tarayıcı kaynağı» bu adresi açar, çizimi OBS yapar
//   - ikisi birden
// Lumni oturumu kişinin kendi girişinden gelir (lumni-giris.cjs) ve bu bilgisayarda şifreli saklanır.
//
// Elle denemeler:
//   electron . --demo                    demo sohbetle aç
//   electron . --kare=/yol/kare.png      ekrana pencere açmadan bir kare çizip PNG yazar (--bekle=ms, --sorgu=a=1&b=2,
//                                        --boyut=GxY, --adres=URL, --kaydir=px, --js=kod)

const { app, BrowserWindow, Menu, Tray, clipboard, ipcMain, nativeImage, safeStorage, screen } = require("electron");
const fs = require("node:fs");
const path = require("node:path");

const IS_LINUX = process.platform === "linux";
const IS_WIN = process.platform === "win32";
const arg = (ad) => process.argv.find((a) => a.startsWith(`--${ad}=`))?.slice(ad.length + 3) ?? null;
const KARE = arg("kare");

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
  if ((x11Gerek || mesaGerek) && !yenidenAcildi && !KARE) {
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
const VARSAYILAN = { kanal: "", demo: true, boy: 96, yukseklik: 320, hayvan: 24, kalite: "yuksek", gorunur: true, gorunum: "masaustu", obsPort: 43117 };
let klasor = null;
let ayar = { ...VARSAYILAN };

function ayarOku() {
  try {
    const a = { ...VARSAYILAN, ...JSON.parse(fs.readFileSync(path.join(klasor, "ayarlar.json"), "utf8")) };
    if (!GORUNUMLER.includes(a.gorunum)) a.gorunum = "masaustu";
    return a;
  } catch {
    return { ...VARSAYILAN };
  }
}
function ayarYaz() {
  fs.mkdirSync(klasor, { recursive: true });
  fs.writeFileSync(path.join(klasor, "ayarlar.json"), JSON.stringify(ayar, null, 2));
}

// --- Lumni oturumu: işletim sisteminin anahtar zinciriyle şifreli (safeStorage). Şifreleme yoksa düz, yalnız kişiye açık.
const oturumYolu = () => path.join(klasor, "lumni-oturum.bin");
function oturumOku() {
  try {
    const ham = fs.readFileSync(oturumYolu());
    const metin = safeStorage.isEncryptionAvailable() && ham[0] !== 0x7b ? safeStorage.decryptString(ham) : ham.toString("utf8");
    const o = JSON.parse(metin);
    return o?.url && o?.anahtar && o?.erisim && o?.yenileme ? o : null;
  } catch {
    return null;
  }
}
function oturumYaz(o) {
  fs.mkdirSync(klasor, { recursive: true });
  if (!o) return fs.rmSync(oturumYolu(), { force: true });
  const metin = JSON.stringify(o);
  const veri = safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(metin) : Buffer.from(metin, "utf8");
  // Yarım yazılmış dosya oturumu bozmasın: geçici dosyaya yaz, sonra yerine taşı.
  const gecici = `${oturumYolu()}.${process.pid}.gecici`;
  fs.writeFileSync(gecici, veri, { mode: 0o600 });
  fs.renameSync(gecici, oturumYolu());
}

// ------------------------------------------------------------------------------------------------ merkez

let merkez = null;
let lumni = null; // { url, anahtar, erisim, yenileme, kim }
let oturumNesli = 0;

function merkezBaslat() {
  // Her bağlantının kendi nesli: durdurulmuş eski bağlantının geç gelen oturum bildirimi yenisinin üstüne yazmasın.
  const nesil = ++oturumNesli;
  const baglanti = lumni
    ? {
        url: lumni.url,
        anahtar: lumni.anahtar,
        oturum: { erisim: lumni.erisim, yenileme: lumni.yenileme },
        oturumDegisti: (o) => {
          if (nesil !== oturumNesli) return;
          if (!o) {
            lumni = null;
            oturumYaz(null);
            menuKur();
            return;
          }
          lumni = { ...lumni, erisim: o.erisim, yenileme: o.yenileme };
          oturumYaz(lumni);
        },
      }
    : null;
  const demo = !!ayar.demo || !ayar.kanal || !lumni || process.argv.includes("--demo");
  merkez.baslat({ demo, kanal: ayar.kanal, baglanti });
}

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
    app.relaunch({ execPath: process.env.APPIMAGE || process.execPath, args: process.argv.slice(1) });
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
    width: 460,
    height: 720,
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

function ayarGorunumu() {
  return {
    ayar: { kanal: ayar.kanal, demo: ayar.demo, boy: ayar.boy, gorunum: ayar.gorunum, kalite: ayar.kalite },
    lumni: lumni ? { kim: lumni.kim } : null,
    durum: merkez.durum,
    obsAdresi: obs?.adres() ?? null,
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
  if (d.tip === "baglaniyor") return "Lumni'ye bağlanıyor…";
  return d.kanalAdi === "Demo sohbet" ? "Demo sohbet" : `Kanal: ${d.kanalAdi}`;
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
    { label: lumni ? `Lumni: ${lumni.kim} olarak bağlı` : "Lumni'ye bağlı değil", enabled: false },
    { label: "Ayarlar ve Lumni bağlantısı…", click: ayarPenceresiAc },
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
} else if (!app.requestSingleInstanceLock()) {
  app.exit(0);
} else {
  app.on("second-instance", () => ayarPenceresiAc());
  app.whenReady().then(async () => {
    klasor = process.env.TIPIS_AYAR_KLASORU || app.getPath("userData");
    ayar = ayarOku();
    lumni = oturumOku();
    const { Merkez } = require(path.join(KOK, "dist-merkez", "merkez.cjs"));
    merkez = new Merkez();
    merkez.dinle({ olay: () => {}, durum: () => (menuKur(), ayarDuyur()) });
    merkezBaslat();

    const giris = require("./lumni-giris.cjs");
    ipcMain.handle("ayar:oku", () => ayarGorunumu());
    ipcMain.handle("ayar:yaz", async (_e, yeni) => {
      const kanal = String(yeni?.kanal ?? "").trim().slice(0, 64);
      const demo = !!yeni?.demo;
      const kaynakDegisti = kanal !== ayar.kanal || demo !== !!ayar.demo;
      const boy = [72, 96, 128].includes(Number(yeni?.boy)) ? Number(yeni.boy) : ayar.boy;
      const gorunum = GORUNUMLER.includes(yeni?.gorunum) ? yeni.gorunum : ayar.gorunum;
      const boyDegisti = boy !== ayar.boy;
      Object.assign(ayar, { kanal, demo, boy, gorunum });
      ayarYaz();
      if (kaynakDegisti) merkezBaslat();
      if (boyDegisti) serit?.webContents.reload();
      await gorunumUygula();
      return ayarGorunumu();
    });
    ipcMain.handle("lumni:ac", () => giris.ac(ayarPenceresi));
    ipcMain.handle("lumni:al", async () => {
      try {
        lumni = await giris.al();
        oturumYaz(lumni);
        merkezBaslat();
        menuKur();
        return { ok: true, ...ayarGorunumu() };
      } catch (h) {
        return { ok: false, neden: h instanceof Error ? h.message : String(h) };
      }
    });
    ipcMain.handle("lumni:cik", async () => {
      lumni = null;
      oturumYaz(null);
      await giris.temizle();
      merkezBaslat();
      menuKur();
      return ayarGorunumu();
    });
    ipcMain.handle("obs:kopyala", () => {
      if (obs) clipboard.writeText(obs.adres());
      return !!obs;
    });

    tepsi = new Tray(simge());
    await gorunumUygula();
    // Ekran değişince yalnız şeridin sınırı güncellenir (sayfa yeniden yüklenmez; sahne yerinde kalır).
    let ekranZamani = null;
    screen.on("display-metrics-changed", () => {
      clearTimeout(ekranZamani);
      ekranZamani = setTimeout(() => serit?.setBounds(seritSiniri()), 300);
    });
  });
  app.on("window-all-closed", () => {});
  app.on("before-quit", () => {
    merkez?.durdur();
    obsKapat();
  });
}
