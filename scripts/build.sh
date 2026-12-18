#!/usr/bin/env bash
# Builds dist/TouchTooltips-<version>.zip for manual installation.
# The zip contains a TouchTooltips/ folder to unpack into Matomo's plugins/.
set -euo pipefail

cd "$(dirname "$0")/.."

NAME=TouchTooltips
VERSION=$(php -r 'echo json_decode(file_get_contents("plugin.json"))->version;')

# A release tag (v1.2.3 or 1.2.3) must match plugin.json.
if [ -n "${1:-}" ] && [ "${1#v}" != "$VERSION" ]; then
    echo "Tag $1 does not match version $VERSION in plugin.json" >&2
    exit 1
fi

php -l "$NAME.php" >/dev/null
node --check javascripts/touchTooltips.js

FILES=(plugin.json "$NAME.php" javascripts stylesheets docs README.md CHANGELOG.md LICENSE)
if compgen -G "screenshots/*.png" >/dev/null || compgen -G "screenshots/*.jpg" >/dev/null; then
    FILES+=(screenshots)
fi

STAGE=$(mktemp -d)
trap 'rm -rf "$STAGE"' EXIT
mkdir "$STAGE/$NAME"
cp -R "${FILES[@]}" "$STAGE/$NAME/"
find "$STAGE" -name '.gitkeep' -o -name '.DS_Store' | xargs rm -f

mkdir -p dist
ZIP="dist/$NAME-$VERSION.zip"
rm -f "$ZIP"
(cd "$STAGE" && zip -qr - "$NAME") > "$ZIP"
echo "$ZIP"
