// Ayar penceresinin köprüsü: ayarlar, Lumni bağlantı anahtarı ve OBS adresi. Node erişimi yok.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("tipisAyar", {
  oku: () => ipcRenderer.invoke("ayar:oku"),
  yaz: (a) => ipcRenderer.invoke("ayar:yaz", a),
  anahtarYaz: (a) => ipcRenderer.invoke("anahtar:yaz", a),
  anahtarSil: () => ipcRenderer.invoke("anahtar:sil"),
  obsKopyala: () => ipcRenderer.invoke("obs:kopyala"),
  guncellemeDenetle: () => ipcRenderer.invoke("guncelleme:denetle"),
  guncellemeKur: () => ipcRenderer.invoke("guncelleme:kur"),
  guncellemeOtomatik: (acik) => ipcRenderer.invoke("guncelleme:otomatik", acik),
  degisince: (fn) => {
    const f = (_e, v) => fn(v);
    ipcRenderer.on("ayar:degisti", f);
    return () => ipcRenderer.removeListener("ayar:degisti", f);
  },
});
