// OBS kipi: yalnız bu bilgisayardan erişilen küçük bir sunucu. OBS'te «Tarayıcı kaynağı» bu adresi açar; çizimi OBS yapar,
// Lumni bağlantısı masaüstü uygulamasında kalır (tek oturum, tek bağlantı).
//   /obs/           oyunun sayfası (kaynak=sse)
//   /olaylar        canlı olay akışı (Server-Sent Events)
//   /komutlar       izleyicilere komutları gösteren kart (ayrı bir OBS tarayıcı kaynağı; ?yon=yatay, ?tek, ?olcek=1.2)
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
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".json": "application/json",
};

/** kok: derlenmiş oyun (dist), merkez: olay merkezi, sorgu: () => sayfa parametreleri. */
function obsSunucusu({ kok, merkez, port, sorgu }) {
  let aktifPort = port;
  const akislar = new Set();
  // Uygulamanın bu açılışı: OBS sayfası yeniden bağlanınca kimlik değiştiyse (uygulama yeniden başladı) eski sahneyi bırakır.
  const acilis = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const sunucu = http.createServer((q, c) => {
    try {
      istek(q, c);
    } catch {
      // Bozuk kodlanmış yol vb.: uygulama çökmesin, yayıncının ekranına hata penceresi çıkmasın.
      if (!c.headersSent) c.writeHead(400);
      c.end();
    }
  });
  function istek(q, c) {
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
    if (u.pathname === "/komutlar" || u.pathname === "/komutlar/") {
      fs.readFile(path.join(__dirname, "komutlar.html"), (h, veri) => {
        if (h) return void c.writeHead(404).end();
        c.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" });
        c.end(veri);
      });
      return;
    }
    if (u.pathname === "/olaylar") {
      c.writeHead(200, { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache", Connection: "keep-alive" });
      c.write("retry: 2000\n\n");
      akislar.add(c);
      const yaz = (ad, veri) => c.write(`event: ${ad}\ndata: ${JSON.stringify(veri)}\n\n`);
      yaz("kimlik", acilis);
      const birak = merkez.dinle({ olay: (o) => yaz("olay", o), durum: (d) => yaz("durum", d), sifirla: () => yaz("yenile", {}) });
      const nabiz = setInterval(() => c.write(": nabiz\n\n"), 25_000);
      c.on("close", () => {
        akislar.delete(c);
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
      if (goreli.includes("\0")) {
        c.writeHead(400).end();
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
  }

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
        komutAdresi: () => `http://127.0.0.1:${aktifPort}/komutlar`,
        kapat: () => {
          // Açık akışlar da kesilsin: OBS kapatılınca sohbet OBS'e gitmeye devam etmesin.
          for (const c of akislar) c.end();
          akislar.clear();
          sunucu.close();
          sunucu.closeAllConnections?.();
        },
      }),
    );
  });
}

module.exports = { obsSunucusu };
