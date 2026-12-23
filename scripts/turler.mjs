#!/usr/bin/env node
// 36 türün saydam görselleri (site galerisi): oyunun kendi çizicisiyle, ekrana pencere açmadan.
//   npm run build && npm run turler        → site/public/img/turler/<tur>.webp
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const kok = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TURLER = ["ayi", "kedi", "domuz", "tavsan", "sincap", "kopek", "kaplan", "panda", "aslan", "tilki", "inek", "rakun", "maymun", "geyik", "fil", "suaygiri", "boga", "koala", "at", "gergedan", "zebra", "tekboynuz", "koyun", "buldok", "ren", "terrier", "esek", "tembel", "fok", "kartal", "serce", "kanarya", "baykus", "penguen", "papagan", "kurt"];
const cikis = path.join(kok, "site", "public", "img", "turler");
fs.mkdirSync(cikis, { recursive: true });
const gecici = fs.mkdtempSync(path.join(os.tmpdir(), "tipis-tur-"));
const elektron = path.join(kok, "node_modules", "electron", "dist", "electron");
for (const tur of process.argv.slice(2).length ? process.argv.slice(2) : TURLER) {
  const png = path.join(gecici, `${tur}.png`);
  execFileSync(elektron, [kok, `--kare=${png}`, "--bekle=1800", "--boyut=240x270", `--sorgu=vitrin=${tur}&etiketsiz=1&boy=170&evre=4`], { stdio: "ignore" });
  execFileSync("magick", [png, "-trim", "+repage", "-resize", "200x230>", "-quality", "86", "-define", "webp:alpha-quality=90", path.join(cikis, `${tur}.webp`)]);
  process.stdout.write(`${tur} `);
}
fs.rmSync(gecici, { recursive: true, force: true });
console.log(`\n→ ${path.relative(kok, cikis)}`);
