// OBS kipi: yalnız bu bilgisayardan erişilen küçük bir sunucu. OBS'te «Tarayıcı kaynağı» bu adresi açar; çizimi OBS yapar,
// Lumni bağlantısı masaüstü uygulamasında kalır (tek oturum, tek bağlantı).
//   /obs/           oyunun sayfası (kaynak=sse)
//   /olaylar        canlı olay akışı (Server-Sent Events)
// Host başlığı denetlenir: başka bir site DNS yeniden bağlama ile bu akışı okuyamaz.

const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");

const TURLER = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".json": "application/json",
};

/** kok: derlenmiş oyun (dist), merkez: olay merkezi, sorgu: () => sayfa parametreleri. */
function obsSunucusu({ kok, merkez, port, sorgu }) {
  let aktifPort = port;
  const sunucu = http.createServer((q, c) => {
    const host = String(q.headers.host ?? "");
    if (host !== `127.0.0.1:${aktifPort}` && host !== `localhost:${aktifPort}`) {
      c.writeHead(403).end();
      return;
    }
    const u = new URL(q.url ?? "/", `http://${host}`);
    if (u.pathname === "/" || u.pathname === "/obs" || u.pathname === "/obs/") {
      const p = new URLSearchParams(sorgu());
      for (const [k, v] of u.searchParams) p.set(k, v); // OBS adresine yazılan parametre kazanır (boy, hayvan…)
      p.set("kaynak", "sse");
      c.writeHead(302, { Location: `/obs/index.html?${p}` }).end();
      return;
    }
    if (u.pathname === "/olaylar") {
      c.writeHead(200, { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache", Connection: "keep-alive" });
      c.write("retry: 2000\n\n");
      const yaz = (ad, veri) => c.write(`event: ${ad}\ndata: ${JSON.stringify(veri)}\n\n`);
      const birak = merkez.dinle({ olay: (o) => yaz("olay", o), durum: (d) => yaz("durum", d), sifirla: () => yaz("yenile", {}) });
      const nabiz = setInterval(() => c.write(": nabiz\n\n"), 25_000);
      c.on("close", () => {
        birak();
        clearInterval(nabiz);
      });
      return;
    }
    if (u.pathname.startsWith("/obs/")) {
      const goreli = path.normalize(decodeURIComponent(u.pathname.slice(5)));
      if (goreli.startsWith("..") || path.isAbsolute(goreli)) {
        c.writeHead(404).end();
        return;
      }
      fs.readFile(path.join(kok, goreli), (h, veri) => {
        if (h) {
          c.writeHead(404).end();
          return;
        }
        c.writeHead(200, { "Content-Type": TURLER[path.extname(goreli)] ?? "application/octet-stream", "Cache-Control": "no-cache" });
        c.end(veri);
      });
      return;
    }
    c.writeHead(404).end();
  });

  return new Promise((coz) => {
    let deneme = 0;
    sunucu.on("error", (h) => {
      if (h.code === "EADDRINUSE" && deneme < 9) {
        deneme++;
        aktifPort = port + deneme;
        sunucu.listen(aktifPort, "127.0.0.1");
      } else coz(null);
    });
    sunucu.listen(aktifPort, "127.0.0.1", () =>
      coz({
        adres: () => `http://127.0.0.1:${aktifPort}/obs/`,
        kapat: () => sunucu.close(),
      }),
    );
  });
}

module.exports = { obsSunucusu };
