# Decisions

Owner decisions are final. Later steps add rows for new decisions in the same commit that makes them.

## Owner decisions (from plan.md, 2026-12-14)

| # | Decision |
| --- | --- |
| 1 | Scope: all 103 two-player games of the reference list. The 12 one-player games are out of scope |
| 2 | Modes: same-device split screen plus vs bot with 3 difficulty levels |
| 3 | Offline only: no sign-in, no leaderboard, no cloud save, no migrations, no analytics, no network calls, no Firebase |
| 4 | Online play is deferred to a later epic |
| 5 | Delivery: a base shell PR plus one PR per batch, stacked with `gh stack` (base, then batch 1 to 10) |
| 6 | One app: `apps-games/two-player` (`@web-games/two-player`) with rules and bots in `apps-games/two-player-core` (`@web-games/two-player-core`) |

## Working rules

| # | Rule |
| --- | --- |
| 7 | Working title: "Duo Arcade (working title)", defined once in `apps-games/two-player/src/brand.ts`. The UI keeps it until the owner picks a name from `brand.md` |
| 8 | Art is code: every picture is inline SVG, CSS or Canvas. No image generation, no downloaded or stock images, no raster art files. One original palette and one shape language across all games |
| 9 | Naming: original game names from `plan.md` only. Never a trademarked or existing game name (for example Sorry!, Quoridor, SET, Battleship, Guess Who, Hungry Hippos, Whac-A-Mole, Connect Four, Pop It, 8 Ball Pool) and no meme characters |
| 10 | The reference screenshots and videos under `.agents/references/2-player-games` are study only. Nothing from them (frames, text, assets) is copied into the app or the repo |
| 11 | Portrait only; the lifecycle locks portrait on native and the layout assumes it |
| 12 | Each game is a core (pure logic plus bot, no DOM, tested) and a view (Preact, SVG or Canvas). Bots act through the same actions or inputs as a player and cannot cheat |
| 13 | Shared variants share one core: 10 and 89, 19 and 99, and 8, 75 and 100 (aim and physics kit). Game 74 reuses `@web-games/chess-core` |
| 14 | Chess, chess-core and web-kit are never modified; copy or adapt into the two-player packages instead. Split-screen and multi-touch helpers live in `apps-games/two-player` |
| 15 | Dependencies and `bun.lock` are fixed by the base milestone M1. Later agents never edit `package.json` or `bun.lock`; the core exposes `./kits/*` and `./games/*` as source subpaths for that reason |
| 16 | The catalog starts empty. Each batch appends its entries to `apps-games/two-player/src/catalog/entries.ts` in its register step |
| 17 | Evidence (test output, screenshots) is committed under `.agents/resources/2026-12-14/two-player-pack/<tag>/<milestone>/`, never `/tmp` |
| 18 | Games whose rules are unclear in the plan (21, 41, 49, 51, 69, 77, 78, 85, 89, 93, 107, 113) get a written variant in `rules/<id>.md` before building; simplify rather than guess |

## M1 scaffold decisions

| # | Decision |
| --- | --- |
| 19 | The app has no Firebase, no auth plugin and no `capacitor-assets`: the pack is offline and its art is code. Capacitor plugins kept: android, app, core, haptics, ios, preferences, screen-orientation, share, status-bar, plus the CLI |
| 20 | Dev port 4041, Playwright port 4051. Registry id `two_player`, appId `app.w3dev.twoplayer` |
| 21 | The core imports the kit `Rng` as a type only (a purity test enforces this). Randomness is supplied by the caller, so the core stays pure |
| 22 | No `android/` or `ios/` native projects in the base (out of scope until release work) |
| 23 | The core harness in M1 (`playBotMatch`, `tallyBotMatches`) is a small stand-in over a minimal `MatchRules`; M2 defines the GameCore contract and M3 rebases the harness on it |
