# Lumni bağlantısı

Tıpış, Lumni kanalları için yapılmış **bağımsız, resmî olmayan** bir yan oyundur. Lumni'yi **yalnız okur**: Lumni'ye
mesaj ya da başka hiçbir şey yazmaz; sohbet metnini diske kaydetmez.

## Bağlantı anahtarı (`src/kaynak/ssn.ts`, ana süreçte `src/merkez` üzerinden)

Lumni, Social Stream Ninja için yayıncıya özel bir okuma ucu açar. Tıpış aynı ucu kullanır:

- **Anahtar:** Lumni'de *OBS ile yayın › Sohbet › Social Stream Ninja › Bağlantı anahtarı › Kopyala*. Biçim
  `lumni_ssn_` + 59 karakter. Tıpış'ın ayarlarına yapıştırılır, işletim sisteminin anahtar zinciriyle (`safeStorage`)
  şifreli saklanır. Sohbet için giriş gerekmez.
- **Uç:** `POST https://app.lumni.live/api/ssn/olaylar`, başlık `Authorization: Bearer <anahtar>`, gövde `{ son, istek }`.
  İlk çağrı (`son: null`) yalnız imleci döner (geçmiş gelmez); sonra iki saniyede bir o imleçten sonraki satırlar.
- **Satırlar** (Social Stream Ninja biçimi): `chatname`, `chatmessage`, `userid`, `chatimg`, `hasDonation` (ikram),
  `event: "follow" | "joined"`. Tıpış sözü, ikramı ve takibi kullanır; katılma ve konuk istekleri yok sayılır.
- **401:** anahtar yenilenmiş ya da bağlantı Lumni'de kapatılmış; Tıpış bunu söyler, dakikada bir yeniden dener.
- Tıpış `POST /api/ssn/yaz` ucunu **kullanmaz** (Lumni'ye yazmaz).

## Hayvanlar

Bu uç kişinin Lumni'deki yumurta hayvanını taşımaz. Bu yüzden:

- Her kişinin hayvanı kimliğinden sabit seçilen bir türle gelir; kişi sohbete `!hayvan kedi` yazarak türünü seçer.
- Evre söz sayısıyla büyür (5 → küçük, 20 → genç, 60 → olgun): kazanılır, satın alınmaz.
- Seçilen tür ve söz sayısı yerelde (`hayvanlar.json`, en çok 5000 kişi) tutulur; sohbet metni tutulmaz.

## İsteğe bağlı Lumni oturumu: gerçek hayvanlar, yayından çıkan (`src/kaynak/lumniOturum.ts`, `electron/lumni-giris.cjs`)

Ayarlarda «Lumni'de oturum aç» Tıpış'ın içinde **Lumni'nin kendi sayfasını** açar. Kişi orada hesabıyla girer ya da
misafir kalır (bir yayına girince misafir oturumu açılır, sonra «Misafir olarak bağlan»). Şifre, kod ve bot denetimi
Lumni'nin sayfasında kalır. Tıpış yalnız şunları alır: sayfanın kendi veri isteklerinden sunucu kökü ve açık anahtar
(yayımlanmış anahtar), sayfanın tarayıcı deposundaki oturum jetonları. Sonra pencereyi kapatır, geçici depoyu siler ve
oturumu bir kez tazeler: jetonun tek sahibi Tıpış olur. Oturum, anahtar gibi şifreli saklanır.

- **Kanal:** bağlantı anahtarının ilk 16 baytı kanal kimliğidir (`ssnKanali`); ayrıca sorulmaz.
- **Hayvanlar:** `rpc/kanal_hayvanlari_sohbet(p_kanal, p_kisiler)` → `[{kisi, tur, evre, solgun}]`. Lumni hayvanını
  sohbette gizleyen, kanaldan yasaklanan ya da okuyanla engeli olan kişi listede yoktur; yumurta (evre 0) gösterilmez.
  Kişinin ilk sözü cevaba dek bekletilir (önce atanmış hayvan inip sonra değişmesin). Lumni hayvanı atanmışın yerine
  geçer, `!hayvan` ona işlemez. Gerçek hayvanlar diske yazılmaz; son 25 dakikada yazanlarınki 5 dakikada bir yeniden
  sorulur: gizleyenin hayvanı sahneden kalkar («herkes» seçiliyse atanmış hayvana döner).
- **Kimin hayvanı insin:** «Herkesin» (hayvanı olmayana Tıpış bir hayvan verir) ya da «Yalnız hayvanı olanların».
- **Yayından çıkan:** `rpc/channel_roster(p_channel)` 30 saniyede bir okunur (Lumni'de son 90 saniyede görünen üyeler).
  Listede görülmüş biri art arda iki okumada yoksa ve son iki dakikada yazmadıysa hayvanı yürüyerek sahneden ayrılır
  (kapışmadaysa kapışma bitince). Liste misafirleri, gizli izleyenleri ve yayıncıyı göstermez; onlar ve liste
  okunamadığında ya da dolduğunda (200) kimse çıkarılmaz, eski uzun sessizlik kuralı geçer.
- Tıpış kanala izleyici olarak girmez (nabız yollamaz), Lumni'ye yazmaz. «Oturumu kapat» oturumu Lumni'de de kapatır.
- Oturum düşerse (tazelenemezse) sohbet sürer; ayarlarda uyarı çıkar, «Yalnız hayvanı olanların» seçiliyse yeni
  hayvan inmez.
- **Giriş yolları:** e-posta ya da telefon koduyla giriş ve misafir sorunsuz. Google gibi sağlayıcılar gömülü pencerede
  girişi reddedebilir; e-postadaki bağlantı sistem tarayıcısında açılacağı için kod kullanılmalı.

## Gömülü köprü (`src/kaynak/kopru.ts`)

Tıpış bir iframe içinde çalışıp olayları üst pencereden de alabilir; bu yol ağa hiç çıkmaz:

```html
<iframe src="https://tipis.kshup.com/oyna/?kopru=https://ornek.site" allowtransparency style="border:0;background:transparent"></iframe>
```
```js
// Üst pencere: Tıpış hazır olunca ({ tipis: 1, hazir: true }) olayları gönderir
iframe.contentWindow.postMessage({ tipis: 1, olay: { tip: "hayvan", bilgi: { kisi, tur, evre, solgun } } }, "https://tipis.kshup.com");
iframe.contentWindow.postMessage({ tipis: 1, olay: { tip: "mesaj", id, kisi, ad, metin, hedefKisi } }, "https://tipis.kshup.com");
// ayrıca: { tip: "sil", id } · { tip: "duzenle", id, metin } · { tip: "ikram", kisi, ad, adet } · { tip: "catladi" | "buyudu", kisi, ad }
//         { tip: "hayvansiz", kisi } · { tip: "ayrildi", kisi }
```
Tıpış yalnız `kopru` parametresindeki kökenden ve üst pencereden gelen, biçimi tutan olayı kabul eder (`olayOku`, testli).
