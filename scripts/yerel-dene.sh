#!/usr/bin/env bash
# Yerelde dene (Linux): masaüstü uygulaması + tanıtım sitesinin önizlemesi (http://127.0.0.1:8643/).
# Uygulama kapanınca (tepsi simgesi → Çık) önizleme sunucusu da kapanır, betik biter; arkada bir şey kalmaz.
# Önce: npm run build
set -u
kok="$(cd "$(dirname "$0")/.." && pwd)"
elektron="$kok/node_modules/electron/dist/electron"

python3 -m http.server 8643 --bind 127.0.0.1 -d "$kok/site/public" >/dev/null 2>&1 &
site=$!
temizle() { kill "$site" 2>/dev/null; }
trap temizle EXIT INT TERM

# X11 ve tümleşik GPU'yu baştan ver: uygulama kendini yeniden başlatmasın (başlatırsa betik süreci kaybetmez, aşağıya bak).
mesa=/usr/share/glvnd/egl_vendor.d/50_mesa.json
if [ -f "$mesa" ]; then export __GLX_VENDOR_LIBRARY_NAME=mesa __EGL_VENDOR_LIBRARY_FILENAMES="$mesa"; fi
TIPIS_YENIDEN=$(date +%s%3N) "$elektron" "$kok" --ozone-platform=x11 "$@" >/dev/null 2>&1 &

# Uygulama kip değişince kendini yeniden başlatır: tek bir süreci değil, son Tıpış süreci kapanana dek bekle.
bos=0
while [ "$bos" -lt 3 ]; do
  sleep 2
  if pgrep -f "^$elektron" >/dev/null; then bos=0; else bos=$((bos + 1)); fi
done
echo "Tıpış kapandı; önizleme sunucusu da kapatıldı."
