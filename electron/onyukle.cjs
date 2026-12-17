// Ayar penceresinin köprüsü: ayarlar, Lumni bağlantı anahtarı ve OBS adresi. Node erişimi yok.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("tipisAyar", {
  oku: () => ipcRenderer.invoke("ayar:oku"),
  yaz: (a) => ipcRenderer.invoke("ayar:yaz", a),
  anahtarYaz: (a) => ipcRenderer.invoke("anahtar:yaz", a),
  anahtarSil: () => ipcRenderer.invoke("anahtar:sil"),
  obsKopyala: () => ipcRenderer.invoke("obs:kopyala"),
  degisince: (fn) => {
    const f = (_e, v) => fn(v);
    ipcRenderer.on("ayar:degisti", f);
    return () => ipcRenderer.removeListener("ayar:degisti", f);
  },
});
