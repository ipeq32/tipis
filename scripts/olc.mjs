#!/usr/bin/env node
// İşlemci ve bellek ölçümü (Linux): Electron şeridini gerçek ekranda açar, süreç ağacının TAMAMINI (ana süreç,
// çizim, GPU, ağ yardımcısı) /proc'tan ölçer. Senaryolar: yoğun sohbet, olağan akşam, herkes uyurken.
//
//   npm run build && node scripts/olc.mjs            # üç senaryo, her biri 40 sn
//   node scripts/olc.mjs --sure=20 --senaryo=yogun
//
// Çıktı: olcum/olcum-<zaman>.json + özet tablo. "tek çekirdek %" = süreçlerin toplam işlemci zamanı / geçen süre;
// "toplam %" = bunun çekirdek sayısına bölümü (Windows Görev Yöneticisi ve KDE sistem izleyicisi böyle gösterir).

import { spawn } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const kok = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (ad, vars) => process.argv.find((a) => a.startsWith(`--${ad}=`))?.split("=").slice(1).join("=") ?? vars;
const SURE = Number(arg("sure", 40));
const ISINMA = Number(arg("isinma", 8));
const CEKIRDEK = os.cpus().length;
// --kabuk=electron (varsayılan) | tauri (src-tauri/target/release/tipis-hafif, Electron'suz deneme)
const KABUK = arg("kabuk", "electron");
const TAURI = path.join(kok, "src-tauri", "target", "release", process.platform === "win32" ? "tipis-hafif.exe" : "tipis-hafif");
const TIK = 100; // getconf CLK_TCK

const SENARYOLAR = {
  yogun: { ad: "Yoğun sohbet: 16 hayvan, saniyede ~1 mesaj, kapışma/dans açık", sorgu: "kaynak=sayfa&demo=1&selam=1&kisi=16&aralik=1" },
  sel: { ad: "Kalabalık yayın (Twitch, YouTube): 40 kişi, saniyede 8 söz (söz sınırının tavanı)", sorgu: "kaynak=sayfa&demo=1&selam=1&kisi=40&aralik=0.125" },
  ifade: { ad: "Kalabalık yayın, ifadelerle: sel + sözlerin yarısında hareketli ifade (en çok 3 balon oynar)", sorgu: "kaynak=sayfa&demo=1&selam=1&kisi=40&aralik=0.125&simge=1" },
  parti: { ad: "Yoğun sohbet + yayıncı partisi sahnenin izin verdiği sıklıkta (20 sn'de bir, 8 sn dans, fişek, konfeti)", sorgu: "kaynak=sayfa&demo=1&selam=1&kisi=16&aralik=1&parti=5" },
  olagan: { ad: "Olağan akşam: 8 hayvan, ~2.4 sn'de bir mesaj", sorgu: "kaynak=sayfa&demo=1&selam=1&kisi=8&aralik=2.4" },
  uyku: { ad: "Herkes uyuyor: 12 hayvan, mesaj yok", sorgu: "kaynak=sayfa&demo=1&selam=1&kisi=12&aralik=100000&uyku=4" },
  masaustu: { ad: "Uygulamanın kendisi: masaüstü şeridi, olaylar ana süreçten (demo, 8 kişi)", sorgu: "", ayar: { gorunum: "masaustu" } },
  obs: { ad: "OBS kipi: şerit yok; yalnız olay merkezi + yerel sunucu (çizimi OBS yapar)", sorgu: "", ayar: { gorunum: "obs", obsPort: 43192 } },
};

if (!fs.existsSync(path.join(kok, "dist", "index.html"))) {
  console.error("Önce derle: npm run build");
  process.exit(1);
}

function surecAgaci(kokPid) {
  const ebeveyn = new Map();
  for (const d of fs.readdirSync("/proc")) {
    if (!/^\d+$/.test(d)) continue;
    try {
      const st = fs.readFileSync(`/proc/${d}/stat`, "utf8");
      const ppid = Number(st.slice(st.lastIndexOf(")") + 2).split(" ")[1]);
      ebeveyn.set(Number(d), ppid);
    } catch {}
  }
  const agac = new Set([kokPid]);
  let degisti = true;
  while (degisti) {
    degisti = false;
    for (const [pid, pp] of ebeveyn) if (agac.has(pp) && !agac.has(pid)) (agac.add(pid), (degisti = true));
  }
  return [...agac];
}

function islemciTiki(pid) {
  try {
    const st = fs.readFileSync(`/proc/${pid}/stat`, "utf8");
    const f = st.slice(st.lastIndexOf(")") + 2).split(" ");
    return Number(f[11]) + Number(f[12]); // utime + stime
  } catch {
    return 0;
  }
}

function bellek(pid) {
  try {
    const s = fs.readFileSync(`/proc/${pid}/smaps_rollup`, "utf8");
    const al = (ad) => Number(new RegExp(`^${ad}:\\s+(\\d+)`, "m").exec(s)?.[1] ?? 0);
    return { pss: al("Pss"), rss: al("Rss") };
  } catch {
    return { pss: 0, rss: 0 };
  }
}

function ad(pid) {
  try {
    const c = fs.readFileSync(`/proc/${pid}/cmdline`, "utf8");
    const tur = /--type=(\S+)/.exec(c)?.[1];
    if (!tur) {
      const komut = fs.readFileSync(`/proc/${pid}/comm`, "utf8").trim();
      return /electron|tipis-hafif/i.test(komut) ? "ana" : komut;
    }
    if (tur === "utility") return `yardımcı:${/--utility-sub-type=([\w.]+)/.exec(c)?.[1]?.split(".").slice(-2).join(".") ?? "?"}`;
    return tur === "renderer" ? "çizim (sayfa)" : tur === "gpu-process" ? "gpu" : tur;
  } catch {
    return "?";
  }
}

const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

/** Sayfadaki kare sayacını hata ayıklama kanalından oku (gerçekten çiziyor mu). */
async function kareSayisi(port) {
  try {
    const liste = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    const sayfa = liste.find((x) => x.type === "page" && x.url.includes("index.html"));
    if (!sayfa) return null;
    const ws = new WebSocket(sayfa.webSocketDebuggerUrl);
    await new Promise((r, h) => ((ws.onopen = r), (ws.onerror = h)));
    const cevap = new Promise((r) => (ws.onmessage = (m) => r(JSON.parse(String(m.data)))));
    ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression: "[window.tipis.cizici.kareSayisi, window.tipis.dunya.hayvanlar.size]", returnByValue: true } }));
    const c = await cevap;
    ws.close();
    return c.result?.result?.value ?? null;
  } catch {
    return null;
  }
}

/** Sayfanın kare bildirimini (WebKit) dinleyen küçük sunucu. */
function bildirimSunucusu() {
  const son = { n: null, h: null };
  const sunucu = http.createServer((q, c) => {
    const u = new URL(q.url ?? "/", "http://127.0.0.1");
    if (u.pathname === "/kare") {
      son.n = Number(u.searchParams.get("n"));
      son.h = Number(u.searchParams.get("h"));
    }
    c.writeHead(204).end();
  });
  return new Promise((coz) => sunucu.listen(0, "127.0.0.1", () => coz({ son, port: sunucu.address().port, kapat: () => sunucu.close() })));
}

async function olc(anahtar, s) {
  const ayar = fs.mkdtempSync(path.join(os.tmpdir(), "tipis-olcum-"));
  fs.writeFileSync(path.join(ayar, "ayarlar.json"), JSON.stringify({ demo: true, kanal: "", ...(s.ayar ?? {}) }));
  const mesa = "/usr/share/glvnd/egl_vendor.d/50_mesa.json";
  const port = 9300 + Math.floor(Math.random() * 500);
  const env = { ...process.env, TIPIS_AYAR_KLASORU: ayar, TIPIS_YENIDEN: String(Date.now()), TIPIS_HATA_AYIKLAMA: String(port) };
  // --mesa=0: GPU seçimini sisteme bırak (çift GPU'lu makinede ayrık GPU). Varsayılan: tümleşik GPU (Mesa), uygulamanın kendi seçimi.
  if (arg("mesa", "1") !== "0" && fs.existsSync(mesa)) Object.assign(env, { __GLX_VENDOR_LIBRARY_NAME: "mesa", __EGL_VENDOR_LIBRARY_FILENAMES: mesa });
  const elektron = path.join(kok, "node_modules", "electron", "dist", process.platform === "win32" ? "electron.exe" : "electron");
  const bildirim = KABUK === "tauri" ? await bildirimSunucusu() : null;
  const c = bildirim
    ? spawn(TAURI, [], { env: { ...env, TIPIS_SORGU: `${s.sorgu}&olcumAdresi=http://127.0.0.1:${bildirim.port}` }, stdio: "ignore" })
    : spawn(elektron, [kok, "--ozone-platform=x11", ...(s.ayar ? ["--demo"] : []), ...(s.sorgu ? [`--sorgu=${s.sorgu}`] : [])], { env, stdio: "ignore" });
  await bekle(ISINMA * 1000);

  const agac0 = surecAgaci(c.pid);
  const t0 = process.hrtime.bigint();
  const tik0 = new Map(agac0.map((p) => [p, islemciTiki(p)]));
  const kare0 = bildirim ? [bildirim.son.n, bildirim.son.h] : await kareSayisi(port);
  const ornekler = [];
  for (let i = 0; i < SURE; i++) {
    await bekle(1000);
    const agac = surecAgaci(c.pid);
    let pss = 0, rss = 0;
    for (const p of agac) {
      const b = bellek(p);
      pss += b.pss;
      rss += b.rss;
    }
    ornekler.push({ pss, rss });
  }
  const agac1 = surecAgaci(c.pid);
  const t1 = process.hrtime.bigint();
  const kare1 = bildirim ? [bildirim.son.n, bildirim.son.h] : await kareSayisi(port);
  bildirim?.kapat();
  const sn = Number(t1 - t0) / 1e9;
  const surecler = agac1.map((p) => {
    const d = islemciTiki(p) - (tik0.get(p) ?? 0);
    const b = bellek(p);
    return { pid: p, tur: ad(p), tekCekirdekYuzde: +((d / TIK / sn) * 100).toFixed(2), pssMB: +(b.pss / 1024).toFixed(1) };
  });
  c.kill("SIGTERM");
  await bekle(800);
  fs.rmSync(ayar, { recursive: true, force: true });

  const toplamTek = surecler.reduce((a, s) => a + s.tekCekirdekYuzde, 0);
  const ort = (k) => ornekler.reduce((a, o) => a + o[k], 0) / ornekler.length / 1024;
  return {
    senaryo: anahtar,
    aciklama: s.ad,
    sureSn: +sn.toFixed(1),
    karePerSn: kare0?.[0] != null && kare1?.[0] != null ? +((kare1[0] - kare0[0]) / sn).toFixed(1) : null,
    hayvan: kare1?.[1] ?? null,
    tekCekirdekYuzde: +toplamTek.toFixed(2),
    toplamYuzde: +(toplamTek / CEKIRDEK).toFixed(3),
    pssOrtMB: +ort("pss").toFixed(1),
    rssOrtMB: +ort("rss").toFixed(1),
    surecler: surecler.sort((a, b) => b.tekCekirdekYuzde - a.tekCekirdekYuzde),
  };
}

const secili = arg("senaryo", "yogun,olagan,uyku").split(",");
const sonuc = { zaman: new Date().toISOString(), kabuk: KABUK, cekirdek: CEKIRDEK, cpu: os.cpus()[0]?.model, bellekGB: +(os.totalmem() / 2 ** 30).toFixed(1), olcumler: [] };
for (const k of secili) {
  if (!SENARYOLAR[k]) continue;
  if (KABUK === "tauri" && SENARYOLAR[k].ayar) continue; // uygulama kipleri yalnız Electron kabuğunda
  process.stdout.write(`Ölçülüyor: ${SENARYOLAR[k].ad} (${SURE} sn)…\n`);
  sonuc.olcumler.push(await olc(k, SENARYOLAR[k]));
}
fs.mkdirSync(path.join(kok, "olcum"), { recursive: true });
const dosya = path.join(kok, "olcum", `olcum-${sonuc.zaman.replace(/[:.]/g, "-")}.json`);
fs.writeFileSync(dosya, JSON.stringify(sonuc, null, 2));

console.log(`\n${sonuc.cpu} · ${CEKIRDEK} çekirdek · ${sonuc.bellekGB} GB`);
console.log("senaryo   tek çekirdek %   toplam %   PSS MB (ort)   RSS MB (ort)   kare/sn   hayvan");
for (const o of sonuc.olcumler) {
  console.log(`${o.senaryo.padEnd(9)} ${String(o.tekCekirdekYuzde).padStart(14)} ${String(o.toplamYuzde).padStart(10)} ${String(o.pssOrtMB).padStart(14)} ${String(o.rssOrtMB).padStart(14)} ${String(o.karePerSn).padStart(9)} ${String(o.hayvan).padStart(8)}`);
  for (const p of o.surecler.filter((x) => x.tekCekirdekYuzde > 0.05 || x.pssMB > 5)) console.log(`            ${p.tur.padEnd(14)} ${String(p.tekCekirdekYuzde).padStart(6)} %   ${p.pssMB} MB`);
}
console.log(`\nAyrıntı: ${path.relative(kok, dosya)}`);
