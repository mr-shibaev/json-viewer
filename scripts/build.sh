#!/bin/sh
# Packs only what Chrome needs into dist/json-viewer.zip.
set -e
cd "$(dirname "$0")/.."
mkdir -p dist
rm -f dist/json-viewer.zip
zip -rqX dist/json-viewer.zip manifest.json _locales src options icons -x 'icons/icon.svg' '*.DS_Store'
echo dist/json-viewer.zip
