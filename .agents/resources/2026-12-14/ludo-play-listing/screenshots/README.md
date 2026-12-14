# Ludo Vortex: Google Play phone screenshots

Six captioned 1080x1920 (9:16) phone screenshots for the Play listing, in the
recommended order. The raw, uncaptioned captures are in `../raw/`.

Every screen is the real app widget rendered headlessly by a Flutter widget
test (no device, no simulator, no network) with deterministic fake state. Coin
tables are off in v1, so no screen shows stakes, fees, pots or the shop, and
the board uses the default code-drawn skin (no shop theme art).

| # | File | Caption | Screen shown | Raw |
|---|------|---------|--------------|-----|
| 1 | `01-roll-race-and-win.png` | Roll, race, and win | Four-player Classic board mid-game: tokens out on the track, red's turn, a 4 rolled and the dice visible | `../raw/02-board-four-players.png` |
| 2 | `02-choose-how-you-play.png` | Choose how you play | Home lobby on the vortex background with the four mode tiles (Computer, Pass N Play, Play with Friends, Online) | `../raw/01-home-lobby.png` |
| 3 | `03-play-vs-computer.png` | Play vs Computer | Play vs Computer setup sheet: ruleset, players, bot difficulty per seat, no coin tier | `../raw/03-vs-computer-setup.png` |
| 4 | `04-pass-and-play.png` | Pass & Play with family | The "Pass to Player 2" hand-over screen of a Pass N Play match | `../raw/04-pass-and-play-handover.png` |
| 5 | `05-invite-friends-with-a-code.png` | Invite friends with a code | Play with Friends room waiting for players, showing the room code with copy and share | `../raw/05-friends-room-code.png` |
| 6 | `06-see-who-finishes-first.png` | See who finishes first | Results screen: winner banner and 1st to 4th finish order | `../raw/06-results.png` |

Captions match the listing copy in `docs-internal/gaming/ludo-store-listing.md`
(vs bots, friends and online; Classic and Quick). Screens 2 and 5 show the
online tiles enabled. If the submitted build ships without online play, drop
the caption on screen 2 or recapture it; the build then shows those tiles as
"Coming soon".

## Regenerate

One command (renders the raws, then composes the finals; needs `flutter`
on PATH or in `~/flutter/bin`, and `python3`):

```bash
.agents/resources/2026-12-14/ludo-play-listing/screenshots/build.sh
```

Or the two steps by hand:

```bash
# 1. raw captures -> ../raw/ (skipped by a normal `flutter test`)
cd apps-native/games/ludo
flutter test test/store_screenshots/store_screenshots_test.dart --dart-define=STORE_SHOTS=true

# 2. captioned finals -> this directory (Pillow in a throwaway venv)
python3 -m venv /tmp/ludo-shots-venv && /tmp/ludo-shots-venv/bin/pip install pillow
/tmp/ludo-shots-venv/bin/python .agents/resources/2026-12-14/ludo-play-listing/screenshots/compose.py
```

- The capture test is `apps-native/games/ludo/test/store_screenshots/store_screenshots_test.dart`.
  It only runs with `--dart-define=STORE_SHOTS=true`; otherwise its six tests
  are reported as skipped. `STORE_SHOTS_OUT=<dir>` redirects the output.
- It sets a 360x640 logical viewport at devicePixelRatio 3 and captures a
  `RepaintBoundary` to PNG, loading the bundled fonts (via the repo's
  `flutter_test_config.dart`) and Material's icon font.
- `compose.py` writes RGB PNGs (no alpha) using LilitaOne from
  `apps-native/games/ludo/assets/fonts/LilitaOne/` on the brand's deep blue
  and gold, and prints the verification table below. Edit the `SHOTS` list at
  the top of the script to change captions or order.
- The setup sheet's debug-only "All Bots Demo" button (compiled in for any
  debug/test run, never in release) is scrolled out of the capture by
  trimming the sheet height; nothing in the app was changed.

## Verification

Output of `compose.py` (Pillow). Play requires each side 320-3840 px, longest
side at most 2x the shortest, PNG or JPEG, at most 8 MB.

```text
file                                           size  mode  alpha     bytes
01-roll-race-and-win.png                  1080x1920   RGB     no    640151
02-choose-how-you-play.png                1080x1920   RGB     no    944857
03-play-vs-computer.png                   1080x1920   RGB     no    429565
04-pass-and-play.png                      1080x1920   RGB     no    499629
05-invite-friends-with-a-code.png         1080x1920   RGB     no    440804
06-see-who-finishes-first.png             1080x1920   RGB     no    521776
```

1920 / 1080 = 1.78 (9:16), so the 2x rule holds; all files are well under 8 MB.

## Known limits

- The results screen's trophy is the app's own simple code-drawn cup and looks
  plain next to the rest of the UI.
- In Pass N Play the app labels the first seat "You" and the others "Player N";
  the hand-over screen shown here is faithful to that.
