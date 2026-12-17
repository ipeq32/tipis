// Giriş penceresinin üst şeridi: yalnız durum dinler, «Misafir olarak bağlan» ve «Vazgeç» der. Lumni sayfasına dokunmaz.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("tipisGiris", {
  durum: (fn) => ipcRenderer.on("giris:durum", (_e, d) => fn(d)),
  boy: (n) => ipcRenderer.send("giris:boy", Number(n)),
  misafir: () => ipcRenderer.send("giris:misafir"),
  vazgec: () => ipcRenderer.send("giris:vazgec"),
});
