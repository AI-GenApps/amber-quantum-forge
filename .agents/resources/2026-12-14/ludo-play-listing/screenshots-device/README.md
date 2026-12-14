# Ludo Vortex: Google Play phone screenshots from a real device

Five captioned 1080x1920 (9:16) RGB PNGs (no alpha) cut from captures of the
real app on a physical iPhone 12. The uncaptioned device captures are in
`../raw-device/`. The headless widget-test set (all six screens) is in
`../screenshots/`.

| # | File | Caption | Device capture |
|---|------|---------|----------------|
| 1 | `01-roll-race-and-win.png` | Roll, race, and win | `../raw-device/01-board.png` |
| 2 | `02-choose-how-you-play.png` | Choose how you play | `../raw-device/02-lobby.png` |
| 3 | `03-play-vs-computer.png` | Play vs Computer | `../raw-device/03-vs-computer-setup.png` |
| 4 | `04-pass-and-play.png` | Pass & Play with family | `../raw-device/04-pass-and-play.png` |
| 5 | `05-invite-friends-with-a-code.png` | Invite friends with a code | `../raw-device/05-friends-room.png` |
| - | (none) | See who finishes first | Not captured on the device (see below) |

## Build and device

- Device: "W3Dev's iPhone 12" (UDID 00008101-001829683400801E), physical.
- Build mode: **profile** (`flutter build ios --profile`), not release. This is
  the mode the earlier iPhone E2E runs used. It is not a debug build, so no
  debug banner and no debug-only buttons (such as "All Bots Demo") are shown.
  Release signing was not needed.
- Install: `bun run scripts/games/ludo-admin/cli.ts phone install` from the
  worktree, with `LUDO_API_BASE_URL` and `GAMES_API_BASE_URL` set to
  `https://mobile-games-backend.vercel.app`. The admin CLI also passes
  `GAME_ENVIRONMENT=debug` and `APP_VERSION=0.1.0`, which is the same recipe as
  the earlier runs. Bundle id `app.w3dev.ludo.debug`. Transcript:
  `../raw-device/install-transcript.txt` (exit 0, "installed and launched").
  The build needed the gitignored `GoogleService-Info.plist` copied from the
  main checkout into the worktree. It is not committed. The generated iOS
  project edits from xcodegen were reverted with `git checkout`.
- Device session: `agent-device` 0.17.10, session `ludo-listing`, closed at the
  end. The app is left installed.

## Capture steps

1. Fresh install: skipped onboarding (Skip, then Back from Daily Rewards without claiming).
2. `02-lobby.png`: home lobby with the four mode tiles.
3. Computer tile, then the setup sheet (4 players, Classic) for `03`.
4. Start, then rolled and moved tokens by hand on the board until 3 colours
   were out on the track, for `01`. Bots played their own turns.
5. Pause, Quit, Pass N Play (4 seats) and Start for `04`. This is the
   start-of-game board, not mid-game.
6. Pause, Quit, Play with Friends, Create Room (4 players), for `05`. The room
   was cancelled afterwards.
7. Before each capture: no toasts, ads or system popups were on screen. The
   iOS status bar shows only the clock, Wi-Fi and battery. The carrier name is
   not shown. Nothing was tapped on the shop, and no coin stakes, entry fees,
   pots or real-money wording appeared on any capture.

## Not captured

- **Results screen (caption 6):** not captured. A 2-player Quick vs Computer
  game was started and played, but each human choice needs a screenshot to
  pick a token, which was not reachable in a reasonable time. The "See who
  finishes first" caption has no device image, so it is not in this folder.

## Processing

`compose.py --device` (in `../screenshots/`):

1. Crops the top 141 px (iOS status bar) and the bottom 102 px (home-indicator strip).
2. Scales the 1170x2289 result to 796x1557 to keep its aspect ratio inside the
   frame. It is not stretched to the headless width.
3. Places it on the deep blue frame under the gold caption, as in the headless set.

Known artifact: a sliver of the iOS AssistiveTouch button (grey circle, bottom
right) is still visible at the bottom edge of the frames, because it sits
below the 102 px crop line. It does not show a status bar or a name. It is
left in place rather than hidden with an edit. Turning AssistiveTouch off on
the phone would remove it for a re-capture.

## Verification

Pillow output from `compose.py --device` (`python -I` in a throwaway venv):

```text
file                                           size  mode  alpha     bytes
01-roll-race-and-win.png                  1080x1920   RGB     no   1176030
02-choose-how-you-play.png                1080x1920   RGB     no   1253737
03-play-vs-computer.png                   1080x1920   RGB     no   1034849
04-pass-and-play.png                      1080x1920   RGB     no   1165368
05-invite-friends-with-a-code.png         1080x1920   RGB     no    969122
```

Each file was read after composing. All five show the caption named by their
filename, with the expected screen in the frame.
