# @web-games/two-player

Thumbfoolery: 109 original two-player games in one portrait, offline web app. Same-device split screen (seat 1 at the bottom, seat 2 at the top, rotated 180 degrees) or against a bot with three levels. Vite 8, Preact 11, Capacitor 8, Vitest, Playwright, on the shared kit `@web-games/kit`. Rules and bots live in `@web-games/two-player-core` (see its README for the `GameCore` contract).

## Layout

```
src/
  main.tsx      boot: theme, lifecycle, audio, services, render
  app.tsx       app root: services context, router, back button
  brand.ts      the single source of the display name
  theme.ts      original palette and kit theme tokens
  styles/       base, shell and layout CSS
  shell/        lobby and dock tabs (games, favourites, score, settings), pre-game card, play screen, exit tab, stores, boot
    sandbox/    two built-in test games (development builds only; not part of the catalog)
  layout/       SplitScreen, SeatRegion, PassDeviceOverlay
  input/        SeatZone (per-seat pointer surface) and useSeatSink
  loop/         useGameLoop (fixed step on display frames), system clock, seeded rng, match seeds
  feel/         particles, shake, sounds made in code, haptics, all behind settings
  kits/         view parts of the shared kits
  catalog/      GameEntry, entries.ts (the data), loader, filters
  games/
    <id>-<slug>/  one view per game
e2e/            Playwright specs (chromium, one worker)
test/           Vitest specs (happy-dom)
```

## Adding a game

1. Write the core in `two-player-core/src/games/<id>-<slug>/` (a `GameCore`, plus its bot).
2. Write the view in `src/games/<id>-<slug>/index.ts(x)` and export `game = defineGame({ core, Seat, Table?, options? })`. `Seat` draws one seat's region upright; the shell renders it twice and turns the top copy half a turn. Read touches with `useSeatSink` (gestures arrive in the seat's own frame) and send actions with the `submit` prop.
3. Append one entry to `src/catalog/entries.ts`: id, slug, name, archetype, `minTouchPoints`, `hasBot`, batch, blurb, rules text and `load: () => import("../games/<id>-<slug>")`. Nothing else in the shell changes.

The lobby (today's pick, category rows, all-games grid), the pre-game card (vs Friend, vs Bot, Easy/Medium/Hard), countdown, round and match results, rematch, the pass-the-device cover, pause on background and the tournament scoreboard come from the shell.

## Shell behaviour

- Settings (sound, haptics, reduced motion, frame-rate cap) and the local tournament scoreboard (Red and Blue match wins from vs Friend matches) are saved in `localStorage` (Capacitor Preferences on a device) through the kit save store.
- Hearted games (`duo-arcade.favourites`) are saved the same way and listed on the Favourites tab.
- The bottom dock hides while a tab screen scrolls down and returns on the way up.
- Leaving a match needs a long press on the centre exit tab (0.7 s); the Android back button only shows a hint.
- Backgrounding the app pauses the match; the player resumes from the banner.
- Reduced motion (the setting, or the system preference) turns off particles, screen shake and countdown animation. Sound and haptics follow their own switches.
- The sandbox games are listed on the home screen in `bun run dev` only.

## Scripts

`bun run dev` (port 4041), `build`, `test`, `typecheck`, `e2e` (port 4051; set `E2E_SHOT_DIR` to write screenshots). The default app is portrait only and makes no multiplayer network calls. There are no native projects yet.

## Two-phone web pilot

Run `bun run build:pilot` here, then `bun run dev` in `apps/duo-worker`. Open http://127.0.0.1:8791 in two browser profiles. Choose Tic Tac Toe, Palm Slap, Air Hockey, Bubble Nim, Reversi, Four in a Row, Super Tic Tac Toe, Mancala or Dots and Boxes, select **Play on two phones**, and create an invite. Open the copied link in the other profile. The local Worker uses direct connections only. Run `bun run e2e:pilot` here against the pilot build to launch the isolated test Worker automatically.

For physical QR scans, managed TURN and release gates, see the [pilot runbook](../../tasks/epics/34-two-player-webrtc/runbook.md). The regular build keeps online play disabled.

## Local party pilot

Use `bun run build:party` here and `bun run dev` in the duo-worker app. In separate browser profiles open http://127.0.0.1:8791, choose Snakes & Ladders, then **Play with friends**. Open the party link in up to four other profiles. Compare each number before approving. Once everyone is ready, the host can start the race. A localhost QR only works on that machine.

Run `DUO_PARTY_TEST=1 bun run e2e:pilot party.spec.ts` against the party build. The standard pilot and default builds omit the party UI. Only the local Worker binds party rooms. See the [party plan](../../tasks/epics/34-two-player-webrtc/11-party-multiplayer.md) for recovery limits and release gates.


## Open pages during a release

The web app listens for failed Vite imports and unreadable room or TV frames. A tab can refresh automatically once per minute. Room credentials and TV pairing use the ordinary resume path. A finished group game reopens only if its match is still in the room’s recent results. Offline or repeated failures show Try again. During a local or bot match, Keep playing dismisses the prompt without refreshing. Installed builds skip automatic web recovery.

Static asset hits go directly to Cloudflare Assets. Missing files under `/assets/` return 404. The Worker serves the app shell for deep links. After a pilot build, run `DUO_PARTY_TEST=1 bun run e2e:pilot saved-release.spec.ts` to exercise recovery.
