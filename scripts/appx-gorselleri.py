"""Microsoft Store paketinin simgelerini (build/appx) build/icon-512.png'den çizer (Pofuduk'tan).

    python3 scripts/appx-gorselleri.py      (Pillow gerekir)

electron-builder'ın appx hedefi build/appx'teki her dosyayı pakete koyar; adlarda scale-/targetsize- olduğu için
resources.pri'yi kurar ve Windows doğru boyu seçer: her ekran ölçeğinde kutucuklar ve Store logosu, her piksel
boyunda görev çubuğu / Başlat simgesi (renkli zeminsiz). Simge değişince yeniden çalıştır; dosyalar depoda durur.
"""

from pathlib import Path

from PIL import Image

KOK = Path(__file__).resolve().parent.parent
KAYNAK = KOK / 'build/icon-512.png'
CIKTI = KOK / 'build/appx'

# manifestin andığı her logonun temel boyu (%100) ve çizilen ölçekler (kaynak 512 px: daha büyüğü çizilmez)
LOGOLAR = {'Square44x44Logo': (44, 44), 'Square150x150Logo': (150, 150), 'StoreLogo': (50, 50),
           'Wide310x150Logo': (310, 150)}
OLCEKLER = (100, 125, 150, 200, 400)
HEDEFLER = (16, 20, 24, 30, 32, 36, 40, 48, 60, 64, 72, 80, 96, 256)


def oturt(simge, en, boy, pay):
    """Simge saydam tuvalin ortasında, uzun kenarı tuval boyunun `pay` kadarı."""
    tuval = Image.new('RGBA', (en, boy), (0, 0, 0, 0))
    kenar = max(1, round(boy * pay))
    tuval.alpha_composite(simge.resize((kenar, kenar), Image.LANCZOS), ((en - kenar) // 2, (boy - kenar) // 2))
    return tuval


def main():
    simge = Image.open(KAYNAK).convert('RGBA')
    simge = simge.crop(simge.getbbox())          # kaynağın kendi saydam kenarı gider
    w, h = simge.size
    kare = Image.new('RGBA', (max(w, h),) * 2, (0, 0, 0, 0))
    kare.alpha_composite(simge, ((max(w, h) - w) // 2, (max(w, h) - h) // 2))
    CIKTI.mkdir(parents=True, exist_ok=True)
    for eski in CIKTI.glob('*.png'):
        eski.unlink()
    for ad, (en, boy) in LOGOLAR.items():
        # küçük uygulama simgesi karesini doldurur; kutucuklar ve Store logosu pay bırakır
        pay = 0.92 if ad == 'Square44x44Logo' else 0.66
        for olcek in OLCEKLER:
            boyut = (round(en * olcek / 100), round(boy * olcek / 100))
            if max(boyut) > 512 * 1.25:
                continue
            oturt(kare, *boyut, pay).save(CIKTI / f'{ad}.scale-{olcek}.png')
    for boyut in HEDEFLER:
        resim = oturt(kare, boyut, boyut, 0.92 if boyut < 48 else 0.88)
        for bicim in ('', '_altform-unplated', '_altform-lightunplated'):
            resim.save(CIKTI / f'Square44x44Logo.targetsize-{boyut}{bicim}.png')
    print(f'{CIKTI}: {len(list(CIKTI.glob("*.png")))} dosya')


if __name__ == '__main__':
    main()
