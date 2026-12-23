const SITE = 'https://tipis.kshup.com';
const SURUM = '0.6.0';
const DEPO = 'ipeq32/tipis';
const github = `https://github.com/${DEPO}`;
const STORE = 'https://apps.microsoft.com/detail/9N36584GZ6FT';
const APP_STORE = 'https://apps.apple.com/app/id6849651949';
const lisans = `${github}/blob/main/LICENSE.md`;
const csp = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; "
  + "font-src 'self'; connect-src 'self' https://api.github.com; object-src 'none'; base-uri 'self'; form-action 'none'";

const hayvanlar = [
  ['ayi', 'Ayı', 'Bear', 116, 186],
  ['kedi', 'Kedi', 'Cat', 116, 197],
  ['domuz', 'Domuz', 'Pig', 117, 190],
  ['tavsan', 'Tavşan', 'Rabbit', 117, 228],
  ['sincap', 'Sincap', 'Squirrel', 122, 201],
  ['kopek', 'Köpek', 'Dog', 116, 176],
  ['kaplan', 'Kaplan', 'Tiger', 117, 186],
  ['panda', 'Panda', 'Panda', 116, 187],
  ['aslan', 'Aslan', 'Lion', 121, 190],
  ['tilki', 'Tilki', 'Fox', 116, 205],
  ['inek', 'İnek', 'Cow', 130, 184],
  ['rakun', 'Rakun', 'Raccoon', 117, 193],
  ['maymun', 'Maymun', 'Monkey', 116, 175],
  ['geyik', 'Geyik', 'Deer', 130, 230],
  ['fil', 'Fil', 'Elephant', 138, 176],
  ['suaygiri', 'Su aygırı', 'Hippopotamus', 121, 173],
  ['boga', 'Boğa', 'Bull', 129, 198],
  ['koala', 'Koala', 'Koala', 125, 189],
  ['at', 'At', 'Horse', 116, 200],
  ['gergedan', 'Gergedan', 'Rhinoceros', 119, 192],
  ['zebra', 'Zebra', 'Zebra', 116, 201],
  ['tekboynuz', 'Tek boynuz', 'Unicorn', 116, 207],
  ['koyun', 'Koyun', 'Sheep', 116, 187],
  ['buldok', 'Buldok', 'Bulldog', 121, 171],
  ['ren', 'Ren geyiği', 'Reindeer', 118, 230],
  ['terrier', 'Terrier', 'Terrier', 117, 189],
  ['esek', 'Eşek', 'Donkey', 116, 230],
  ['tembel', 'Tembel hayvan', 'Sloth', 117, 176],
  ['fok', 'Fok balığı', 'Seal', 120, 177],
  ['kartal', 'Kartal', 'Eagle', 116, 176],
  ['serce', 'Serçe', 'Sparrow', 116, 178],
  ['kanarya', 'Kanarya', 'Canary', 116, 180],
  ['baykus', 'Baykuş', 'Owl', 116, 185],
  ['penguen', 'Penguen', 'Penguin', 118, 177],
  ['papagan', 'Papağan', 'Parrot', 116, 175],
  ['kurt', 'Kurt', 'Wolf', 116, 200],
];

const simge = (icerik, sinif = '') => `<svg class="simge ${sinif}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${icerik}</svg>`;
const gunes = simge('<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4L19 5"/>', 'gunes');
const ay = simge('<path d="M20.8 14.5A9.2 9.2 0 0 1 9.5 3.2a9.2 9.2 0 1 0 11.3 11.3Z"/>', 'ay');
const indir = simge('<path d="M12 3v12m-5-5 5 5 5-5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>');
const ekran = simge('<rect x="2" y="4" width="20" height="14" rx="2"/><path d="M9 21h6m-3-3v3"/>');
const sohbet = simge('<path d="M3 12c0-5 3.5-8 9-8s9 3 9 8-3.5 8-9 8a11 11 0 0 1-4-.8l-5 1.3L4.2 16A8 8 0 0 1 3 12Z"/><path d="M8 12h.1m3.9 0h.1m3.9 0h.1"/>');

const ufuk = `<svg class="tepeler" viewBox="0 0 1440 380" preserveAspectRatio="none" aria-hidden="true">
  <defs>
    <path id="cam" d="M-2 0v-13h-13l9-17h-5l7-15h-4l8-21 8 21H4l7 15H6l9 17H2V0Z"/>
    <path id="koru" d="M0 0q-6-6 3-23t9-22q10 20 10 28T31 0Z"/>
  </defs>
  <g fill="var(--bulut)">
    <path d="M-10 95q38-4 55 0c15-29 65-28 73 3q34-6 53 6h-181Zm215 20q41-8 67 0Zm542 34q27-10 51-6c17-31 69-24 79 1q27-5 63 5Z"/>
    <path d="M998 63q23-8 38-7c10-19 38-23 55-9 14-37 78-42 94 7q35-4 55 9Zm259 15q35-10 89 0ZM76 198q78-9 124 0Z"/>
  </g>
  <path fill="var(--uzak)" d="M0 214q80-31 177 13t181 13c100-23 129-60 226-23s127 27 225-27 130-24 242 20c172 67 237-103 389-63v233H0Z"/>
  <path fill="var(--orta)" d="M0 175c121 1 205 136 384 100s246-2 357-37 201-43 291-2 226 63 408-58v202H0Z"/>
  <g fill="var(--yakin)">
    <path d="M0 222c151 11 247 94 387 85s201 5 362-41 215-7 335 22 254-9 356-61v153H0Z"/>
    <use href="#cam" x="91" y="258"/><use href="#cam" x="115" y="268" transform="translate(21 34) scale(.87)"/>
    <use href="#koru" x="159" y="276"/><use href="#cam" x="728" y="282"/><use href="#cam" x="753" y="270"/>
    <use href="#cam" x="824" y="267"/><use href="#koru" x="908" y="269"/><use href="#cam" x="1352" y="275"/>
  </g>
  <g fill="var(--zemin)">
    <path d="M0 252c150 42 197 91 409 89 232-2 309 15 503-54s263 98 528-31v124H0Z"/>
    <use href="#cam" transform="translate(12 288) scale(2.35)"/><use href="#cam" transform="translate(65 304) scale(1.7)"/>
    <use href="#cam" transform="translate(115 317) scale(1.25)"/><use href="#cam" x="144" y="325"/>
    <use href="#cam" transform="translate(897 302) scale(1.4)"/><use href="#cam" x="850" y="320"/>
    <use href="#cam" transform="translate(1418 283) scale(2.2)"/><use href="#cam" transform="translate(1379 305) scale(1.35)"/>
  </g>
</svg>`;

const dostlar = `<svg viewBox="0 0 800 330" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="isik" x2="0" y2="1">
      <stop stop-color="#fff1ae" stop-opacity="0"/><stop offset="1" stop-color="#fff1ae" stop-opacity=".64"/>
    </linearGradient>
    <radialGradient id="tarcin" cx=".33" cy=".18" r=".8">
      <stop stop-color="#ffd28a"/><stop offset=".8" stop-color="#ff923e"/><stop offset="1" stop-color="#db5729"/>
    </radialGradient>
    <radialGradient id="pofi" cx=".27" cy=".22" r=".85">
      <stop stop-color="#fff5ff"/><stop offset=".75" stop-color="#d6bdf9"/><stop offset="1" stop-color="#9870c3"/>
    </radialGradient>
    <g id="goz"><ellipse rx="5" ry="7" fill="#381e34"/><circle cx="-1.5" cy="-2.8" r="1.7" fill="white"/></g>
    <path id="parilti" d="M0-13Q1 0 10 0 1 1 0 13-1 1-10 0-1 0 0-13"/>
  </defs>
  <path fill="url(#isik)" d="M236 0h118l43 312H193Z"/>
  <g fill="#fff4c2">
    <use href="#parilti" x="199" y="125"/><use href="#parilti" x="387" y="89"/>
    <use href="#parilti" x="416" y="194"/><use href="#parilti" x="224" y="260"/>
    <use href="#parilti" x="359" y="262"/><circle cx="373" cy="135" r="3"/><circle cx="178" cy="198" r="2"/>
    <circle cx="399" cy="237" r="2.5"/><circle cx="257" cy="278" r="2"/><circle cx="601" cy="247" r="2.5"/>
  </g>
  <path stroke="#fff1ae" stroke-width="3" stroke-linecap="round" d="M231 95v23m124-40v28m37 51v19M198 164v13"/>
  <ellipse cx="295" cy="312" rx="102" ry="9" fill="#ffd784" opacity=".66"/>
  <ellipse cx="295" cy="312" rx="49" ry="5" fill="#a34824" opacity=".5"/>
  <ellipse cx="504" cy="312" rx="80" ry="8" fill="#321938" opacity=".4"/>
  <g transform="translate(294 168) rotate(9)" stroke="#793425" stroke-width="3.5" stroke-linejoin="round">
    <path d="M-32 56c-59 17-61-24-57-36" stroke-width="26" stroke-linecap="round"/>
    <path d="M-32 56c-59 17-61-24-57-36" stroke="#fb8b35" stroke-width="19" stroke-linecap="round"/>
    <path d="M-90 32q-1-7 1-12" stroke="#ffebbd" stroke-width="19" stroke-linecap="round"/>
    <path fill="url(#tarcin)" d="M-39 16c-39-21-48 18-5 25-1 34 18 38 44 38 37 0 46-17 45-38 40-4 36-46-5-25Z"/>
    <ellipse cy="52" rx="27" ry="22" fill="#ffedc7" stroke="none"/>
    <ellipse cx="-23" cy="71" rx="16" ry="14" fill="#fff0cc"/><ellipse cx="27" cy="71" rx="16" ry="14" fill="#fff0cc"/>
    <path fill="url(#tarcin)" d="M-65-14c-2-14 0-49 7-56 6-5 23 4 37 14a98 98 0 0 1 45 0c15-12 30-19 35-14 6 5 10 32 7 55C79 20 51 39 1 39s-77-20-66-53Z"/>
    <path fill="#ec7957" stroke="none" d="M-57-36q0-26 4-26l20 12Zm114 0q0-26-4-26L34-50Z"/>
    <path stroke="#e66c24" stroke-width="7" stroke-linecap="round" d="M-11-50v8M3-52v14m14-12v8"/>
    <ellipse cx="10" cy="16" rx="39" ry="20" fill="#ffeac4" stroke="none"/>
    <g stroke="none"><use href="#goz" x="-15" y="-6"/><use href="#goz" x="38" y="-6"/></g>
    <path stroke="#ff8660" stroke-width="7" stroke-linecap="round" d="M-34 5h9m71-2h8"/>
    <path d="M0 8q10 2 19 0c-1 16-17 17-19 0Z" fill="#b34438"/><path d="M7 2h6l-3 3Z" fill="#763126"/>
  </g>
  <g transform="translate(510 250) rotate(-6)" stroke="#583462" stroke-width="3.5" stroke-linecap="round">
    <circle cx="44" cy="46" r="15" fill="#ebdaff"/>
    <ellipse cy="30" rx="41" ry="33" fill="url(#pofi)"/>
    <ellipse cx="-24" cy="52" rx="16" ry="11" fill="#f8eaff"/><ellipse cx="23" cy="52" rx="16" ry="11" fill="#f8eaff"/>
    <path fill="url(#pofi)" d="M-45-39c-30-86 21-106 28-12 9-2 18-2 27 0 28-95 78-52 29 9C87 3 47 33-1 33s-87-28-44-72Z"/>
    <path d="M-36-59q-9-30-3-34m72 37q11-26 19-24" stroke="#efabc4" stroke-width="10"/>
    <g stroke="none"><use href="#goz" x="-39" y="-13"/><use href="#goz" x="9" y="-13"/></g>
    <path d="M-50-3h5m64 2h8" stroke="#f594ad" stroke-width="7"/>
    <path d="M-23-3q6 7 9 0 4 7 9 0" stroke-width="3"/>
    <ellipse cx="-31" cy="30" rx="12" ry="14" fill="#ecdfff"/><ellipse cx="14" cy="30" rx="12" ry="14" fill="#ecdfff"/>
  </g>
  <path fill="#e8407e" stroke="#ffcedb" stroke-width="2" d="M431 143c-21-18-31-31-17-36q8-2 12 6c6-19 32-7 5 30Z"/>
</svg>`;

export function sayfa(dil) {
  const x = (tr, en) => dil === 'tr' ? tr : en;
  const kok = x('', '../');
  const diger = x('en/', '../');
  const digerDil = x('en', 'tr');
  const slogan = x('Sen yazınca hayvanın sohbete iner.', 'Type in chat, and your pet drops in.');
  const giris = x('Lumni, Twitch, YouTube ya da Kick sohbetinde yazan herkesin bir hayvanı var; yayında sana eşlik ediyor. Sohbete bir “selam” yaz, gözün ekranın altında olsun.',
    'Everyone who writes in Lumni, Twitch, YouTube or Kick chat has a pet, and it keeps them company on stream. Say hi in chat and watch the bottom of the screen.');
  const duraklar = [
    ['20:14', x('İlk sözün', 'Your first hello'),
      x('Hayvanın bir ışık huzmesiyle iner. Yere değer değmez başının üstünde ilk sözün belirir: “Selam!”',
        'Your pet floats down in a beam of light. The moment it lands, your words appear in a bubble over its head.')],
    ['20:31', x('Burun buruna', 'Nose to nose'),
      x('Pofi’ye seslenince pandası başını çevirir. Pofi de sana cevap verince ikisi birbirine koşar. Aralarında kalpler uçuşur.',
        'Mention Pofi and the panda turns to look. When Pofi replies, the two pets run to meet each other, hearts floating between them.')],
    ['21:05', x('Taç kimin?', 'Who gets the crown?'),
      x('<code>!kapış @Pofi</code> yazarsın. Pofi <code>!kabul</code> derse ortalığı bir toz bulutu kaplar. Toz dağılınca yazı turayı kazanan üç dakikalığına taç takar.',
        'Type <code>!kapış @Pofi</code>. If Pofi replies with <code>!kabul</code>, the pets tumble into a cloud of dust. A coin toss decides who wears the crown for three minutes.')],
    ['22:10', x('Hep birlikte', 'All together'),
      x('Yayında komik bir an oluyor, sohbette birkaç kişi aynı anda “hahaha” yazıyor. Hayvanları birlikte zıplıyor, sahnenin ortasında koca bir “HAHAHA” beliriyor.',
        'Something funny happens on stream and a few people type “hahaha” at once. Their pets jump together and a big “HAHAHA” pops up over the stage.')],
    ['23:40', x('Uykusu geldi', 'Time for a nap'),
      x('Sen okumaya dalınca hayvanın kıvrılıp uyur. Uzun süre sesin çıkmazsa usulca sahneden ayrılır.',
        'While you catch up on chat, your pet curls up for a nap. Stay quiet a little longer and it slips offstage.')],
    [x('Ertesi akşam', 'Next evening'), x('Yine buradasınız', 'Back together'),
      x('Bir “selam” daha, yine aynı ışık. Dün akşam çok yazdıysan hayvanın bu kez biraz daha büyük iner.',
        'Another hello, the same beam of light. If you chatted a lot last night, your pet lands a little bigger this time.')],
  ];
  const komutlar = [
    ['!zıpla', x('Zıplar.', 'Jump.')],
    ['!dans', x('Dans eder.', 'Dance.')],
    ['!uyu', x('Kıvrılıp uyur.', 'Curl up for a nap.')],
    ['!hayvan kedi', x(`Hayvanının türünü seçer (${hayvanlar.length} tür, yukarıdaki listeden).`, `Pick your pet’s kind (${hayvanlar.length} kinds, see the list above).`)],
    ['!atkı sarı kırmızı', x('Boynuna iki renkli atkı takar; tek renk de olur. <code>!atkı yok</code> çıkarır.', 'Put a two-colour scarf on your pet, or a single colour. <code>!atkı yok</code> takes it off.')],
    ['!takla', x('Havada takla atar.', 'Do a somersault.')],
    ['!top', x('Topu getirir; top varsa koşup vurur.', 'Drop a ball in, or run over and kick it.')],
    ['!dalga', x('Dalga başlatır; birkaç saniye içinde yazan herkes sırayla zıplar.', 'Start a wave; everyone who joins within a few seconds jumps in turn.')],
    ['!kalp @ad', x('Ona kalpler uçurur.', 'Send hearts flying to someone.')],
    ['!beşlik @ad', x('Koşup onunla çak yapar.', 'Run over for a high five.')],
    ['!selam @ad', x('Selam vermeye koşar.', 'Run over to say hi.')],
    ['!sarıl @ad', x('Sarılmaya koşar.', 'Run over for a hug.')],
    ['!kapış @ad', x('Kapışmaya davet et.', 'Challenge someone to a duel.')],
    ['!kapış', x('Kim isterse onunla kapış.', 'Challenge anyone who’s up for it.')],
    ['!kabul', x('Daveti kabul et.', 'Accept the challenge.')],
    ['!pas', x('Daveti geri çevir.', 'Turn it down.')],
  ];
  const cip = komut => `<button type="button" class="komut-cipi" data-komut="${komut.replace('@ad', '@Pofi')}">${komut}</button>`;
  const sistemler = [
    ['windows', 'Windows', 'x64 / ARM64'],
    ['mac', 'macOS', 'Apple Silicon / Intel'],
    ['linux', 'Linux', 'AppImage / DEB / RPM'],
  ];
  const selam = x('Selam Pofi!', 'Hi Pofi!');
  const ornek = [
    ['Pofi', 'mor', x('Kimler burada?', 'Who’s here?')],
    ['Mavi', 'yesil', x('Ben geldim!', 'I’m here!')],
    ['Pofi', 'mor', '!dans'],
    ['Mavi', 'yesil', '!zıpla'],
    ['Tarçın', 'turuncu', selam],
    ['Pofi', 'mor', x('Hoş geldin @Tarçın!', 'Welcome @Tarçın!')],
    ['Tarçın', 'turuncu', '!sarıl @Pofi'],
  ];
  const marka = `<a class="marka" href="#bas"><img src="${kok}favicon.svg" width="34" height="34" alt="">Tıpış</a>`;
  // Sabit bağlantılar (JavaScript yoksa ya da GitHub sorgusu düşerse): bu sürümün dosyaları. site.js son sürümle değiştirir.
  // Windows'ta kurulum Microsoft Store'dan: imzalı, Store günceller. Sürümlerdeki exe'ler kalır (kurulu kopyalar oradan güncellenir).
  // macOS'ta önce App Store, yanında Apple onaylı .dmg'ler. data-magaza'lı bağlantıyı site.js silmez, ana düğme ona gider.
  const paketDosyalari = {
    mac: [['mac-arm64.dmg', 'Apple Silicon (.dmg)'], ['mac-x64.dmg', 'Intel (.dmg)']],
    linux: [['linux-x86_64.AppImage', 'AppImage'], ['linux-amd64.deb', 'DEB'], ['linux-x86_64.rpm', 'RPM']],
  };
  const magazalar = { windows: `<a href="${STORE}" data-magaza>Microsoft Store</a>`, mac: `<a href="${APP_STORE}" data-magaza>App Store</a>` };
  const paketBaglantilari = sistem => (magazalar[sistem] ?? '')
    + (paketDosyalari[sistem] ?? []).map(([sonEk, ad]) => `<a href="${github}/releases/download/v${SURUM}/Tipis-${SURUM}-${sonEk}" download>${ad}</a>`).join('');

  return `<!doctype html>
<html lang="${dil}">
<head>
  <meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="${csp}">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Tıpış: ${slogan}</title>
  <meta name="description" content="${giris}">
  <meta property="og:title" content="Tıpış">
  <meta property="og:description" content="${slogan}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${SITE}/${x('', 'en/')}">
  <link rel="alternate" hreflang="tr" href="${x('./', '../')}">
  <link rel="alternate" hreflang="en" href="${x('en/', './')}">
  <link rel="icon" href="${kok}favicon.svg" type="image/svg+xml">
  <link rel="preload" href="${kok}fonts/nunito-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
  <script src="${kok}js/theme.js"></script>
  <link rel="stylesheet" href="${kok}css/fonts.css">
  <link rel="stylesheet" href="${kok}css/site.css">
</head>
<body id="bas">
  <a href="#icerik" class="atla">${x('İçeriğe geç', 'Skip to content')}</a>
  <div id="dil-bandi">
    <div class="genislik bant">
      <a lang="${digerDil}" href="${diger}">${x('Read this page in English', 'Bu sayfayı Türkçe oku')}</a>
      <button type="button" aria-label="${x('Kapat', 'Dismiss')}">×</button>
    </div>
  </div>
  <header class="genislik menu">
    ${marka}
    <nav aria-label="${x('Ana menü', 'Main menu')}">
      <a href="#nasil">${x('Nasıl', 'How it works')}</a>
      <a href="#komutlar">${x('Komutlar', 'Commands')}</a>
      <a href="#indir">${x('İndir', 'Download')}</a>
    </nav>
    <div class="ayarlar">
      <button type="button" id="tema" aria-label="${x('Temayı değiştir', 'Switch theme')}" data-light="${x('Açık temaya geç', 'Switch to light theme')}" data-dark="${x('Koyu temaya geç', 'Switch to dark theme')}">${gunes}${ay}</button>
      <a href="${diger}" lang="${digerDil}" aria-label="${x('English', 'Türkçe')}">${x('EN', 'TR')}</a>
    </div>
  </header>
  <main id="icerik">
    <section class="aksam" aria-labelledby="baslik">
      <div class="genislik">
        <h1 id="baslik" aria-label="Tıpış">${[...'Tıpış'].map((harf, sira) => `<span style="--sira:${sira}">${harf}</span>`).join('')}</h1>
        <div class="karsilama">
          <p>${slogan}</p>
          <div class="eylemler">
            <a class="dugme ana" href="#indir" id="ana-indir">${indir}<span>${x('İndir', 'Download')}</span></a>
            <a class="dugme ikincil" href="#obs">${ekran}${x("OBS'e ekle", 'Add to OBS')}</a>
          </div>
        </div>
        <div class="oyun" id="onizleme" tabindex="-1" role="group" aria-label="${x('Sahne ve sohbet', 'Stage and chat')}">
          ${ufuk}
          <div id="tipis-sahne" class="sahne">
            <div class="sahne-yedek" aria-hidden="true">
              <div class="dostlar">${dostlar}<span>${selam}</span></div>
            </div>
          </div>
          <div class="panel">
            <h2>${sohbet}${x('Sohbet', 'Chat')}<small>${x('Örnek', 'Example')}</small></h2>
            <ol id="tipis-sohbet" class="sohbet" aria-live="polite"></ol>
            <ol class="ornek" aria-label="${x('Örnek sohbet', 'Example chat')}">
              ${ornek.map(([ad, renk, metin]) => `<li class="satir"><b class="ad" style="--renk:var(--${renk})">${ad}</b> <span class="metin">${metin}</span></li>`).join('\n              ')}
            </ol>
            <form id="tipis-yaz" class="yaz">
              <input name="metin" maxlength="90" autocomplete="off" placeholder="${x('Bir şey yaz, hayvanın insin…', 'Type and your pet drops in…')}" aria-label="${x('Sohbet mesajın', 'Chat message')}">
              <button type="submit">${x('Gönder', 'Send')}</button>
            </form>
          </div>
        </div>
        <div class="cipler">
          ${['!zıpla', '!dans', '!kapış @Pofi', '!uyu'].map(cip).join('\n          ')}
          <span id="sahne-notu" role="status" hidden>${x('Sahne henüz hazır değil. Mesajın gönderilmedi.', 'The stage isn’t ready yet. Your message wasn’t sent.')}</span>
        </div>
      </div>
    </section>
    <div class="genislik bolumler">
      <section id="nasil" class="akis">
        <div>
          <h2>${x('Bir akşam', 'One evening')}</h2>
          <p>${giris}</p>
        </div>
        <ol class="zaman">
          ${duraklar.map(([saat, baslik, metin]) => `<li>
            <span>${saat.includes(':') ? `<time>${saat}</time>` : saat}</span>
            <div><h3>${baslik}</h3><p>${metin}</p></div>
          </li>`).join('\n          ')}
        </ol>
      </section>
      <section id="hayvanlar" aria-labelledby="suru-baslik">
        <h2 id="suru-baslik">${x(`${hayvanlar.length} hayvan, dört evre`, `${hayvanlar.length} animals, four stages`)}</h2>
        <p>${x('İlk sözünde sana bir hayvan düşer; istersen sohbete <code>!hayvan kedi</code> yazıp türünü kendin seçersin. Hepsi koddan üretilir: tek iskelet, türe göre kulak, burun, kuyruk, yele, boynuz.',
          'Your first message brings you a pet; type <code>!hayvan kedi</code> in chat to pick your own kind. Code gives them all the same skeleton, with different ears, noses, tails, manes and horns.')}</p>
        <p>${x('Kuşlar da var: kartal, serçe, kanarya, baykuş, penguen, papağan. Kolları kanat olur; el salladıklarında kanat çırparlar.',
          'Birds too: eagle, sparrow, canary, owl, penguin and parrot. Their arms become wings, so a wave turns into a flap.')}</p>
        <p>${x('Yavru, küçük, genç, olgun. Yazdıkça büyür; satın alınmaz, sohbetle kazanılır.', 'From baby to little one, youngster to adult, it grows as you chat. You can’t buy it; you earn it by talking.')}</p>
        <p>${x('Yayıncı isterse uygulamada bir kez Lumni’de oturum açar. O zaman Lumni’de yumurtası çatlamış olanın kendi hayvanı iner, yayından çıkanın hayvanı da sahneden yürüyerek ayrılır. Ayarlardan «yalnız Lumni hayvanı olanlar» da seçilebilir.',
          'If the streamer signs in to Lumni once in the app, people whose Lumni egg has hatched bring their own pet, and a pet walks off the stage when its owner leaves the stream. The settings can also limit the stage to people who have a Lumni pet.')}</p>
        <p class="tur-listesi">${x('Sohbete <code>!hayvan</code> ve hayvanın adını yaz:', 'Type <code>!hayvan</code> and the pet’s Turkish name in chat:')} ${hayvanlar.map(([, tr]) => tr.toLocaleLowerCase('tr')).join(', ')}.</p>
        <a class="atla" href="#komutlar">${x('Galeriyi atla', 'Skip the gallery')}</a>
        <ul class="suru">
          ${hayvanlar.map(([tur, tr, en, genislik, yukseklik]) => `<li>
            <img src="${kok}img/turler/${tur}.webp" width="${genislik}" height="${yukseklik}" loading="lazy" alt="${x(tr, en)}" tabindex="0">
            <span aria-hidden="true">${x(tr, en)}<code>!hayvan ${tr.toLocaleLowerCase('tr')}</code></span>
          </li>`).join('\n          ')}
        </ul>
        <figure class="atkilar">
          <img src="${kok}img/atkilar.webp" width="720" height="168" loading="lazy" alt="${x('Boyunlarında iki renkli çizgili atkılarla kartal, aslan, kanarya, kedi ve penguen', 'An eagle, a lion, a canary, a cat and a penguin in two-colour striped scarves')}">
          <figcaption>${x('Takımının renklerini tak: sohbete <code>!atkı sarı kırmızı</code> yaz, hayvanın boynuna atkı gelsin. Yayıncı ayarlardan kanalın atkısını seçerse kendi atkısını seçmeyen herkes onu takar; aynı renkleri takanlar şeritte bir arada görünür. Atkı yalnız renkle seçilir, satın alınmaz.',
            'Wear your team’s colours: type <code>!atkı sarı kırmızı</code> in chat and a scarf appears on your pet. If the streamer picks a channel scarf in the settings, everyone who hasn’t chosen their own wears it, so fans of the same colours stand out together. Scarves are picked by colour and never sold.')}</figcaption>
        </figure>
      </section>
      <section id="komutlar">
        <h2>${x('Komutlar', 'Commands')}</h2>
        <dl class="balonlar">
          ${komutlar.map(([komut, anlam]) => `<div><dt>${cip(komut)}</dt><dd>${anlam}</dd></div>`).join('\n          ')}
        </dl>
        <p>${x('Türkçe harfsiz de olur:', 'You can also type without Turkish characters:')} <code>!zipla</code>, <code>!kapis</code>.</p>
      </section>
      <section id="nerede">
        <h2>${x('Nerede çalışır?', 'Where does it run?')}</h2>
        <div class="ortamlar">
          <div>
            <h3>${x('Masaüstü', 'Desktop')}</h3>
            <p>${x('Windows, macOS ve Linux’ta ekranın altında saydam bir şerit. Tıklamaların arkadaki pencereye geçer. Ayarlarda sohbetini bağlarsın, biri ya da hepsi: Lumni’de «OBS ile yayın › Sohbet › Social Stream Ninja» bölümündeki bağlantı anahtarı, Twitch kanal adı, YouTube kanalı, Kick ve ötekiler için Social Stream Ninja oturumu. Sohbet için giriş gerekmez. Şimdilik yalnız Linux’ta denendi; Windows ve macOS paketleri henüz denenmedi.',
              'On Windows, macOS and Linux, your pets walk along a transparent strip at the bottom of the screen. Clicks pass through to the window behind them. Connect your chat in the settings, one or all of them: the connection key from Lumni’s “OBS ile yayın › Sohbet › Social Stream Ninja” section, your Twitch channel name, your YouTube channel, or a Social Stream Ninja session for Kick and others. Reading the chat needs no sign-in. So far it has only been tested on Linux; the Windows and macOS packages haven’t been tested yet.')}</p>
            <h3>${x('Hafif', 'Light on your CPU')}</h3>
            <p>${x('Kare hızı sahneye göre ayarlanır: hareket varken 30, durgunken 15, uykuda daha az, kimse yokken hiç. Geliştirme bilgisayarında 16 hayvanla, GPU’ya göre tek çekirdeğin %4–12’si ölçüldü; OBS kipinde uygulamanın kendisi neredeyse hiç işlemci kullanmaz.',
              'The scene runs at 30 frames per second in motion, 15 at rest and fewer while the pets sleep. An empty stage draws no frames. On the development computer, 16 pets used 4–12% of one CPU core, depending on the GPU; in OBS mode the app itself uses almost no CPU.')}</p>
          </div>
          <div id="obs">
            <h3>OBS</h3>
            <p>${x('Tıpış’ın ayarlarında «OBS tarayıcı kaynağı»nı seç. Uygulama bu bilgisayarda bir adres açar; OBS’te «Kaynak ekle → Tarayıcı» ile o adresi yaz. Çizimi OBS yapar, uygulama arka planda yalnız kanalını dinler.',
              'In Tıpış settings, choose “OBS browser source”. The app opens an address on this computer; in OBS, add a Browser source with that address. OBS does the drawing while the app quietly listens to your channel.')}</p>
            <div class="adres">
              <code id="obs-adresi">http://127.0.0.1:43117/obs/</code>
              <div class="adres-eylemler">
                <button id="kopyala" type="button" aria-live="polite" data-tamam="${x('Kopyalandı', 'Copied')}" data-hata="${x('Elle kopyala', 'Copy manually')}">${x('Kopyala', 'Copy')}</button>
                <a href="${kok}oyna/?demo&amp;onizleme" target="_blank" rel="noopener" aria-label="${x("Demo'yu aç (yeni sekme)", 'Open demo (new tab)')}">${x("Demo'yu aç", 'Open demo')}</a>
              </div>
            </div>
            <p>${x('Arka plan saydam. Genişlik için 1920, yükseklik için 320 piksel öneririz.',
              'The background is transparent. We recommend a width of 1920 pixels and a height of 320.')}</p>
          </div>
        </div>
      </section>
      <section id="indir" data-depo="${DEPO}">
        <h2>${x('İndir', 'Download')}</h2>
        <p id="surum">Tıpış ${SURUM}</p>
        <div class="sistemler" data-eksik="${x('Bu sistem için henüz paket yok', 'No package for this system yet')}">
          ${sistemler.map(([sistem, ad, turler]) => `<article id="${sistem}" data-indir="${x(`${ad} için indir`, `Download for ${ad}`)}">
            <h3>${ad}</h3>
            <strong hidden>${x('Senin sistemin', 'Your system')}</strong>
            <p>${turler}</p>
            <div class="paketler">${paketBaglantilari(sistem)}</div>
          </article>`).join('\n          ')}
        </div>
        <p>${x('Windows’ta Microsoft Store’dan, macOS’ta App Store’dan kurulur; güncellemeyi mağaza yapar. macOS için Apple onaylı .dmg de var, doğrudan açılır. Linux’ta AppImage’a çalıştırma izni ver (<code>chmod +x</code>).',
          'On Windows it installs from the Microsoft Store, on macOS from the App Store, and the store keeps it updated. There is also a notarized .dmg for macOS that opens normally. On Linux, make the AppImage executable (<code>chmod +x</code>).')}
          ${x('Bir kez kurman yeter: .dmg’den kurulan macOS kopyası ve Linux’ta Tıpış yeni sürümü kendisi haber verir, tek tıkla güncellenir.', 'You only install it once: when installed from the .dmg on macOS, and on Linux, Tıpış lets you know about new versions and updates itself in one click.')}
          <a href="${github}/releases">${x('Bütün sürümler', 'All releases')}</a></p>
      </section>
      <section id="${x('gizlilik', 'privacy')}" class="gizlilik">
        <h2>${x('Gizlilik', 'Privacy')}</h2>
        <ul>
          <li>${x('Tıpış’ın bir sunucusu yok. Senden ya da izleyicilerinden bize hiçbir veri gelmez, kullanım sayılmaz.',
            'Tıpış has no server of its own. No data about you or your viewers reaches us, and usage isn’t counted.')}</li>
          <li>${x('Lumni’den yalnız okur: bağlantı anahtarıyla kanalının sohbetini; Lumni’de oturum açtıysan kanaldaki hayvanları ve kanalda kimin olduğunu. Lumni’ye hiçbir şey yazmaz.',
            'It only reads from Lumni: your channel’s chat, with your connection key, and, if you sign in to Lumni, the pets in the channel and who is in it. It never writes anything to Lumni.')}</li>
          <li>${x('Twitch’in sohbetini herkese açık sohbet sunucusundan anonim olarak, YouTube’unkini YouTube’un açılır sohbet penceresinin okuduğu yoldan okur; giriş istemez, hiçbir sohbete yazmaz.',
            'It reads Twitch chat anonymously from Twitch’s public chat server, and YouTube chat the same way YouTube’s pop-out chat window does. It needs no sign-in and never writes to any chat.')}</li>
          <li>${x('Kick ve ötekiler Social Stream Ninja ile gelir: sohbeti senin SSN’in okur, SSN’in sunucusu (io.socialstream.ninja) üzerinden Tıpış’a aktarılır. SSN bağımsız bir üçüncü taraftır; Tıpış ona komut göndermez.',
            'Kick and others come through Social Stream Ninja: your own SSN reads the chat and relays it to Tıpış through SSN’s server (io.socialstream.ninja). SSN is an independent third party; Tıpış never sends it commands.')}</li>
          <li>${x('Bu bilgisayarda tuttukları: bağlantı anahtarı, Lumni oturumu ve Social Stream Ninja oturum kimliği (işletim sisteminin anahtar zinciriyle şifreli; anahtar zinciri yoksa oturum diske yazılmaz), ayarlar ve her izleyicinin seçtiği hayvan ve atkıyla, evresi için yazdığı mesaj sayısı. Mesajların kendisi ve Lumni’deki hayvanlar diske yazılmaz.',
            'What it keeps on this computer: your connection key, Lumni session and Social Stream Ninja session ID (encrypted with the operating system’s keychain; without a keychain the session is never written to disk), your settings, and for each viewer the pet and scarf they chose and how many messages they have sent, which sets the pet’s stage. The messages themselves and the pets from Lumni are never written to disk.')}</li>
          <li>${x('Sohbetteki Twitch ifadeleri ve YouTube emojileri, balonda görünsün diye o platformun kendi resim sunucusundan (static-cdn.jtvnw.net, yt3.ggpht.com) yüklenir. Sohbete yazılan bağlantılar resim olarak açılmaz.',
            'Twitch emotes and YouTube emojis in chat are loaded from that platform’s own image server (static-cdn.jtvnw.net, yt3.ggpht.com) so they can show in the speech bubbles. Links typed in chat are never opened as images.')}</li>
          <li>${x('OBS adresi yalnız bu bilgisayardan açılır (127.0.0.1).',
            'The OBS address only opens on this computer (127.0.0.1).')}</li>
          <li>${x('Güncelleme denetimi GitHub’dan sürüm dosyasını okur, seninle ilgili bir şey göndermez; ayarlardan kapatılabilir. Microsoft Store’dan ya da App Store’dan kurulan kopyayı mağaza günceller.',
            'The update check reads the version file from GitHub and sends nothing about you; you can turn it off in settings. A copy installed from the Microsoft Store or the App Store is updated by the store.')}</li>
          <li>${x('Bu site çerez kullanmaz ve ziyaretleri saymaz; tema ve dil seçimin yalnız tarayıcında saklanır.',
            'This site uses no cookies and doesn’t count visits; your theme and language choices are kept only in your browser.')}</li>
        </ul>
      </section>
      <section id="lisans">
        <h2>${x('Lisans ve durum', 'License and status')}</h2>
        <p>${x('Kaynak kodu açık (Commons Clause + MIT): kullanabilir, değiştirebilir, paylaşabilirsin; satamaz, ücretli bir ürün ya da hizmetin parçası yapamazsın.',
          'Tıpış is source-available (Commons Clause + MIT). You can use, change and share it, but you can’t sell it or make it part of a paid product or service.')}</p>
        <p>${x('Tıpış, Lumni kanalları için yapılmış bağımsız bir yan oyundur; Lumni’nin resmî ürünü değildir. Twitch, YouTube, Kick ve Social Stream Ninja ile de bir bağı yoktur.',
          'Tıpış is an independent side game made for Lumni channels; it is not an official Lumni product, and it isn’t affiliated with Twitch, YouTube, Kick or Social Stream Ninja.')}</p>
        <p><span id="durum" aria-live="polite">${x(`Sürüm ${SURUM} yayında: Windows, macOS ve Linux.`, `Version ${SURUM} is out for Windows, macOS and Linux.`)}</span> <a href="${github}">${x('GitHub’da takip et', 'Follow development on GitHub')}</a></p>
      </section>
    </div>
  </main>
  <footer class="genislik">
    ${marka}
    <a href="https://lumni.live">Lumni</a>
    <a href="${github}">GitHub</a>
    <a href="${lisans}">${x('Lisans', 'License')}</a>
    <a href="#${x('gizlilik', 'privacy')}">${x('Gizlilik', 'Privacy')}</a>
  </footer>
  <script type="module" src="${kok}js/site.js"></script>
  <script type="module" src="${kok}js/sahne.js"></script>
</body>
</html>
`;
}
