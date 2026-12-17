# Tıpış

**Sen yazınca hayvanın sohbete iner.**

Tıpış, [Lumni](https://lumni.live) kanalları için yapılmış bağımsız bir yan oyun (Lumni'nin resmî ürünü değildir). Lumni kanalında yumurtadan çıkardığın hayvan, sen sohbette
konuştukça gökten süzülüp ekranının altına iner. Sözün başının üstünde balon olur; cevaplaştığın kişinin hayvanıyla
burun buruna gelir; davet edip rıza alırsan toz bulutunda kapışır; sessizleşince kıvrılıp uyur, uzun süre yoksan
usulca sahneden çıkar.

> **Durum: 0.1.0 yayında** — [Sürümler](https://github.com/ipeq32/tipis/releases/latest): Windows (x64, ARM), macOS (Apple
> Silicon, Intel), Linux (AppImage, deb, rpm). Paketler GitHub Actions'ta derlenip her biri açılarak denendi; gerçek bir
> Windows ya da Mac bilgisayarda henüz denenmedi. Paketler imzasız: Windows'ta «Ek bilgi → Yine de çalıştır», macOS'ta
> ilk açılışta sağ tık → «Aç». Site: [tipis.kshup.com](https://tipis.kshup.com).

## Nerede çalışır

Uygulamanın ayarlarında **nerede gösterileceği** seçilir:

| Seçenek | Nasıl |
|---|---|
| **Masaüstü şeridi** (Windows, macOS, Linux) | Ekranın altında saydam bir şerit; tıklamalar arkadaki pencereye geçer. |
| **OBS tarayıcı kaynağı** | Uygulama bu bilgisayarda küçük bir adres açar (`http://127.0.0.1:43117/obs/`); OBS'te «Tarayıcı kaynağı» olarak eklenir (1920 × 320, arka plan saydam). Çizimi OBS yapar; şerit kapanır, uygulama GPU kullanmaz. |
| **İkisi birden** | Aynı sahne hem masaüstünde hem yayında. |

Ayrıca Lumni web'e gömmek için `?kopru=https://lumni.live` ile iframe yolu var (`src/kaynak/kopru.ts`).

## Sohbet komutları

| Komut | Ne olur |
|---|---|
| `!zıpla` | Hayvanın zıplar. |
| `!dans` | Dans eder, notalar uçuşur. |
| `!uyu` | Kıvrılıp uyur (bir sonraki sözünde uyanır). |
| `!selam @ad`, `!sarıl @ad` | O kişinin hayvanına koşar. |
| `!kapış @ad` | Kapışmaya davet eder; yalnız `!kapış` yazarsan kim isterse. |
| `!kabul` / `!pas` | Daveti kabul et / geri çevir. Kabul edilmeden kavga olmaz. |

Türkçe harfsiz de yazılır (`!zipla`, `!kapis`). Kapışmanın kazananı yazı-turayla belli olur ve üç dakika taç takar;
evre, ikram ya da sıra kazandırmaz. İki kişi **karşılıklı** cevaplaşınca hayvanları kendiliğinden buluşur; tek taraflı
anma yalnız bakışı çevirir.

## Hayvanlar

Lumni'deki 28 türün hepsi (ayı, kedi, domuz, tavşan, sincap, köpek, kaplan, panda, aslan, tilki, inek, rakun, maymun,
geyik, fil, su aygırı, boğa, koala, at, gergedan, zebra, tek boynuz, koyun, buldok, ren geyiği, terrier, eşek, tembel
hayvan) ve dört evresi (yavru, küçük, genç, olgun). Hepsi **koddan üretilir** (`src/sahne/`): tek iskelet, tür başına
parametreler, evreler kemik ölçeği. İndirilen model dosyası yok. Bakımı aksamış hayvan Lumni'deki gibi solgun görünür.

## İşlemci ve bellek

Hedef: işlemcinin en çok %5'i, belleğin çok küçük bir kısmı. Bunun için:

- Kare hızı sahneye göre değişir: hareket varken 30, durgunken 15, herkes uyurken 5, sahne boşken hiç çizilmez.
- Bir hayvan 2 çizim çağrısıdır (gövde + dış çizgi); aynı türün geometrisi paylaşılır.
- Parçacıklar ve balonlar sürekli CSS animasyonu kullanmaz.

Ölçüm `node scripts/olc.mjs` ile yapılır: şerit gerçek ekranda açılır, Electron'un bütün süreçleri (ana, çizim, GPU,
ağ yardımcısı) `/proc`'tan ölçülür, sayfanın kare sayacı da okunur (gerçekten çiziyor mu diye).

**2026-12-17, Linux (CachyOS, KDE Wayland/XWayland), AMD Ryzen 9 9950X3D (32 iş parçacığı), 60 GB, AMD Radeon 610M +
NVIDIA RTX 5060 Ti, 1920 genişliğinde şerit, olgun boy 96 px:**

| Senaryo | Kare/sn | Tek çekirdeğin %'si | Bütün işlemcinin %'si | Bellek (PSS) |
|---|---|---|---|---|
| Yoğun: 16 hayvan, saniyede ~1 mesaj, kapışma ve dans | 30 | 4.1 | 0.13 | ~465 MB |
| Olağan: 8 hayvan, 2.4 sn'de bir mesaj | 30 | 3.2 | 0.10 | ~415–467 MB |
| Herkes uyuyor: 12 hayvan | 8 | 1.7 | 0.05 | ~468 MB |

- **İşlemci:** uygulamanın kendi seçtiği GPU yolunda (Linux'ta tümleşik GPU sürücüsü, Mesa) tek çekirdeğin %4.1–4.5'i
  (birkaç ölçüm). Aynı makinede GPU yolunu zorla değiştirince (yalnız ayrık NVIDIA ya da yalnız Radeon) yoğun sahne tek
  çekirdeğin ~%12'sine çıktı: tek çekirdek ölçüsüyle %5 her makinede tutmayabilir. Bütün işlemci ölçüsüyle (Görev
  Yöneticisi) bu makinede her durumda %0.4'ün altında; 4 çekirdekli yavaş bir dizüstünde ~%3–8 beklenir (tahmin,
  ölçülmedi). Daha az işlemci için ayarlarda «Az işlemci» (kenar yumuşatma ve çizgi kapalı) ya da OBS kipi.
- **Bellek:** Electron'un tabanı (paylaşılan kod, zygote, ağ süreci, sayfa) yaklaşık 250–300 MB. Bu makinede GPU süreci
  iki sürücüyü birden yüklüyor (NVIDIA + Mesa), ~225 MB'ın büyük kısmı bu. Tek GPU'lu bir makinede daha az olması
  beklenir ama ölçülmedi. Belleği asıl düşürecek yol OBS/tarayıcı kipi (zaten açık olan programın içinde çalışır) ya da
  ileride yerel (Electron'suz) bir kabuk.
- **OBS kipinde** (şerit kapalı, çizimi OBS yapar) uygulamanın kendisi: işlemci ~%0, bellek **~196 MB** (GPU kapalı,
  GPU ve ağ hizmeti ana sürecin içinde). OBS'in tarayıcı kaynağının çizim maliyeti OBS'te görünür; ölçülmedi.
- Çift GPU'lu Linux'ta Vulkan'ı yalnız Mesa'ya kısmak belleği ~100 MB düşürüyor ama çizim zayıf tümleşik GPU'ya geçip
  işlemciyi ~%12'ye çıkarıyor; bu yüzden yapılmadı.

### Electron'suz deneme (Tauri)

`src-tauri/` aynı web derlemesini Electron yerine işletim sisteminin kendi web motoruyla açan küçük bir Rust kabuğu
(program 3.7 MB; Electron'un açılmış hâli ~275 MB). Aynı ölçümle, aynı makinede (Linux, WebKitGTK):

| Kabuk ve GPU yolu (yoğun sahne, 16 hayvan) | Kare/sn | Tek çekirdeğin %'si | Bellek (PSS) |
|---|---|---|---|
| Electron, uygulamanın kendi yolu (Mesa EGL) | 30 | 4.3–4.5 | ~485 MB |
| Electron, yalnız tümleşik GPU (Radeon 610M) | 31 | ~11.8 | ~382 MB |
| Electron, sistemin seçtiği GPU | 31 | ~12.3 | ~477 MB |
| Tauri, tümleşik GPU (Mesa) | 29 | ~18.7 | ~469 MB |
| Tauri, sistemin seçtiği GPU (WebKit DMABUF kapalı) | 28 | ~25.4 | ~481 MB |

Aynı GPU yolunda Linux'taki WebKitGTK, Chromium'dan yaklaşık **1.6–2 kat** fazla işlemci harcıyor; bellek kazancı da
bu makinede görülmedi. Bu yüzden Tıpış şimdilik Electron'la paketlenir; Tauri denemesi depoda kalır. Windows'ta (WebView2, Chromium tabanlı) ve
macOS'ta (WKWebView) sonuç farklı olabilir, henüz ölçülmedi. Belleği asıl düşüren yollar: OBS kipi (~196 MB) ve ileride
yerel bir çizici (ör. Rust + wgpu; büyük bir yeniden yazım).

```sh
npx tauri build --no-bundle                       # src-tauri/target/release/tipis-hafif
node scripts/olc.mjs --kabuk=tauri --senaryo=yogun
```

## Lumni bağlantısı

Ayarlarda **«Lumni'yi aç»** Lumni'nin kendi sayfasını ayrı bir pencerede açar. Orada her zamanki gibi girersin (e-posta
ya da telefon kodu, sosyal hesap) ya da bir kanala misafir girersin; sonra **«Bu oturumu kullan»**. Tıpış oturumu ve
Lumni'nin herkese açık bağlantı bilgisini o anda, sitenin kendi isteklerinden alır: depoda, pakette ya da derleme
ayarlarında hiçbir anahtar yoktur. Oturum bu bilgisayarda işletim sisteminin anahtar zinciriyle şifreli saklanır;
«Çıkış yap» siler.

Tıpış Lumni'ye **hiçbir şey yazmaz**: mesaj göndermez, kanalda «izleyici» olarak sayılmaz, sohbet metnini diske
kaydetmez. Kişi hayvanını sohbette gizlerse hayvanı Tıpış'ta da hemen kalkar.

Bu, Lumni'nin resmî bir ucu değildir; Lumni web'in kendi okuma yolunu kullanır. Lumni o yolu değiştirirse Tıpış'ın
güncellenmesi gerekir. Ayrıntı: [docs/lumni-entegrasyon.md](docs/lumni-entegrasyon.md).

## Geliştirme

```sh
npm install
npm run dev                 # http://localhost:5199/?demo&onizleme
npm test                    # çekirdek ve kaynak testleri
npm start                   # derle + masaüstü şeridi
npx electron . --kare=/tmp/k.png --sorgu='vitrin=kedi,panda,tilki&onizleme=1&boy=200'
```

Sayfa parametreleri: `kanal`, `demo`, `kopru`, `boy` (px), `hayvan` (en çok), `kalite=dusuk`, `kare` (en yüksek kare
hızı), `onizleme` (akşam gökyüzü arka planı), `vitrin=tur,tur` (türleri yan yana dizer), `evre=1..4`.

```
src/cekirdek/   saf simülasyon: dünya, komutlar, balon metni (three.js'siz, test edilir)
src/sahne/      three.js: hayvan yapıcı, türler, canlandırma, çizici, balon ve parçacık katmanı
src/kaynak/     olay kaynakları: Lumni, demo, gömülü köprü, uzak (IPC / SSE)
src/merkez/     olay merkezi (Electron ana süreci, Node): tek bağlantı, şerit ve OBS'e dağıtım
src/web/        sayfa girişi ve stiller
electron/       masaüstü şeridi, tepsi, ayar penceresi, Lumni girişi, OBS yerel sunucusu
scripts/olc.mjs işlemci ve bellek ölçümü
site/           tanıtım sitesi
```

## Lisans

Kaynak kodu açık: [Commons Clause + MIT](LICENSE.md). Kullanabilir, değiştirebilir, paylaşabilirsin; satamaz, ücretli
bir ürünün ya da hizmetin parçası yapamazsın.
