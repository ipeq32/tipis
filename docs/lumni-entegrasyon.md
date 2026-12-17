# Lumni bağlantısı

Tıpış, Lumni kanalları için yapılmış **bağımsız, resmî olmayan** bir yan oyundur. Lumni'yi **yalnız okur**: Lumni'ye
mesaj, beğeni, varlık bildirimi ya da başka hiçbir şey yazmaz; sohbet metnini diske kaydetmez.

## Giriş: kişinin kendi oturumu (masaüstü, `electron/lumni-giris.cjs`)

Uygulama Lumni'nin **kendi sayfasını** ayrı bir pencerede açar; kişi orada her zamanki gibi girer ya da bir kanala misafir
olarak girer. Girişin bütün denetimleri Lumni'nin kendi sitesinde, gerçek kişiyle çalışır; Tıpış bunları atlatmaz.
«Bu oturumu kullan» denince:

- Lumni'nin herkese açık istemci bağlantı bilgisi (Supabase adresi ve herkese açık anahtar) sitenin kendi isteklerinden,
  yalnız giriş penceresinin Lumni sayfasındayken attığı https isteklerinden okunur,
- oturum sitenin tarayıcı deposundan alınır; bağlantı bilgisiyle eşleşmezse reddedilir,
- sitenin kendi kopyası silinir (aynı yenileme anahtarını iki istemci kullanırsa sunucu ikisini birden kapatabilir),
- oturum işletim sisteminin anahtar zinciriyle (`safeStorage`) şifreli saklanır, yenilendikçe güncellenir; «Çıkış yap» siler.

Depoda, pakette ya da derleme ayarlarında Lumni anahtarı yoktur.

## Okuma (`src/kaynak/lumni.ts`, ana süreçte `src/merkez` üzerinden)

Lumni web'in bir izleyici olarak kanal sohbetini okurken yaptıklarının aynısı:

- **Kanal:** kişinin yazdığı adres adı (ya da yapıştırdığı bağlantı) kanalın kimliğine çevrilir.
- **Canlı akış:** kanalın özel yayın konusu; mesaj satırları, silme ve düzenleme olayları, «hayvanını sohbette gösterme»
  değişince gelen dürtü (o kişinin hayvanı yeniden sorulur; artık gösterilmiyorsa sahneden hemen kalkar).
- **Yakın geçmiş:** son 20 dakikada konuşanların hayvanları sahneye balonsuz yerleşir.
- **Hayvanlar:** yalnız sahibinin sohbette gösterdiği hayvanlar.
- **Engeller:** üye oturumunda kişinin kendi engellediklerinin canlı satırları düşer (Lumni web de böyle yapar).

**Bilinen riskler**
- **Resmî değil:** Lumni bu yolu değiştirirse Tıpış'ın güncellenmesi gerekir.
- **Doğrudan misafir yolu** (giriş penceresi olmadan, yalnız geliştirme derlemesinde `.env` verilirse) Lumni'nin giriş
  denetimlerine takılabilir; masaüstü uygulaması bu yolu kullanmaz.

## Gömülü köprü (`src/kaynak/kopru.ts`)

Tıpış bir iframe içinde çalışıp olayları üst pencereden de alabilir; bu yol ağa hiç çıkmaz, oturum gerektirmez:

```html
<iframe src="https://tipis.kshup.com/oyna/?kopru=https://ornek.site" allowtransparency style="border:0;background:transparent"></iframe>
```
```js
// Üst pencere: Tıpış hazır olunca ({ tipis: 1, hazir: true }) olayları gönderir
iframe.contentWindow.postMessage({ tipis: 1, olay: { tip: "hayvan", bilgi: { kisi, tur, evre, solgun } } }, "https://tipis.kshup.com");
iframe.contentWindow.postMessage({ tipis: 1, olay: { tip: "mesaj", id, kisi, ad, metin, hedefKisi } }, "https://tipis.kshup.com");
// ayrıca: { tip: "sil", id } · { tip: "duzenle", id, metin } · { tip: "ikram", kisi, ad, adet } · { tip: "catladi" | "buyudu", kisi, ad }
//         { tip: "hayvansiz", kisi }
```
Tıpış yalnız `kopru` parametresindeki kökenden ve üst pencereden gelen, biçimi tutan olayı kabul eder (`olayOku`, testli).
