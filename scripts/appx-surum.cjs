// electron-builder'ın appxManifestCreated kancası (package.json build.appxManifestCreated), Pofuduk'tan.
//
// Microsoft Store ilk sayısı 0 olan paket sürümünü kabul etmez; Tıpış'ın sürümleri 0 ile başlar. Store paketi bu yüzden
// (büyük + 1).küçük.yama.0 der: 0.4.1 → 1.4.1.0. Sıra korunur, her sürüm yine daha yeni sayılır; uygulamanın kendisi,
// ayar penceresi ve güncellemeleri gerçek sürümü taşır. Eşleme Store'da bir kez kullanıldı mı kalır: paket sürümü
// hiçbir zaman geri gidemez.
const fs = require("node:fs");

function storeSurumu(surum) {
  const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(surum);
  if (!m) throw new Error(`appx manifesti: beklenmeyen sürüm ${surum}`);
  return `${Number(m[1]) + 1}.${m[2]}.${m[3]}.0`;
}

async function appxManifestCreated(manifestYolu) {
  const xml = fs.readFileSync(manifestYolu, "utf8");
  let bulundu = false;
  const cikti = xml.replace(/(<Identity\b[^>]*?\bVersion=")([^"]+)(")/, (_, on, surum, son) => {
    bulundu = true;
    return on + storeSurumu(surum) + son;
  });
  if (!bulundu) throw new Error("appx manifesti: Identity Version yok");
  fs.writeFileSync(manifestYolu, cikti);
}

module.exports = appxManifestCreated;
module.exports.default = appxManifestCreated;
module.exports.storeSurumu = storeSurumu;
