#!/usr/bin/env bash
# Regenerate the poster HTML files and render them to 1080x1350 PNGs.
set -euo pipefail

cd "$(dirname "$0")"

python3 generate.py

# Chromium from the Playwright browser cache, or override with CHROME=/path/to/chrome.
CHROME="${CHROME:-$(find "$HOME/.cache/ms-playwright" -maxdepth 3 -type f -name chrome-headless-shell 2>/dev/null | head -1)}"
if [[ -z "$CHROME" || ! -x "$CHROME" ]]; then
	echo "No headless Chrome found. Set CHROME=/path/to/chrome and re-run." >&2
	exit 1
fi

for id in newsmix viz viz-newsmix geo chart socmed fwd; do
	"$CHROME" --headless --disable-gpu --no-sandbox --hide-scrollbars \
		--screenshot="$id-poster.png" --window-size=1080,1350 \
		"file://$(pwd)/$id-poster.html" >/dev/null 2>&1
	printf '%s-poster.png\n' "$id"
done
