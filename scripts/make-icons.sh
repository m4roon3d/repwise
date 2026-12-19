#!/usr/bin/env bash
# Regenerates the PNG icons from public/icon.svg (needs rsvg-convert).
# "any" icons keep the rounded tile; maskable / apple icons are full-bleed with the glyph inside the safe zone.
set -euo pipefail
cd "$(dirname "$0")/.."
SVG=public/icon.svg
FULL=$(mktemp --suffix=.svg)
python3 - "$SVG" "$FULL" <<'PY'
import re, sys
s = open(sys.argv[1]).read()
s = s.replace(' rx="112"', '')                                   # full-bleed background
s = s.replace('<g id="mark">', '<g id="mark" transform="translate(256 256) scale(0.8) translate(-256 -256)">')
open(sys.argv[2], 'w').write(s)
PY
rsvg-convert -w 192 -h 192 "$SVG" -o public/icon-192.png
rsvg-convert -w 512 -h 512 "$SVG" -o public/icon-512.png
rsvg-convert -w 512 -h 512 "$FULL" -o public/icon-maskable-512.png
rsvg-convert -w 180 -h 180 "$FULL" -o public/apple-touch-icon.png
rm -f "$FULL"

# Android app (Capacitor) sources for `npx capacitor-assets generate --android`:
# adaptive-icon foreground (glyph only, inside the 66% safe zone) and full-bleed background.
mkdir -p assets
python3 - "$SVG" assets/fg.svg assets/bg.svg <<'PY'
import re, sys
s = open(sys.argv[1]).read()
fg = re.sub(r'<rect width="512" height="512"[^>]*/>', '', s)
fg = fg.replace('<g id="mark">', '<g id="mark" transform="translate(256 256) scale(0.7) translate(-256 -256)">')
open(sys.argv[2], 'w').write(fg)
bg = re.sub(r'<g id="mark">.*?</g>', '', s, flags=re.S)
bg = re.sub(r'(<rect width="512" height="512") rx="\d+"', r'\1', bg)
open(sys.argv[3], 'w').write(bg)
PY
rsvg-convert -w 1024 -h 1024 assets/fg.svg -o assets/icon-foreground.png
rsvg-convert -w 1024 -h 1024 assets/bg.svg -o assets/icon-background.png
rsvg-convert -w 1024 -h 1024 "$SVG" -o assets/icon-only.png
# Splash: the glyph small on the Studio background, for light and dark phones alike.
python3 - assets/fg.svg assets/splash.svg <<'PY'
import sys
s = open(sys.argv[1]).read()
s = s.replace('viewBox="0 0 512 512"', 'viewBox="-1110 -1110 2732 2732"')
s = s.replace('<g id="mark"', '<rect x="-1110" y="-1110" width="2732" height="2732" fill="#0b0c0c"/><g id="mark"', 1)
open(sys.argv[2], 'w').write(s)
PY
rsvg-convert -w 2732 -h 2732 assets/splash.svg -o assets/splash.png
cp assets/splash.png assets/splash-dark.png
rm -f assets/fg.svg assets/bg.svg assets/splash.svg
