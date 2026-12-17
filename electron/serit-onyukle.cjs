// Şerit penceresinin köprüsü: yalnız olay ve bağlantı durumu dinler, «hazırım» der. Node erişimi yok.
const { contextBridge, ipcRenderer } = require("electron");

function dinle(kanal, fn) {
  const f = (_e, v) => fn(v);
  ipcRenderer.on(kanal, f);
  return () => ipcRenderer.removeListener(kanal, f);
}

contextBridge.exposeInMainWorld("tipisMasaustu", {
  olaylar: (fn) => dinle("tipis:olay", fn),
  durum: (fn) => dinle("tipis:durum", fn),
  hazir: () => ipcRenderer.send("tipis:hazir"),
});
