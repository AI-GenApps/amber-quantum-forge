# @web-games/two-player

Duo Arcade (working title): 103 original two-player games in one portrait, offline web app. Same-device split screen (seat 1 at the bottom, seat 2 at the top, rotated 180 degrees) or against a bot with three levels. Vite 8, Preact 11, Capacitor 8, Vitest, Playwright, on the shared kit `@web-games/kit`. Rules and bots live in `@web-games/two-player-core`.

## Layout

```
src/
  brand.ts      the single source of the display name
  theme.ts      original palette and kit theme tokens
  shell/        app shell: home, catalog, settings, routes
  layout/       split-screen layout and the centre strip
  input/        pointer input per seat
  loop/         game loop and clock for the view
  feel/         particles, shake, sound, haptics
  kits/         view parts of the shared kits
  catalog/      archetypes, GameEntry, entries.ts (the data), filters
  games/
    <id>-<slug>/  one view per game
e2e/            Playwright specs (chromium, one worker)
```

## Adding a game

Each game's view lives in `src/games/<id>-<slug>/`. The batch register step appends the game's `GameEntry` to `src/catalog/entries.ts` (the only shared catalog data file).

## Scripts

`bun run dev` (port 4041), `build`, `test`, `typecheck`, `e2e`. The app is portrait only and makes no network calls. There are no native projects yet.
