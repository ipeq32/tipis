# Tıpış tanıtım sitesi

Türkçe ana sayfa ve İngilizce `en/` aynı şablondan üretilir. Yayımlanan klasör `site/public/` olduğu için üretilen HTML dosyalarını da depoda tut. Yayın ortamında Node, paket kurulumu veya derleme gerekmez.

## Üretme ve önizleme

Depo kökünden:

```sh
node site/scripts/sayfalar.mjs
python3 -m http.server 8643 -d site/public
```

`site/` içindeysen aynı işleri `npm run pages` ve `npm run serve` yapar. Tarayıcıda `http://127.0.0.1:8643/` ve `http://127.0.0.1:8643/en/` adreslerini aç. Sunucuyu `Ctrl+C` ile durdur.

- Metni `src/sayfa.mjs` içinde `x('Türkçe', 'English')` biçiminde değiştir. `SITE` asıl adres, `SURUM` geliştirme sürümü, `DEPO` GitHub deposudur. Ardından sayfaları yeniden üret. Betik yalnız `public/index.html` ve `public/en/index.html` dosyalarını yazar.
- CSS, betikler, simge ve yazı tipleri doğrudan `public/` altındadır. Nunito Variable ve IBM Plex Mono 500, `pofuduk-site` içindeki Fontsource dosyalarının Latin ve Latin Extended alt kümeleridir. SIL OFL metinleri `public/fonts/` içindedir. Dışarıdan yazı tipi, betik veya analiz aracı yüklenmez.
- `js/theme.js` ilk boyamadan önce temayı ve dil önerisinin görünüp görünmeyeceğini belirler. `js/site.js` sistem temasını izler; elle seçilen temayı ve dil önerisinin kapatıldığını tarayıcıda saklar.

## Sahne ve OBS

`public/js/sahne.js`, depo kökündeki `src/site/sahne.ts` kaynağından derlenmiş canlı demodur. `#tipis-sahne` içine `canvas` ekleyip `hazir` sınıfını verdiğinde yedek çizim ve örnek sohbet gizlenir. Yeni satırlar `#tipis-sohbet` listesine gelir. `#tipis-yaz` formunu ve `[data-komut]` tıklamalarını sahne modülü işler. `js/site.js` yalnız önizlemeye odaklanır veya sahne hazır değilse bilgi verir; komutu ayrıca formdan gönderme. Demo mesajları gerçek bir kanala gitmez.

Galerinin tür anahtarları, iki dildeki adları ve gerçek piksel boyutları `src/sayfa.mjs` içindeki `hayvanlar` dizisindedir. Görseller `public/img/turler/` altından yüklenir. Sayfa üreticisi görselleri, sahneyi veya `public/oyna/` altındaki oyun paketini yeniden derlemez.

OBS bölümündeki “Demo'yu aç” bağlantısı `oyna/?demo&onizleme` önizlemesini yeni sekmede açar. Kopyalanan `https://tipis.kshup.com/oyna/?kanal=KANAL_ADI` adresi bir şablondur. Kanalına bağlanan sürüm, Lumni bağlantı ayarı eklenince açılır; şimdilik demo.

## İndirmeler

`js/site.js` ziyaretçinin sistemini işaretler ve GitHub’ın `releases/latest` yanıtındaki `tag_name` ile `assets` listesini kullanır. Örneğin `v0.1.0` için `Tipis-0.1.0-win-x64.exe` ancak gerçekten listelenirse bağlanır. Dosya adı biçimi değişirse `paketler` listesini güncelle. Ana düğme uygun dosya yoksa indirme bölümüne gider; 404, ağ hatası veya boş sürüm durumunda kartlar depoya bağlı kalır. `SURUM` üzerinden indirme adresi uydurulmaz. İlk paket yayımlandığında statik durum metnini de güncelle ve iki HTML dosyasını yeniden üret.

## Yayına alma

1. **Cloudflare Workers (asıl):** `site/` içinde, önceden kurulmuş Wrangler ile gerekirse `wrangler login`, ardından `wrangler deploy` çalıştır. `wrangler.jsonc`, `tipis-site` Worker’ını `tipis.kshup.com` özel alan adına bağlar ve `./public` içeriğini sunar. `workers.dev` kapalıdır. Cloudflare hesabının `kshup.com` alanını yönetebilmesi gerekir.
2. **GitHub Pages (yedek):** Depoda **Settings / Pages / Source** olarak **GitHub Actions** seç. `main` dalına gönderildiğinde `.github/workflows/site.yml`, `site/public` klasörünü olduğu gibi `https://ipeq32.github.io/tipis/` altında yayımlar. Yedeğe özel alan adı tanımlama. Bu iş akışı Cloudflare’ı güncellemez.

Her iki yayında aynı dosyaları kullan. Site içi yollar göreli olduğundan hem alan adı kökünde hem `/tipis/` altında çalışır. OBS için kopyalanan adres daima asıl alan adını kullanır.

## Güvenlik başlıkları

Cloudflare `public/_headers` dosyasını uygular. Tanıtım sayfalarının genel `/*` içerik güvenliği ilkesi (CSP) yalnız sürüm sorgusu için `api.github.com` bağlantısına izin verir ve `frame-ancestors 'none'` ile gömülmeyi engeller. GitHub Pages ve yerel önizleme `_headers` uygulamadığından tanıtım şablonunun `<head>` bölümündeki CSP’yi de birlikte güncelle. `frame-ancestors` yalnız HTTP başlığında geçerlidir.

`/oyna/*` iki kuralla da eşleşir. Cloudflare’ın `! Content-Security-Policy` satırı önce genel CSP’yi kaldırır, hemen sonraki satır oyunun kendi CSP’sini koyar. Aksi halde iki ilke birlikte uygulanır ve genel kısıtlamalar oyunu da engeller. Yalnız oyun, Lumni için `https://*.supabase.co` ve `wss://*.supabase.co` bağlantılarını ve OBS ile Lumni’de gömülmek için `frame-ancestors *` iznini alır. Yayından sonra `curl -I https://tipis.kshup.com/oyna/` ile yalnız oyun CSP’sinin döndüğünü denetle.
