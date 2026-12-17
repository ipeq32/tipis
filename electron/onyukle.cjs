// Ayar penceresinin köprüsü: ayarlar, Lumni bağlantısı ve OBS adresi. Node erişimi yok.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("tipisAyar", {
  oku: () => ipcRenderer.invoke("ayar:oku"),
  yaz: (a) => ipcRenderer.invoke("ayar:yaz", a),
  lumniAc: () => ipcRenderer.invoke("lumni:ac"),
  lumniAl: () => ipcRenderer.invoke("lumni:al"),
  lumniCik: () => ipcRenderer.invoke("lumni:cik"),
  obsKopyala: () => ipcRenderer.invoke("obs:kopyala"),
  degisince: (fn) => {
    const f = (_e, v) => fn(v);
    ipcRenderer.on("ayar:degisti", f);
    return () => ipcRenderer.removeListener("ayar:degisti", f);
  },
});
