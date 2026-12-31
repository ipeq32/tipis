# Tıpış — proje talimatları

Lumni kanalları için doğmuş bağımsız, resmî olmayan bir yan oyun; Twitch, YouTube ve Kick (Social Stream Ninja ile)
sohbetlerini de okur. Sohbette yazanların 3B oyuncak hayvanları ekranın altındaki saydam şeride iner; sözleri başlarının üstünde balon olur, gezinir, cevaplaşınca buluşur, rızayla kapışır,
uyur. Masaüstü (Electron: Windows, macOS, Linux), OBS tarayıcı kaynağı ve Lumni web'e gömme aynı web derlemesini kullanır.

## Hisler (Lumni'den, ZORUNLU)
Her iş şu soruya cevap verir: hangi hissi, hangi anda güçlendiriyor? **Bağ** (karşılıklı cevaplaşma → hayvanlar buluşur),
**Görülmek** (gerçek sözle iniş, adıyla), **Aidiyet** (kanalın sürüsü), **İz** (evre büyür). Kural: ilgi ve statü
**kazanılır, satın alınmaz** (kapışma yazı-tura; ikram kutlatır ama üstünlük vermez); sahte fark edilme yok (hayvan
yalnız gerçek mesajla hareketlenir); kapışma **rızayla** (davet edilen `!kabul` yazmadan kavga yok).

## Bütçe (kullanıcı: «işlemcinin en çok %5'i, RAM'in çok az kısmı»)
- Sürekli `requestAnimationFrame` YOK. Kare hızı sahneye göre: aktif 30, durgun 15, uyku 5, boş 0 (`sahne/cizici.ts`).
- Hayvan başına 2 çizim çağrısı (gövde + dış çizgi); tür geometrisi paylaşılır; sürekli CSS animasyonu yok.
- Her performans değişikliğinden sonra `npm run build && node scripts/olc.mjs` ve sonucu README'deki tabloya yaz.
  Ölçülmemiş sayı yazma.

## Kabuklar
- **Electron** (`electron/`): asıl paket. Olay merkezi ana süreçte (bağlı her sohbet kaynağı aynı anda); şerit (IPC) ve OBS kipi (127.0.0.1 sunucusu, GPU kapalı).
- **Tauri** (`src-tauri/`): Electron'suz deneme. Linux'ta aynı GPU yolunda WebKitGTK ~1.6–2× işlemci harcadı, bellek
  kazancı görülmedi (README tablosu); pakete girmez. Ölçümde GPU yolunu eşitle (`olc.mjs --mesa=0` ya da varsayılan).
  Windows/macOS'ta ölçülmeden «daha hafif» denmez.

## Güncelleme
`electron/guncelleme.cjs` (Pofuduk'un güncelleyicisinden): sürümlerdeki latest*.yml + macOS .zip. Sürüm çıkarken CI bunları
yükler; yüklemezse kurulu kopyalar güncellenemez. Yeni sürüm yalnız duyurulur, kişi «Şimdi güncelle» der. Deneme:
`TIPIS_GUNCELLEME_KAYNAGI=http://127.0.0.1:port` ile yerel kaynak (bkz. README).

## Görseller
- Hayvanlar **koddan** üretilir (`src/sahne/yaratik.ts`, `ekler.ts`, `turler.ts`): 36 tür tek iskeletin parametre farkı,
  4 evre kemik ölçeği. Model dosyası yok; Blender/üretilmiş model kullanılmaz (kullanıcı 2026-12-24: «kodla daha optimize
  ise kodda kalsın»). `LUMNI_TURLERI` (28) Lumni'nin türleri; Tıpış'a özgü türler (`fok` 2026-12-18; `kartal`, `serce`,
  `kanarya`, `baykus`, `penguen`, `papagan`, `kurt` 2026-12-24) `TURLER`'in SONUNA eklenir ve kimlikten atamaya girmez
  (`turSec` yalnız `LUMNI_TURLERI`): yoksa herkesin hayvanı değişir. Kuşlar: `kanat` (kol kemiğinde), `kusAyagi`,
  agiz `gaga`, kuyruk `tuy`. Yeni türde: `scripts/turler.mjs` listesi + `npm run turler <tur>` + `site/src/sayfa.mjs`
  `hayvanlar` (+ `site.css` bal peteği satırları).
- **Atkı** (kullanıcı 2026-12-24): `src/cekirdek/atki.ts`. Yalnız renk adları (takım adı, arma, logo YOK; mağaza
  incelemesi). İzleyici `!atkı sarı kırmızı` / `!atkı yok` (seçim `hayvanlar.json`'da), yayıncı «Kanal atkısı» (ayar
  `atki`): merkez seçmeyen herkese kanalınkini giydirir (`Merkez.atkiAyarla`), sahneye yalnız geçerli kimlik gider
  (`olayOku`). Çizim: K.atki kemiği (gövdeye bağlı), köşe rengi şerit işareti, renk `malzeme.ts` gölgelendiricisinden;
  hayvan başına geometri ya da çizim çağrısı eklenmez. Ücretsiz, üstünlük vermez.
- Hayvan listesinin yayında görünen adresi `tipis.kshup.com/hayvanlar` (`site/public/hayvanlar/` → ana sayfanın
  `#hayvanlar` bölümü); `!hayvan` cevabı ve komutlar kartı bunu verir.
- Lumni'nin kendi hayvan modelleri ve onlardan çizilmiş kareler bu depoya GİRMEZ, yapay zekâ araçlarına örnek olarak
  VERİLMEZ (lisansları buna izin vermez). Bütün görseller bu depodaki koddan üretilir.
- Görsel denetim: `npx electron . --kare=/tmp/k.png --sorgu='vitrin=kedi,panda&onizleme=1&boy=200'` (`&poz=alkis` tepki
  pozu, `&top` top).

## Lumni sözleşmesi (yalnız okuma)
Lumni tarafında hiçbir şey değiştirilmez. Bağlantı = yayıncının Lumni'den kopyaladığı **bağlantı anahtarı** (`lumni_ssn_…`,
«OBS ile yayın › Sohbet › Social Stream Ninja»): `POST https://app.lumni.live/api/ssn/olaylar` (Bearer anahtar, `{son,
istek}`), ayrıntı `docs/lumni-entegrasyon.md`. Anahtar depoya, pakete, .env'e KONMAZ; safeStorage ile şifreli saklanır.
`/api/ssn/yaz` kullanılmaz: Lumni'ye **hiçbir şey yazılmaz**; sohbet metni diske yazılmaz. Uç kişinin Lumni hayvanını
taşımaz: tür kimlikten sabit ya da `!hayvan`, evre söz sayısıyla (yerel `hayvanlar.json`).
**İsteğe bağlı Lumni oturumu** (kullanıcı 2026-12-17, «Yol 1»): ayarlardaki «Lumni'de oturum aç», Tıpış'ın içinde
Lumni'nin KENDİ sayfasını açar (`electron/lumni-giris.cjs`); kişi hesabıyla girer ya da misafir kalır, Tıpış yalnız
sayfanın deposundaki jetonu ve isteğindeki açık anahtarı alır, pencereyi kapatıp geçici depoyu siler (jetonun tek
sahibi). Oturumla YALNIZ iki okuma + tazeleme/çıkış (`src/kaynak/lumniOturum.ts`): kişinin hayvanı
(`kanal_hayvanlari_sohbet`) ve kanalda kim var (`channel_roster`). Nabız yok, yazma yok. Gerçek hayvanlar diske yazılmaz,
5 dk'da bir yeniden sorulur (gizleyen kalkar). Seçim: «herkes» / «sahipler» (yalnız Lumni hayvanı olanlar). Yayından
çıkan: listede görülmüş biri art arda iki okumada yoksa ve 2 dk yazmadıysa hayvanı yürüyerek ayrılır; listede hiç
görünmeyen (misafir, gizli izleyen, yayıncı) için eski uzun sessizlik. Google girişi gömülü pencerede reddedilebilir.
Kurulu uygulamada **demo yok** (kullanıcı isteği): hiçbir sohbet bağlı değilse sahne boş, ayar penceresi açılır. Demo yalnız `--demo`
(geliştirme, ölçüm, CI) ve sitede.

## Öteki platformlar (yalnız okuma; kullanıcı 2026-12-17)
Merkez bağlı her kaynağı aynı anda çalıştırır (`src/merkez/merkez.ts`); ortak yol `src/kaynak/sohbet.ts` (`Suru`). Kişi
kimliği platform önekli (`twitch:ID`, `yt:UC…`, `kick:ID`…); Lumni kimlikleri öneksiz kalır (eski `hayvanlar.json`
bozulmasın). «Sahipler» seçimi yalnız Lumni satırlarına uygulanır. Balon sınırı: kaynak başına 6/sn, toplam 8/sn; fazlası
düşmez, balonsuz iner (sayı yine artar); `!` komutları sınırsız. Kaynak aynı hayvan bilgisini 20 dk'da bir yeniden yollar, merkez 25 dk tutar: sonradan açılan
sayfa da hayvanı bilir. `hayvanlar.json` taşarsa önce platform önekli kayıtlar düşer (Lumni izleyicilerinin izi korunur).
- **Twitch** (`twitch.ts`): anonim IRC (`justinfan…`, `wss://irc-ws.chat.twitch.tv`), giriş ve jeton yok, **hiçbir şey
  yazılmaz** (PRIVMSG gönderilmez). Silinen mesaj balonu kalkar, yasaklananın hayvanı ayrılır.
- **YouTube** (`youtube.ts`): youtube.com açılır sohbet penceresinin okuduğu iç uç (`/live_chat`, `youtubei/v1/live_chat/
  get_live_chat`), anahtarsız. Resmî API değil: YouTube değiştirirse bozulabilir; durum «Sorun» der, sahne bozulmaz.
  YouTube'un web istemcisi tarayıcı olmayan isteği reddettiği için (400 «invalid argument») istekler tarayıcı adıyla
  gider; çerez, giriş, doğrulama aşma yok. İlk cevap son dakikaların geçmişidir: sayılmaz, inmez.
- **Kick ve ötekiler** (`ssnOturum.ts`): yayıncının kendi Social Stream Ninja'sı (üçüncü taraf) sohbeti
  `wss://io.socialstream.ninja/join/OTURUM/4`'e yollar, Tıpış yalnız dinler, SSN'e komut göndermez. Oturum kimliği
  gizlidir: safeStorage ile şifreli (`ssn-oturum.bin`), ekranda maskeli, depoya ve kayıtlara girmez. Doğrudan bağlı
  platformların satırı SSN'den alınmaz.
- **Kick'e doğrudan bağlanılmaz:** Kick otomatik erişimi Cloudflare ile engelliyor; bunu aşan hiçbir yol (gizli pencere,
  başlık taklidi, tarayıcı oturumu ödünç alma) kullanılmaz. Kick yalnız SSN üzerinden.

## Tepkiler, ifadeler, oyunlar (kullanıcı 2026-12-18)
- **Tepki** (`src/cekirdek/tepki.ts`): hayvan YALNIZ sahibinin gerçek sözündeki duyguya karşılık verir (geçmiş satırı
  değil), kişi başına 2 sn'de bir; hiçbir şey kazandırmaz. **Coşku:** 8 sn'de 4 kişi aynı duygu → o hayvanlar birlikte
  zıplar (30 sn'de bir). Ödeme (ikram) fazladan tepki vermez.
- **İfadeler** (`src/cekirdek/simge.ts`): kaynaktan yalnız kimlik + ad gelir, resim adresi sahnede SABİT kalıptan
  kurulur (Twitch `static-cdn.jtvnw.net`, YouTube `yt3.ggpht.com`); köprü (`olayOku`) kalıba uymayanı atar, sayfa CSP'si
  başka adresten resim yüklemez. Sohbete yazılan bağlantı ASLA resim olarak açılmaz. `<img>` DOM ile kurulur
  (`innerHTML` yok), boyu sabit (balon ölçümü doğru kalsın), balon kapanınca kaldırılır; aynı anda en çok 3 hareketli.
  7TV/BTTV/FFZ çekilmez (üçüncü taraf, ayrı istek): yazı kalır, tepkiyi tetikler. Kick ifadeleri SSN'den yazı gelir.
  Lumni GIF'i gösterilemez (Lumni ucu adres göndermiyor; Lumni tarafı değişmeden yapılmaz). Super Sticker alınmaz.
- **Oyunlar:** `!takla`, `!kalp @ad`, `!beşlik @ad`, `!top` (tek top, 45 sn dokunulmazsa kaybolur), `!dalga` (6 sn
  toplanır, 20 sn'de bir), 3 kişi dans → parti. **Yayıncının partisi** (kullanıcı 2026-12-27): yayıncı `!parti`
  (yayıncı YALNIZ platform işaretinden: Twitch oda kimliği = kişi kimliği ya da broadcaster rozeti, YouTube OWNER rozeti;
  Lumni ve SSN işaretlemiyor, asla görünen addan) ya da tepsideki «Parti başlat» → `{tip:"parti"}` olayı: sahnedeki
  herkes 8 sn dans eder, konfeti, havai fişek (Dunya fişekleri birer birer yollar: parçacık havuzu 150), 20 sn'de bir.
  Aşağıdaki kuralın TEK istisnası: kimsenin `sonEylem`i değişmez, balon konmaz, kapışma/iniş/koşu/gidiş bölünmez.
  İzleyicinin `!parti`si = `!dans`. Sitede yayıncı ziyaretçidir. Başkasının hayvanını yalnız ona yönelik gerçek bir eylem etkiler (bakış,
  kalp, beşlikte karşılık zıplama; `!selam` gibi), kendi başına hareket ettirmez; kapışma eskisi gibi `!kabul` ister.
- **Rövanş** (kullanıcı 2026-12-31): `mozaik_panda` kapışmada KAYBEDERSE yeneni iki posta döver (yerden yere üç vuruş;
  pervane, fırlatma, üstüne oturma), tacı alır, lafını söyler (~15 sn). `src/cekirdek/rovans.ts` zaman çizelgesi ve konum
  (zamanın saf işlevi), poz `canlandir.ts` (`dovuyor`, `savruluyor`, `Hayvan.beden`). Yazı-tura değişmez, kapışma yine
  rızayla başlar, seyirciler etkilenmez; sürerken ikisine komut, parti, tepki işlemez. Kişi görünen addan
  tanınır (`rovansciMi`, birebir ad), her platformda ve her kanalda (kullanıcının kararı; yetki değil şaka). Laflar `ROVANS_SOZLERI`'nde ve YALNIZ kullanıcının tek tek
  onayladıkları girer (boşsa balon çıkmaz); «kimsenin ağzına söz konmaz» kuralının tek istisnası.
- Ölçüm: `?demo&simge` sözlerin yarısına sayfanın kendi hareketli resmini koyar (`public/olcum/`), ağdan indirmeden;
  `node scripts/olc.mjs --senaryo=sel,ifade`.

## Lisans ve dil
Commons Clause + MIT (`LICENSE.md`): kullanılır, değiştirilir, paylaşılır; satılamaz, ücretli hizmetin parçası olamaz.
Metinlerde «açık kaynak» değil «kaynak kodu açık». Kod tanımlayıcıları ve metinler Türkçe.

## Site
`site/` — tanıtım sitesi (statik, `site/public` depoya girer). Asıl adres Cloudflare Workers (`site/wrangler.jsonc`),
yedek GitHub Pages (`.github/workflows/site.yml`). Tasarım becerileri `~/.agents/skills` altında (frontend-design,
animate, emil-design-eng…); site işinde bunlar kullanılır.

## Kod düzeni
~1000 satırı aşan dosya mantıklı sınırlardan bölünür. Testler: `npm test` (vitest; çekirdek ve kaynak çeviricileri).
