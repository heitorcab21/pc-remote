#!/usr/bin/env bash
# Monta o site do GitHub Pages (app PWA hospedado) em $1 (padrão: _site)
set -euo pipefail
out="${1:-_site}"
ver="$(date -u +%Y.%m.%d-%H%M)"
[ -n "${GITHUB_SHA:-}" ] && ver="$ver-${GITHUB_SHA:0:7}"
rm -rf "$out"; mkdir -p "$out/static"
cp static/manifest.json static/sw.js "$out/"
# ?v=<versão> nos arquivos do app: o celular nunca usa uma cópia antiga guardada
sed -E "s#(static/[a-z0-9-]+\.(js|css))\"#\1?v=$ver\"#g" static/index.html > "$out/index.html"
cp static/app.js static/remotes.js static/i18n.js static/style.css static/icon.svg static/icon-192.png static/icon-512.png "$out/static/"
sed -e 's/window.PCR_HOSTED = false;/window.PCR_HOSTED = true;/' -e "s/window.PCR_VERSION = 'local';/window.PCR_VERSION = '$ver';/" static/config.js > "$out/static/config.js"
touch "$out/.nojekyll"
echo "site em $out (versão $ver)"
