#!/usr/bin/env bash
# Ensambla en ./web lo mismo que lleva la imagen: el deck en la raíz y la demo en /demo/.
# Uso: npm run build && scripts/ensamblar-web.sh && ADMIN_TOKEN=dev STATIC_DIR=$PWD/web node server/dist/server.js
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf web && mkdir -p web/demo
cp slides/dist/index.html web/index.html
cp -r client/dist/. web/demo/
echo "web/ lista: / = deck, /demo/ = demo, /#demo = modo asistente"
