// Ayar penceresinin köprüsü: ayarlar, sohbet bağlantıları (Lumni anahtarı, Twitch, YouTube, Social Stream Ninja), Lumni
// oturumu ve OBS adresi. Node erişimi yok.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("tipisAyar", {
  oku: () => ipcRenderer.invoke("ayar:oku"),
  yaz: (a) => ipcRenderer.invoke("ayar:yaz", a),
  anahtarYaz: (a) => ipcRenderer.invoke("anahtar:yaz", a),
  anahtarSil: () => ipcRenderer.invoke("anahtar:sil"),
  platformYaz: (tur, girdi) => ipcRenderer.invoke("platform:yaz", String(tur), String(girdi ?? "")),
  platformSil: (tur) => ipcRenderer.invoke("platform:sil", String(tur)),
  lumniAc: () => ipcRenderer.invoke("lumni:ac"),
  lumniKapat: () => ipcRenderer.invoke("lumni:kapat"),
  obsKopyala: (ne) => ipcRenderer.invoke("obs:kopyala", ne === "komutlar" ? "komutlar" : "obs"),
  guncellemeDenetle: () => ipcRenderer.invoke("guncelleme:denetle"),
  guncellemeKur: () => ipcRenderer.invoke("guncelleme:kur"),
  guncellemeOtomatik: (acik) => ipcRenderer.invoke("guncelleme:otomatik", acik),
  degisince: (fn) => {
    const f = (_e, v) => fn(v);
    ipcRenderer.on("ayar:degisti", f);
    return () => ipcRenderer.removeListener("ayar:degisti", f);
  },
});
