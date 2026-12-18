#!/usr/bin/env bash
# Downloads jQuery and jQuery UI exactly as shipped with Matomo into test/vendor.
set -euo pipefail
cd "$(dirname "$0")"
TAG=${1:-6.0.1}
BASE="https://raw.githubusercontent.com/matomo-org/matomo/$TAG/node_modules"
mkdir -p vendor
curl -fsSL "$BASE/jquery/dist/jquery.min.js" -o vendor/jquery.min.js
curl -fsSL "$BASE/jquery-ui-dist/jquery-ui.min.js" -o vendor/jquery-ui.min.js
echo "Matomo $TAG libraries in test/vendor"
