# Tıpış

**Sen yazınca hayvanın sohbete iner.**

Tıpış, [Lumni](https://lumni.live) kanalları için yapılmış bağımsız bir yan oyun (Lumni'nin resmî ürünü değildir); Twitch,
YouTube ve Kick sohbetlerini de okur. Sohbette yazan herkesin bir hayvanı olur: kişi konuştukça hayvanı gökten süzülüp ekranın altına iner, sözü başının
üstünde balon olur. Hayvanlar gezinir, karşılıklı konuşanlar buluşur, davet edip rıza alanlar toz bulutunda kapışır,
sessizleşenler kıvrılıp uyur.

> **Durum: 0.9.0** — Windows: [Microsoft Store](https://apps.microsoft.com/detail/9N36584GZ6FT) (x64, ARM).
> [Sürümler](https://github.com/ipeq32/tipis/releases/latest): macOS (Apple Silicon, Intel), Linux (AppImage, deb, rpm). Paketler GitHub Actions'ta derlenip her biri açılarak denendi; gerçek bir
> Windows ya da Mac bilgisayarda henüz denenmedi. 0.5.0'dan beri Twitch, YouTube ve Kick (Social Stream Ninja
> üzerinden) sohbetleri de okunuyor; Kick yolu gerçek bir yayınla henüz denenmedi. 0.6.0'da hayvanlar sohbete
> karşılık veriyor, Twitch ifadeleri ve YouTube emojileri balonda görünüyor, yeni oyunlar ve fok balığı geldi. 0.7.0'da
> kartal, serçe, kanarya, baykuş, penguen, papağan ve kurt geldi; hayvanlar forma renklerinde atkı takabiliyor. 0.8.0'da
> yayıncı `!parti` yazınca sahnedeki herkes dans ediyor; konfeti yağıyor, havai fişek patlıyor. 0.9.0'da
> kapışmaya sürpriz bir rövanş geldi. macOS uygulaması Apple'ın Developer
> ID sertifikasıyla imzalı ve Apple onaylı (notarized). Windows'ta Store'dan kurulan kopyayı Store günceller; sürümlerdeki imzasız exe'ler eski kurulumların güncellenmesi için durur. Site: [tipis.kshup.com](https://tipis.kshup.com).

## Kurulum ve bağlantı

1. Windows'ta [Microsoft Store](https://apps.microsoft.com/detail/9N36584GZ6FT)'dan kur; macOS ve Linux'ta sürümler sayfasından sistemine uyan paketi indir, kur, aç. İlk açılışta ayar penceresi gelir.
2. **Sohbete bağlan** (biri ya da birkaçı; hepsinin hayvanları aynı şeride iner):
   - **Lumni:** Lumni'de **OBS ile yayın › Sohbet › Social Stream Ninja** bölümünü aç, **Bağlantı anahtarı**'nın
     yanındaki **Kopyala**'ya bas (anahtar `lumni_ssn_` ile başlar), Tıpış'a yapıştır.
   - **Twitch:** kanal adını yaz (`kanaladi` ya da `twitch.tv/kanaladi`).
   - **YouTube:** kanalını (`@kanaladi`) ya da yayın bağlantısını yaz. Kanal verirsen canlı yayını kendisi bulur, yayın
     bitince yenisini bekler.
   - **Kick ve diğerleri:** [Social Stream Ninja](https://socialstream.ninja) ile. SSN'de Kick (TikTok, Facebook…)
     sohbetini aç; **Global settings › Mechanics**'te **Enable remote API control of extension** ve **Send chat
     messages to API server**'ı aç; SSN'in oturum kimliğini Tıpış'a yapıştır.
3. «Bağla». Giriş gerekmez; sohbet o andan sonra canlı okunur.
4. **Nerede gösterilsin**: masaüstü şeridi, OBS tarayıcı kaynağı ya da ikisi.
5. İsteğe bağlı **Lumni hayvanları**: «Lumni'de oturum aç» ile Lumni'nin kendi sayfasında bir kez gir (e-posta ya da
   telefon koduyla; Google gömülü pencerede çalışmayabilir) ya da misafir kal. O zaman kişilerin Lumni'de yumurtadan
   çıkardığı hayvanlar iner, yayından çıkanın hayvanı sahneden ayrılır; «Kimin hayvanı insin»: herkesin ya da yalnız
   Lumni hayvanı olanların. Oturum yalnız okumak için kullanılır.

| Seçenek | Nasıl |
|---|---|
| **Masaüstü şeridi** | Ekranın altında saydam bir şerit; tıklamalar arkadaki pencereye geçer. |
| **OBS tarayıcı kaynağı** | Uygulama bu bilgisayarda `http://127.0.0.1:43117/obs/` adresini açar; OBS'te «Kaynak ekle → Tarayıcı» (1920 × 320, arka plan saydam). Çizimi OBS yapar, uygulama GPU kullanmaz. |
| **İkisi birden** | Aynı sahne hem masaüstünde hem yayında. |
| **Komutlar kartı** | İzleyiciler ne yazacağını görsün: ikinci bir tarayıcı kaynağı `http://127.0.0.1:43117/komutlar` (520 × 320; alt şerit için `?yon=yatay`, sırayla göstermek için `?tek`, büyütmek için `?olcek=1.3`). |

Kurulu uygulamada demo ya da uydurma veri yoktur: sohbet bağlanmadan sahne boş kalır. Kalabalık sohbette her bağlantıdan
saniyede en çok 6, hepsinden 8 söz balonla iner (işlemci bütçesi); fazlası balonsuz iner, hayvan yine iner ve büyür.
`!` komutları hiç sınırlanmaz.

**Güncelleme uygulamanın içinden:** Tıpış açılıştan bir dakika sonra ve altı saatte bir yeni sürüme bakar (ayarlardan
kapatılabilir; istekle kişiye ya da bilgisayara dair hiçbir veri gitmez). Yeni sürüm bildirimle duyurulur; tepsi
menüsünden ya da ayarlardan «Şimdi güncelle» deyince indirilir, sha512 ile doğrulanır, kurulur ve Tıpış yeniden açılır.
Windows kurulumu, Linux AppImage ve deb kendini günceller (macOS paketi kendini değiştirir); rpm ve kendini
değiştiremeyen kopyalar sürümler sayfasını açar. Linux AppImage'ın 0.2.0 → 0.2.1 kendini güncellemesi yerelde denendi;
Windows, macOS ve deb henüz denenmedi.

## Hayvanlar

36 tür (ayı, kedi, domuz, tavşan, sincap, köpek, kaplan, panda, aslan, tilki, inek, rakun, maymun, geyik, fil, su aygırı,
boğa, koala, at, gergedan, zebra, tek boynuz, koyun, buldok, ren geyiği, terrier, eşek, tembel hayvan, fok balığı, kartal,
serçe, kanarya, baykuş, penguen, papağan, kurt), dört evre (yavru, küçük, genç, olgun). Hepsi **koddan üretilir**
(`src/sahne/`): tek iskelet, tür başına parametreler; model dosyası yok. Kuşlarda kollar kanat (el sallayınca çırpar),
ağız gaga, ayaklar ince kuş ayağı. İlk 28'i Lumni'nin türleri; fok balığı, kuşlar ve kurt yalnız Tıpış'ta. Bütün liste
resimleriyle: [tipis.kshup.com/hayvanlar](https://tipis.kshup.com/hayvanlar).

- Kişinin ilk sözünde hayvanı kimliğinden sabit bir türle gelir (Lumni'nin 28 türünden; yeni tür eklenince kimsenin
  hayvanı değişmez); sohbete `!hayvan kedi` yazarak türünü kendisi seçer. `!hayvan` tek başına ya da olmayan bir tür
  yazılırsa hayvanın balonu listenin adresini söyler.
- **Yazdıkça büyür:** 5 sözde küçük, 20 sözde genç, 60 sözde olgun. Satın alınmaz, sohbetle kazanılır.
- **Forma renkli atkı:** `!atkı sarı kırmızı` hayvanın boynuna iki renkli çizgili (tek renk de olur) atkı takar,
  `!atkı yok` çıkarır. Yayıncı ayarlardaki «Kanal atkısı»ndan kanalın renklerini seçerse kendi atkısını seçmemiş herkes
  onu takar. Yalnız renk adları (sarı, kırmızı, siyah, beyaz, lacivert, mavi, bordo, yeşil, turuncu, mor, pembe, gri);
  takım adı, arma ya da logo yok. Ücretsizdir, hiçbir üstünlük vermez.
- Seçilen tür, atkı ve söz sayısı, kişinin platformdaki kimliğiyle bu bilgisayarda (`hayvanlar.json`) tutulur; sohbet
  metni hiçbir yere yazılmaz.
- Lumni'nin bağlantı ucu kişinin Lumni'deki yumurta hayvanını göndermediği için o hayvanlar gösterilemiyor.

## Sohbet komutları

| Komut | Ne olur |
|---|---|
| `!hayvan kedi` | Hayvanının türünü seçer (Türkçe adla: `!hayvan ren geyiği`, `!hayvan su aygırı`). |
| `!atkı sarı kırmızı` | Boynuna iki renkli atkı takar (`!atkı yeşil` tek renk, `!atkı yok` çıkarır, `!atkı` renkleri söyler). |
| `!zıpla` | Hayvanın zıplar. |
| `!dans` | Dans eder, notalar uçuşur. Üç kişi aynı anda dans edince parti. |
| `!parti` | **Yayıncı** yazınca sahnedeki herkes dans eder, konfeti yağar, havai fişekler patlar (8 sn, en çok 20 sn'de bir). Twitch ve YouTube yayıncıyı kendisi işaretler; Lumni ve Kick (SSN) işaretlemediği için orada tepsi menüsündeki «Parti başlat» kullanılır (her platformda çalışır). İzleyicinin `!parti`si yalnız kendi hayvanını dans ettirir. |
| `!takla` | Havada takla atar. |
| `!uyu` | Kıvrılıp uyur (bir sonraki sözünde uyanır). |
| `!selam @ad`, `!sarıl @ad` | O kişinin hayvanına koşar. |
| `!kalp @ad` | Ona kalpler uçurur; o da kalplerin geldiği yöne döner. |
| `!beşlik @ad` | Koşup onunla çak yapar. |
| `!top` | Sahneye top düşürür; top varsa koşup vurur. Top 45 sn dokunulmazsa kaybolur. |
| `!dalga` | Dalga başlatır; 6 sn içinde `!dalga` yazan herkes katılır, soldan sağa sırayla zıplarlar. |
| `!kapış @ad` | Kapışmaya davet eder; yalnız `!kapış` yazarsan kim isterse. |
| `!kabul` / `!pas` | Daveti kabul et / geri çevir. Kabul edilmeden kavga olmaz. |

Türkçe harfsiz de yazılır (`!zipla`, `!kapis`, `!beslik`). Kapışmanın kazananı yazı-turayla belli olur ve üç dakika taç
takar. İki kişi birbirini `@ad` ile andıkça hayvanları buluşur; ikram edenin hayvanı kutlar.

### Komutsuz tepkiler ve ifadeler

- **Tepki:** hayvan, sahibinin sözündeki duyguya karşılık verir: güler (`hahaha`, `sjsjsj`, `KEKW`, 😂), sevinir (❤️,
  `<3`), üzülür, şaşırır, alkışlar (`GG`), dans eder, el sallar, esner, kızar. Yalnız sahibinin gerçek sözüyle olur;
  kişi başına 2 sn'de bir.
- **Coşku:** 8 sn içinde dört kişi aynı duyguyu yazınca (hep birlikte gülmek, GG yağmuru) o hayvanlar birlikte zıplar,
  sahnenin ortasında o anın yazısı çıkar (30 sn'de bir).
- **İfadeler:** Twitch'in kendi ifadeleri ve YouTube kanal emojileri balonda resim olarak görünür. Resim adresi sohbetten
  alınmaz: yalnız ifadenin kimliği gelir, adres platformun sabit kalıbından kurulur (`src/cekirdek/simge.ts`), sayfa da
  başka adresten resim yüklemez (CSP). Bir mesajda en çok 8 resim, aynı anda en çok 3 balon hareketli oynar (öbürleri
  durağan); balon kapanınca resim kalkar. 7TV, BTTV, FFZ ifadeleri (KEKW gibi) Twitch etiketinde olmadığı için yazı
  olarak kalır ama tepkiyi tetikler. Kick'in ifadeleri SSN'den yazı olarak gelir. Lumni'nin GIF'leri Lumni'nin bağlantı
  ucu adres göndermediği için gösterilemiyor.

## İşlemci ve bellek

Hedef: işlemcinin en çok %5'i, belleğin çok küçük bir kısmı. Bunun için:

- Kare hızı sahneye göre değişir: hareket varken 30, durgunken 15, herkes uyurken 5, sahne boşken hiç çizilmez.
- Bir hayvan 2 çizim çağrısıdır (gövde + dış çizgi); aynı türün geometrisi paylaşılır. Atkı bu iki çağrının içindedir:
  türün geometrisinde ~690 köşe, rengini gövde malzemesi verir (sahnede görülen her atkı rengi için bir malzeme,
  gölgelendirici programı ortak); atkısız hayvanda atkı kemiği sıfıra ölçeklenir.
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

**2026-12-18, aynı makine, tepkiler ve ifadeler eklendikten sonra** (eski ve yeni derleme sırayla, 30'ar sn):

| Senaryo | Kare/sn | Tek çekirdeğin %'si | Bütün işlemcinin %'si | Bellek (PSS) |
|---|---|---|---|---|
| Yoğun, eski derleme (iki ölçüm) | 31.5 | 5.29 · 4.23 | 0.17 · 0.13 | ~503 MB |
| Yoğun, yeni derleme (iki ölçüm) | 30–31 | 5.41 · 4.20 | 0.17 · 0.13 | ~500 MB |
| Kalabalık: 40 kişi, saniyede 8 söz | 30–31 | 7.24 · 5.72 | 0.23 · 0.18 | ~520–565 MB |
| Kalabalık + sözlerin yarısında hareketli ifade | 26–30 | 6.04 · 6.26 · 5.38 | 0.17–0.20 | ~520–560 MB |

Tepkiler ve ifadeler ölçülebilir bir yük eklemedi: farklar aynı derlemenin ölçümden ölçüme oynaması kadar (bu makinede
yoğun sahne %4.2–5.4). Kalabalık sahnede tek çekirdek ölçüsüyle %5'in üstüne çıkılıyor; bütün işlemcinin %0.25'inin
altında. İfade ölçümü sayfanın kendi hareketli resmiyle yapıldı (`?simge`), ağdan resim indirmeden.

**2026-12-24, aynı makine, yedi yeni tür ve atkı eklendikten sonra** (eski ve yeni derleme sırayla üçer kez, 30'ar sn,
makine boştayken; yeni derlemede demo kişilerin üçte biri atkılı):

| Senaryo | Tek çekirdeğin %'si | Bütün işlemcinin %'si | Bellek (PSS) |
|---|---|---|---|
| Yoğun, eski derleme | 2.92 · 2.78 · 3.05 (ortanca 2.92) | 0.087–0.095 | ~350–490 MB |
| Yoğun, yeni derleme | 2.65 · 2.62 · 2.62 (ortanca 2.62) | 0.082–0.083 | ~405–480 MB |

Yeni türler ve atkı ölçülebilir bir yük eklemedi. Bu turda ölçüm aracı kare hızını okuyamadı (hata ayıklama kanalı
bağlantıyı kapatıyor, iki derlemede de); çizim ve GPU süreçlerinin işlemci payı önceki ölçümlerle aynı düzende.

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

## Sohbet bağlantıları

Tıpış hiçbir sohbete yazmaz, yalnız okur. Balonlardaki Twitch ifadeleri ve YouTube emojileri o platformun kendi resim
sunucusundan (`static-cdn.jtvnw.net`, `yt3.ggpht.com`) yüklenir; bu istekler ifadeyi gösteren bilgisayardan (şerit ya
da OBS) gider, yönlendiren adresi göndermez. Sohbete yazılan bağlantılar resim olarak açılmaz.

**Lumni.** Tıpış, Lumni'nin Social Stream Ninja için açtığı **resmî okuma ucunu** kullanır (`POST https://app.lumni.live/api/ssn/olaylar`,
yetki yalnız bağlantı anahtarında). Lumni'ye **hiçbir şey yazmaz**, kanalda izleyici olarak sayılmaz, sohbet metnini
kaydetmez. Anahtar bu bilgisayarda işletim sisteminin anahtar zinciriyle şifreli saklanır; Lumni'de anahtarı yenilersen ya
da bağlantıyı kapatırsan Tıpış bunu söyler, yenisini yapıştırırsın. Ayrıntı: [docs/lumni-entegrasyon.md](docs/lumni-entegrasyon.md).

**Twitch.** Twitch'in herkese açık sohbet sunucusuna (IRC) anonim izleyici olarak bağlanır: giriş, jeton, uygulama izni
yok. Silinen mesajın balonu kalkar, kanaldan yasaklananın hayvanı ayrılır.

**YouTube.** YouTube'un kendi açılır sohbet penceresinin okuduğu yoldan okur; API anahtarı ve giriş gerekmez. Resmî bir
API değildir: YouTube sayfasını değiştirirse sohbet bir süre okunamayabilir (ayarlarda «Sorun» yazar, sahne bozulmaz,
güncellemeyle düzelir).

**Kick ve diğerleri.** Kick otomatik erişimi engellediği için Tıpış Kick'e doğrudan bağlanmaz; sohbeti yayıncının kendi
[Social Stream Ninja](https://github.com/steveseguin/social_stream)'sı okur ve SSN'in aktarma sunucusuna
(`io.socialstream.ninja`) yollar, Tıpış o oturumu dinler. SSN bağımsız, kaynak kodu açık bir üçüncü taraftır; sohbet
onun sunucusundan geçer. Oturum kimliği gizlidir (kimde varsa oturumunu okuyabilir): Tıpış onu bu bilgisayarda şifreli
saklar ve SSN'e hiçbir komut göndermez. Twitch ya da YouTube'u ayrıca bağladıysan onların satırları SSN'den alınmaz.

## Geliştirme

```sh
npm install
npm run build && npm start      # masaüstü (Linux: scripts/yerel-dene.sh, kapatınca her şey kapanır)
npx electron . --demo           # yalnız geliştirme: uydurma sohbet
npm run dev                     # http://localhost:5199/?demo&onizleme
npm test
npx electron . --kare=/tmp/k.png --sorgu='vitrin=kedi,panda,tilki&onizleme=1&boy=200'
```

Sayfa parametreleri: `kaynak=ipc|sse` (uygulamadan), `demo`, `kopru`, `boy` (px), `hayvan` (en çok), `kalite=dusuk`,
`kare`, `onizleme` (akşam gökyüzü), `vitrin=tur,tur`, `evre=1..4`. Parametresiz sayfa boş sahnedir.

```
src/cekirdek/   saf simülasyon: dünya, komutlar, balon metni (three.js'siz, test edilir)
src/sahne/      three.js: hayvan yapıcı, türler, canlandırma, çizici, balon ve parçacık katmanı
src/kaynak/     olay kaynakları: Lumni (ssn), Twitch, YouTube, Social Stream Ninja oturumu, ortak yol (sohbet), demo,
                gömülü köprü, uzak (IPC / SSE)
src/merkez/     olay merkezi (Electron ana süreci): bütün bağlantılar, şerit ve OBS'e dağıtım, hayvan hafızası
electron/       masaüstü şeridi, tepsi, ayar penceresi, OBS yerel sunucusu
src-tauri/      Electron'suz deneme (Tauri)
scripts/        ölçüm (olc.mjs), tür görselleri, yerel deneme
site/           tanıtım sitesi
```

## Lisans

Kaynak kodu açık: [Commons Clause + MIT](LICENSE.md). Kullanabilir, değiştirebilir, paylaşabilirsin; satamaz, ücretli
bir ürünün ya da hizmetin parçası yapamazsın.
