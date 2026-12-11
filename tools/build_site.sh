#!/usr/bin/env bash
# Monta o site do GitHub Pages (app PWA hospedado) em $1 (padrão: _site)
set -euo pipefail
out="${1:-_site}"
rm -rf "$out"; mkdir -p "$out/static"
cp static/index.html static/manifest.json static/sw.js "$out/"
cp static/app.js static/remotes.js static/style.css static/icon.svg static/icon-192.png static/icon-512.png "$out/static/"
sed 's/window.PCR_HOSTED = false;/window.PCR_HOSTED = true;/' static/config.js > "$out/static/config.js"
touch "$out/.nojekyll"
echo "site em $out"
