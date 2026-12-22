#!/bin/bash
# usage: tools/shot.sh <path-to-html-or-svg> <out.png> [WxH]
# Screenshot a local file with headless Chrome (fixed window size).
IN="$1"; OUT="$2"; SIZE="${3:-1200x900}"
"$CHROME" --headless=new --no-sandbox --disable-gpu --user-data-dir=$TMPDIR/chrome \
  --hide-scrollbars --force-device-scale-factor=1 --window-size="${SIZE/x/,}" \
  --screenshot="$OUT" "file://$(cd "$(dirname "$IN")" && pwd)/$(basename "$IN")" >/dev/null 2>&1
echo "wrote $OUT"
