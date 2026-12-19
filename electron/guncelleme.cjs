// Uygulama içi güncelleme (Pofuduk'un güncelleyicisinden uyarlandı): Tıpış'ın GitHub sürümlerinden.
//
// Her sürüm electron-builder'ın latest.yml (Windows), latest-mac.yml ve latest-linux.yml dosyalarını taşır: sürüm ve her
// dosyanın boyutu ile sha512'si. En yeni sürümün kopyası releases/latest/download'dan açılıştan bir dakika sonra ve altı
// saatte bir okunur (kişi ayarlardan kapatmadıysa). İstekle kişiye ya da bilgisayara dair hiçbir veri gitmez. Yeni sürüm
// yalnız DUYURULUR; kişi «Güncelle» deyince indirilir, sha512 ile doğrulanır, kurulur ve Tıpış yeniden açılır.
//   Windows (NSIS kurulum), Linux AppImage ve .deb (yönetici parolası polkit ile): electron-updater.
//   macOS: kurMac paketi kendisi değiştirir (indirilen .zip'teki uygulama da Developer ID imzalı ve Apple onaylı; imzasız
//   eski bir kopya da aynı yolla güncellenir).
//   Microsoft Store (process.windowsStore) ve Mac App Store (process.mas) kopyası: Store günceller, burada hiçbir şey
//   denetlenmez, sürümler sayfası da açılmaz.
//   Kendini değiştiremeyen kopya (kaynak koddan, .rpm, polkit'siz .deb, disk görüntüsünden açılan) sürümler sayfasını açar.

const { app, shell, net } = require("electron");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const { Readable } = require("node:stream");

const KAYNAK = "https://github.com/ipeq32/tipis/releases/latest/download";
const SAYFA = "https://github.com/ipeq32/tipis/releases/latest";
const ILK_DENETIM_MS = 60_000;
const ARALIK_MS = 6 * 3600_000;
// TIPIS_GUNCELLEME_KAYNAGI: denemelerde yeni sürüm yerel bir klasörden sunulur.
const kaynak = () => process.env.TIPIS_GUNCELLEME_KAYNAGI || KAYNAK;

function yoldaMi(komut) {
  return (process.env.PATH || "").split(path.delimiter).some((d) => {
    try {
      fs.accessSync(path.join(d, komut), fs.constants.X_OK);
      return true;
    } catch {
      return false;
    }
  });
}

function macPaketi() {
  const b = path.resolve(process.execPath, "..", "..", "..");
  return b.endsWith(".app") ? b : null;
}

/** Bu kopya kendini nasıl güncelleyebilir: nsis | appimage | deb | mac | store (Store günceller) | elle (sürümler sayfası). */
function kurulumTuru() {
  if (!app.isPackaged) return "elle";
  if (process.windowsStore || process.mas) return "store";
  if (process.platform === "win32") {
    try {
      return fs.readdirSync(path.dirname(process.execPath)).some((n) => /^Uninstall .*\.exe$/i.test(n)) ? "nsis" : "elle";
    } catch {
      return "elle";
    }
  }
  if (process.platform === "darwin") {
    const b = macPaketi();
    if (!b || b.startsWith("/Volumes/")) return "elle"; // disk görüntüsünden açılmış
    try {
      fs.accessSync(path.dirname(b), fs.constants.W_OK);
      return "mac";
    } catch {
      return "elle";
    }
  }
  if (process.env.APPIMAGE) {
    try {
      fs.accessSync(path.dirname(process.env.APPIMAGE), fs.constants.W_OK);
      return "appimage";
    } catch {
      return "elle";
    }
  }
  let tur = "";
  try {
    tur = fs.readFileSync(path.join(process.resourcesPath, "package-type"), "utf8").trim();
  } catch {}
  // .rpm gerçek bir sistemde henüz denenmedi: sürümler sayfası
  return tur === "deb" && yoldaMi("pkexec") ? "deb" : "elle";
}

class Guncelleyici {
  /** ayar(): { denetle, duyurulan }, ayarla(patch), degisti(durum), duyur(surum): yeni sürüm bir kez duyurulur. */
  constructor({ ayar, ayarla, degisti, duyur }) {
    this.ayar = ayar;
    this.ayarla = ayarla;
    this.degisti = degisti;
    this.duyur = duyur;
    this.tur = kurulumTuru();
    this.durum = { durum: this.tur === "store" ? "store" : "bos", surum: app.getVersion(), tur: this.tur, sayfa: SAYFA,
                   magaza: process.mas ? "App Store" : "Microsoft Store" };
    this.gu = null;
    this.bilgi = null;
  }

  acik() {
    return app.isPackaged && this.tur !== "store" && this.ayar().denetle !== false;
  }
  koy(p) {
    this.durum = { ...this.durum, ...p };
    try {
      this.degisti?.(this.durum);
    } catch {}
  }

  baslat() {
    this.durdur();
    if (!this.acik()) return;
    this.ilk = setTimeout(() => this.denetle(), ILK_DENETIM_MS);
    this.zaman = setInterval(() => this.denetle(), ARALIK_MS);
  }
  durdur() {
    clearTimeout(this.ilk);
    clearInterval(this.zaman);
  }

  yukle() {
    if (this.gu) return this.gu;
    const { autoUpdater } = require("electron-updater");
    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = false;
    autoUpdater.allowDowngrade = false;
    autoUpdater.allowPrerelease = false;
    autoUpdater.disableDifferentialDownload = true; // önceki sürümün blockmap'i yeni sürümde yok: her zaman bütün dosya
    autoUpdater.logger = process.env.TIPIS_HATA_AYIKLAMA ? console : null;
    autoUpdater.setFeedURL({ provider: "generic", url: kaynak() });
    autoUpdater.on("download-progress", (p) => this.koy({ durum: "iniyor", yuzde: Math.round(p.percent || 0) }));
    autoUpdater.on("error", (e) => {
      if (this.durum.durum === "iniyor" || this.durum.durum === "kuruluyor") this.hata(e);
    });
    this.gu = autoUpdater;
    return autoUpdater;
  }

  /** elle: ayarlardan istendi (güncel / hata gösterilir); değilse sessiz. */
  async denetle(elle = false) {
    if (this.tur === "store") return this.durum;
    if (!app.isPackaged) {
      if (elle) this.koy({ durum: "hata", hata: "Kaynak koddan çalışıyor: güncellemek için git pull yeterli." });
      return this.durum;
    }
    if (["denetleniyor", "iniyor", "kuruluyor"].includes(this.durum.durum)) return this.durum;
    const once = this.durum.durum;
    this.koy({ durum: "denetleniyor", hata: "" });
    try {
      if (this.tur === "elle") {
        // Kendini değiştiremeyen kopya (rpm, klasör): electron-updater sessiz kalır; sürüm yml'den okunur, «Güncelle»
        // sürümler sayfasını açar.
        const yeni = await ymlSurumu();
        if (yeni && dahaYeni(yeni, app.getVersion())) {
          this.bilgi = { version: yeni };
          this.koy({ durum: "var", yeni, denetlendi: Date.now() });
          if (this.ayar().duyurulan !== yeni) {
            this.ayarla({ duyurulan: yeni });
            this.duyur?.(yeni);
          }
        } else this.koy({ durum: "guncel", denetlendi: Date.now() });
        return this.durum;
      }
      const r = await this.yukle().checkForUpdates();
      const bilgi = r?.updateInfo;
      if (!r?.isUpdateAvailable || !bilgi?.version) {
        this.koy({ durum: "guncel", denetlendi: Date.now() });
        return this.durum;
      }
      this.bilgi = bilgi;
      this.koy({ durum: "var", yeni: bilgi.version, denetlendi: Date.now() });
      if (this.ayar().duyurulan !== bilgi.version) {
        this.ayarla({ duyurulan: bilgi.version });
        this.duyur?.(bilgi.version);
      }
    } catch (e) {
      // çevrimdışı, kaynak yok ya da bozuk, bu sistem için dosya yok: güncelleme yok
      if (elle) this.hata(e);
      else this.koy({ durum: once === "var" ? "var" : "bos" });
    }
    return this.durum;
  }

  /** Duyurulan sürümü indir, doğrula, kur, yeniden aç. */
  async kur() {
    if (this.tur === "store" || (this.durum.durum !== "var" && this.durum.durum !== "hata")) return this.durum;
    if (!this.bilgi) {
      await this.denetle(true);
      if (this.durum.durum !== "var") return this.durum;
    }
    if (this.tur === "elle") {
      shell.openExternal(SAYFA);
      return this.durum;
    }
    this.koy({ durum: "iniyor", yuzde: 0, hata: "" });
    try {
      if (this.tur === "mac") return await this.kurMac();
      await this.gu.downloadUpdate();
      this.koy({ durum: "kuruluyor" });
      if (this.tur === "appimage") return this.kurAppImage();
      // sessiz kurulum, ardından yeniden aç; .deb'de parola reddedilirse bu kopya çalışmaya devam eder, hata söylenir
      setImmediate(() => this.gu.quitAndInstall(true, true));
    } catch (e) {
      this.hata(e);
    }
    return this.durum;
  }

  hata(e) {
    this.koy({ durum: "hata", hata: anlasilir(e) });
  }

  // AppImage: indirilen (sha512 ile doğrulanmış) dosya eskisinin yerine geçer: eski adda sürüm varsa yeni dosyanın
  // adıyla, yoksa eski adla. Küçük bir bash betiği, bu kopya kapanınca yenisini açar (Pofuduk'ta ölçülen dersler:
  // electron-updater'ın kendi AppImage kurulumu ve Electron'un relaunch'u eski bağlı klasörde takılıyordu).
  kurAppImage() {
    const eski = process.env.APPIMAGE;
    const dosya = this.gu.installerPath;
    const kayit = (this.bilgi.files || []).find((f) => f.url.endsWith(".AppImage"));
    if (!eski || !dosya || !kayit) throw new Error("Güncelleme dosyası bulunamadı.");
    const ad = path.basename(new URL(kayit.url, "file:///").pathname);
    const hedef = /\d+\.\d+\.\d+/.test(path.basename(eski)) ? path.join(path.dirname(eski), ad) : eski;
    const gecici = path.join(path.dirname(hedef), `.${ad}.yeni`);
    try {
      fs.renameSync(dosya, gecici);
    } catch {
      fs.copyFileSync(dosya, gecici);
      fs.rmSync(dosya, { force: true });
    }
    fs.chmodSync(gecici, 0o755);
    fs.renameSync(gecici, hedef);
    if (hedef !== eski) fs.rmSync(eski, { force: true });
    const env = { ...process.env, TIPIS_PID: String(process.pid), TIPIS_YENI: hedef };
    for (const k of ["APPIMAGE", "APPDIR", "ARGV0", "OWD", "TIPIS_YENIDEN"]) delete env[k];
    spawn("/bin/bash", ["-c", [
      'for f in /proc/$$/fd/*; do n=${f##*/}; [ "$n" -gt 2 ] 2>/dev/null && eval "exec $n>&-"; done',
      'while kill -0 "$TIPIS_PID" 2>/dev/null; do sleep 0.3; done',
      'unset TIPIS_PID; exec "$TIPIS_YENI" --ozone-platform=x11',
    ].join("\n")], { detached: true, stdio: "ignore", cwd: "/", env }).unref();
    setImmediate(() => app.quit());
    return this.durum;
  }

  // macOS: bu mimarinin .zip'i (latest-mac.yml), sha512 ile doğrulanır, uygulamanın yanına açılır; Tıpış kapanınca küçük
  // bir betik paketleri değiştirip yenisini açar. Değiştirme olmazsa eski paket geri konur ve açılır.
  async kurMac() {
    const mimari = process.arch;
    const dosyalar = this.bilgi.files || [];
    const dosya =
      dosyalar.find((f) => f.url.endsWith(".zip") && f.url.includes(`-${mimari}`)) ||
      (mimari === "x64" ? dosyalar.find((f) => f.url.endsWith(".zip") && !f.url.includes("arm64")) : null);
    if (!dosya) throw new Error(`Bu Mac için (${mimari}) güncelleme dosyası yok.`);
    const kok = kaynak().replace(/\/?$/, "/");
    const klasor = fs.mkdtempSync(path.join(os.tmpdir(), "tipis-guncelleme-"));
    const zip = path.join(klasor, path.basename(dosya.url));
    const cevap = await net.fetch(new URL(dosya.url, kok).toString());
    if (!cevap.ok) throw new Error(`İndirilemedi (HTTP ${cevap.status}).`);
    const toplam = Number(cevap.headers.get("content-length")) || dosya.size || 0;
    const ozet = crypto.createHash("sha512");
    let gelen = 0;
    await new Promise((coz, red) => {
      const cikis = fs.createWriteStream(zip);
      const govde = Readable.fromWeb(cevap.body);
      govde.on("data", (c) => {
        ozet.update(c);
        gelen += c.length;
        if (toplam) this.koy({ durum: "iniyor", yuzde: Math.min(99, Math.round((gelen / toplam) * 100)) });
      });
      govde.on("error", red);
      cikis.on("error", red);
      cikis.on("finish", coz);
      govde.pipe(cikis);
    });
    if (dosya.sha512 && ozet.digest("base64") !== dosya.sha512) throw new Error("İndirilen dosya doğrulanamadı (sha512 tutmuyor).");
    this.koy({ durum: "kuruluyor" });
    const acilan = path.join(klasor, "yeni");
    await calistir("/usr/bin/ditto", ["-x", "-k", zip, acilan]);
    const yeniApp = fs.readdirSync(acilan).find((n) => n.endsWith(".app"));
    if (!yeniApp) throw new Error("Güncelleme dosyasında uygulama yok.");
    const paket = macPaketi();
    const betik = [
      'while kill -0 "$PID" 2>/dev/null; do sleep 0.3; done',
      'rm -rf "$ESKI"',
      'if mv "$APP" "$ESKI" && mv "$YENI" "$APP"; then rm -rf "$ESKI"; else [ -d "$APP" ] || mv "$ESKI" "$APP"; fi',
      'xattr -dr com.apple.quarantine "$APP" 2>/dev/null',
      'open "$APP"',
      'rm -rf "$KLASOR"',
    ].join("\n");
    spawn("/bin/sh", ["-c", betik], {
      detached: true,
      stdio: "ignore",
      env: { ...process.env, PID: String(process.pid), APP: paket, YENI: path.join(acilan, yeniApp), ESKI: `${paket}.eski`, KLASOR: klasor },
    }).unref();
    setImmediate(() => app.quit());
    return this.durum;
  }
}

/** «1.2.10» > «1.2.9» gibi sayısal sürüm karşılaştırması. */
function dahaYeni(a, b) {
  const x = String(a).split(/[.+-]/).map(Number);
  const y = String(b).split(/[.+-]/).map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
}

/** Bu sistemin latest*.yml dosyasındaki sürüm (kendini güncelleyemeyen kopyaya haber vermek için). */
async function ymlSurumu() {
  const ad = process.platform === "win32" ? "latest.yml" : process.platform === "darwin" ? "latest-mac.yml" : "latest-linux.yml";
  const r = await net.fetch(`${kaynak().replace(/\/+$/, "")}/${ad}`);
  if (!r.ok) throw new Error(`${ad} ${r.status}`);
  return /^version:\s*['"]?([0-9][^'"\s]*)/m.exec(await r.text())?.[1] ?? null;
}

function calistir(komut, argv) {
  return new Promise((coz, red) => {
    const p = spawn(komut, argv, { stdio: "ignore" });
    p.on("error", red);
    p.on("exit", (kod) => (kod === 0 ? coz() : red(new Error(`${path.basename(komut)} ${kod} ile bitti.`))));
  });
}

function anlasilir(e) {
  const m = String(e?.message || e || "");
  if (/ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ETIMEDOUT|ERR_INTERNET_DISCONNECTED|ERR_NAME_NOT_RESOLVED|net::/i.test(m)) return "İnternete ulaşılamadı.";
  if (/sha512|checksum/i.test(m)) return "İndirilen dosya doğrulanamadı.";
  if (/not authorized|authentication agent|dismissed|exited with code (126|127)\b/i.test(m)) return "Yönetici izni alınamadı. İstersen dosyayı sürümler sayfasından kurabilirsin.";
  if (/exited with code \d+/i.test(m)) return "Kurulum tamamlanamadı. İstersen dosyayı sürümler sayfasından kurabilirsin.";
  if (/\b404\b|Cannot find channel|latest[-a-z]*\.yml/i.test(m)) return "Bu sistem için güncelleme bilgisi bulunamadı.";
  return m.split("\n")[0].slice(0, 200) || "Bilinmeyen hata.";
}

module.exports = { Guncelleyici, kurulumTuru, dahaYeni, SAYFA };
