# @web-games/two-player-core

Pure TypeScript rules, bots and shared engine kits for the Duo Arcade (working title) two-player pack (epic 30). No DOM, no network, no storage. The view lives in `apps-games/two-player`.

## Layout

```
src/
  index.ts            re-exports match, bot, input, loop and harness (kits only through their subpaths)
  match/              Seat, MatchMode, MatchPhase; the match controller grows here
  bot/                Bot<S, A> interface, bot levels 1 to 3, bot adapters
  input/              Point and Size maths for seat regions (mirroring the rotated seat)
  loop/               fixed-step 60 Hz stepper
  harness/            bot-vs-bot match runner and tally for tests
  kits/
    grid/             grid-turn kit
    card/             card and dice kit
    physics/          2D physics kit
    aim/              aim-and-shoot kit
    reaction/         reaction and tap kit
  games/
    <id>-<slug>/      one folder per game, each with an index.ts
```

Every folder except `games/` has an `index.ts`. Every game folder has one too.

## Exports

`package.json` exposes source subpaths, so no later step edits it:

| Import | File |
| --- | --- |
| `@web-games/two-player-core` | `src/index.ts` |
| `@web-games/two-player-core/match` | `src/match/index.ts` |
| `@web-games/two-player-core/bot` | `src/bot/index.ts` |
| `@web-games/two-player-core/input` | `src/input/index.ts` |
| `@web-games/two-player-core/loop` | `src/loop/index.ts` |
| `@web-games/two-player-core/harness` | `src/harness/index.ts` |
| `@web-games/two-player-core/kits/<kit>` | `src/kits/<kit>/index.ts` |
| `@web-games/two-player-core/games/<id>-<slug>` | `src/games/<id>-<slug>/index.ts` |

## Rules

- A game core is pure logic plus its bot. Bots pick the same actions a player can submit and get a seeded rng; they never read hidden information a player cannot see.
- Randomness comes from the caller (the kit rng from `@web-games/kit`). The core takes `Rng` as a type only; `test/purity.test.ts` fails on browser globals and on runtime imports of the kit.
- Game 74 (Chess) reuses `@web-games/chess-core`; `test/chess-core.test.ts` proves the import resolves.
- Games that share a rules core (10 and 89, 19 and 99, 8, 75 and 100) share one folder or import one kit, not copies.

## Scripts

- `bun run test`, `bun run test:coverage` (v8 coverage over `src/`), `bun run typecheck`, `bun run build` (declarations only).
