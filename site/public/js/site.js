const kok = document.documentElement;
const tema = document.querySelector('#tema');
const sistemTemasi = matchMedia('(prefers-color-scheme: dark)');

function oku(anahtar) {
  try { return localStorage.getItem(anahtar); } catch { return null; }
}

function kaydet(anahtar, deger) {
  try { localStorage.setItem(anahtar, deger); } catch {}
}

function temaUygula(deger) {
  kok.dataset.theme = deger;
  tema.setAttribute('aria-label', deger === 'dark' ? tema.dataset.light : tema.dataset.dark);
}

let elleSecildi = ['light', 'dark'].includes(oku('tipis-tema'));
temaUygula(kok.dataset.theme);
tema.addEventListener('click', () => {
  elleSecildi = true;
  temaUygula(kok.dataset.theme === 'dark' ? 'light' : 'dark');
  kaydet('tipis-tema', kok.dataset.theme);
});
sistemTemasi.addEventListener('change', olay => {
  if (!elleSecildi) temaUygula(olay.matches ? 'dark' : 'light');
});

document.querySelector('#dil-bandi button').addEventListener('click', () => {
  delete kok.dataset.dilOner;
  kaydet('tipis-dil-bandi', 'kapali');
});

document.querySelector('.suru').addEventListener('click', olay => {
  const hayvan = olay.target.closest('li')?.querySelector('img');
  hayvan?.focus({ preventScroll: true });
});

const kopyala = document.querySelector('#kopyala');
const adres = document.querySelector('#obs-adresi');
const etiket = kopyala.textContent;
let sifirla;
kopyala.addEventListener('click', async () => {
  const sonuc = document.createElement('span');
  try {
    await navigator.clipboard.writeText(adres.textContent);
    sonuc.textContent = kopyala.dataset.tamam;
  } catch {
    window.getSelection()?.selectAllChildren(adres);
    sonuc.textContent = kopyala.dataset.hata;
  }
  clearTimeout(sifirla);
  kopyala.replaceChildren(sonuc);
  sifirla = setTimeout(() => { kopyala.textContent = etiket; }, 2400);
});

const form = document.querySelector('#tipis-yaz');
const sahne = document.querySelector('#tipis-sahne');
const onizleme = document.querySelector('#onizleme');
const not = document.querySelector('#sahne-notu');
form.addEventListener('submit', olay => {
  if (sahne.classList.contains('hazir')) return;
  olay.preventDefault();
  not.hidden = false;
});
for (const dugme of document.querySelectorAll('[data-komut]')) {
  dugme.addEventListener('click', () => {
    if (dugme.closest('#komutlar')) {
      onizleme.scrollIntoView({ block: 'center' });
      onizleme.focus({ preventScroll: true });
    }
    if (!sahne.classList.contains('hazir')) not.hidden = false;
  });
}

// Mağaza bağlantıları (data-magaza: Windows'ta Microsoft Store, macOS'ta App Store) yerinde kalır ve ana düğme onlara gider.
// GitHub'daki exe'ler Windows kartına geri eklenmez; macOS kartında App Store'un yanına son sürümün .dmg'leri gelir.
const paketler = {
  mac: [['mac-arm64.dmg', 'Apple Silicon (.dmg)'], ['mac-x64.dmg', 'Intel (.dmg)']],
  linux: [['linux-x86_64.AppImage', 'AppImage'], ['linux-amd64.deb', 'DEB'], ['linux-x86_64.rpm', 'RPM']],
};
const depo = document.querySelector('#indir').dataset.depo;
const anaIndir = document.querySelector('#ana-indir');

function sistemiBul() {
  const bilgi = navigator.userAgent;
  if (/Android|iPhone|iPad|iPod|CrOS/i.test(bilgi) || (/Macintosh/.test(bilgi) && navigator.maxTouchPoints > 1)) return;
  if (/Windows/i.test(bilgi)) return 'windows';
  if (/Macintosh|Mac OS X/i.test(bilgi)) return 'mac';
  if (/Linux/i.test(bilgi)) return 'linux';
}

async function uygunPaket(sistem) {
  if (!sistem) return;
  let mimari;
  try {
    const bilgi = await navigator.userAgentData?.getHighEntropyValues?.(['architecture']);
    mimari = bilgi?.architecture;
  } catch {}
  const arm = mimari === 'arm' || /arm64|aarch64/i.test(navigator.userAgent);
  if (sistem === 'linux' && !arm) return 'linux-x86_64.AppImage';
}

async function indirmeler() {
  const sistem = sistemiBul();
  if (sistem) {
    const kart = document.getElementById(sistem);
    kart.classList.add('secili');
    kart.querySelector('strong').hidden = false;
    anaIndir.querySelector('span').textContent = kart.dataset.indir;
    const magaza = kart.querySelector('.paketler a[data-magaza]');
    if (magaza) anaIndir.href = magaza.href;
  }

  let yayin;
  try {
    const yanit = await fetch(`https://api.github.com/repos/${depo}/releases/latest`);
    if (!yanit.ok) return;
    yayin = await yanit.json();
  } catch {
    return;
  }
  if (!yayin?.tag_name || !Array.isArray(yayin.assets)) return;
  const surum = yayin.tag_name.replace(/^v/, '');
  const tercih = await uygunPaket(sistem);
  const eksikler = [];
  for (const [platform, turler] of Object.entries(paketler)) {
    const alan = document.querySelector(`#${platform} .paketler`);
    const baglantilar = [];
    for (const [sonEk, ad] of turler) {
      const isim = `Tipis-${surum}-${sonEk}`;
      const dosya = yayin.assets.find(kayit => kayit.name === isim);
      if (!dosya?.browser_download_url?.startsWith(`https://github.com/${depo}/releases/download/`)) continue;
      const baglanti = document.createElement('a');
      baglanti.href = dosya.browser_download_url;
      baglanti.download = isim;
      baglanti.title = isim;
      baglanti.textContent = ad;
      baglantilar.push(baglanti);
      if (tercih === sonEk) {
        anaIndir.href = baglanti.href;
        anaIndir.download = isim;
        anaIndir.title = isim;
      }
    }
    const magaza = alan.querySelector('a[data-magaza]');
    if (baglantilar.length || magaza) alan.replaceChildren(...(magaza ? [magaza] : []), ...baglantilar);
    if (!baglantilar.length && !magaza) eksikler.push(alan);
  }
  if (eksikler.length === Object.keys(paketler).length) return;
  for (const alan of eksikler) {
    alan.querySelector('a').textContent = document.querySelector('.sistemler').dataset.eksik;
  }
  document.querySelector('#surum').textContent = `Tıpış ${surum}`;
  document.querySelector('#durum').hidden = true;
}

indirmeler();
