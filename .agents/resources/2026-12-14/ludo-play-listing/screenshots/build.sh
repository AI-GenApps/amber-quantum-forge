#!/usr/bin/env bash
# Regenerates the Ludo Vortex Play screenshots end to end:
#   1. renders the real screens headlessly with a Flutter widget test (raw/)
#   2. composes the captioned 1080x1920 PNGs with Pillow (this directory)
# No device or simulator is used. Needs flutter on PATH (or in ~/flutter/bin)
# and python3. Pillow lives in a throwaway venv, never in the repo.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$HERE/../../../../.." && pwd)"
VENV="${LUDO_SHOTS_VENV:-${TMPDIR:-/tmp}/ludo-shots-venv}"

command -v flutter >/dev/null 2>&1 || export PATH="$HOME/flutter/bin:$PATH"

(
  cd "$REPO/apps-native/games/ludo"
  flutter pub get >/dev/null
  flutter test test/store_screenshots/store_screenshots_test.dart \
    --dart-define=STORE_SHOTS=true
)

if [ ! -x "$VENV/bin/python" ]; then
  python3 -m venv "$VENV"
  "$VENV/bin/pip" install --quiet pillow
fi
"$VENV/bin/python" "$HERE/compose.py"
