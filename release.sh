#!/usr/bin/env bash
# Stamp every file reference with a new version so phones load matching files after an update.
set -euo pipefail
cd "$(dirname "$0")"
v=$(date +%Y%m%d%H%M)
sed -i -E "s/(\.(js|css))\?v=[0-9a-z]+/\1?v=$v/g" index.html setup.html app.js store.js
echo "version $v"
