#!/usr/bin/env bash
# Monta o site do GitHub Pages (app PWA hospedado) em $1 (padrão: _site)
set -euo pipefail
out="${1:-_site}"
ver="$(date -u +%Y.%m.%d-%H%M)"
[ -n "${GITHUB_SHA:-}" ] && ver="$ver-${GITHUB_SHA:0:7}"
rm -rf "$out"; mkdir -p "$out/static"
cp static/sw.js "$out/"
# ícones com a "impressão digital" do arquivo no endereço: quando o ícone muda, o Android percebe e atualiza o app instalado sozinho
man="$(cat static/manifest.json)"
for f in icon-192.png icon-512.png icon-maskable-512.png icon.svg; do
  h="$(md5sum "static/$f" | cut -c1-10)"
  man="${man//\"static\/$f\"/\"static\/$f?h=$h\"}"
done
printf '%s\n' "$man" > "$out/manifest.json"
# ?v=<versão> nos arquivos do app: o celular nunca usa uma cópia antiga guardada
sed -E "s#(static/[a-z0-9-]+.(js|css|png|svg))\"#\1?v=$ver\"#g" static/index.html > "$out/index.html"
cp static/app.js static/remotes.js static/i18n.js static/style.css static/icon.svg static/icon-192.png static/icon-512.png static/icon-maskable-512.png "$out/static/"
sed -e 's/window.PCR_HOSTED = false;/window.PCR_HOSTED = true;/' -e "s/window.PCR_VERSION = 'local';/window.PCR_VERSION = '$ver';/" static/config.js > "$out/static/config.js"
touch "$out/.nojekyll"
echo "site em $out (versão $ver)"
