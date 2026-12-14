# @web-games/two-player-core

Pure TypeScript rules, bots and shared engine kits for the Duo Arcade (working title) two-player pack (epic 30). No DOM, no network, no storage. The view lives in `apps-games/two-player`.

## Layout

```
src/
  index.ts            re-exports match, bot, input, loop and harness (kits only through their subpaths)
  match/              seats, the GameCore contract (types.ts), the match state machine (controller.ts), the runner (runner.ts)
  bot/                Bot<S, A>, levels 1 to 3, adapters: minimax, heuristic scorer, scripted reactor
  input/              seat geometry and mirror maths, pointer tracker, joystick, drag-aim, swipe, tap-mash
  loop/               fixed-step stepper, injectable clock, fixed-step loop with an fps cap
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

Every folder except `games/` has an `index.ts`. Every game folder has one too. Unit tests sit next to the code as `*.test.ts`.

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

## The GameCore contract

Every game implements `GameCore<S, A, V>` (typed in [`src/match/types.ts`](src/match/types.ts)) and nothing else. The match runner and the app shell do the rest.

- `S` the full game state, including anything hidden from a seat.
- `A` an action or input a seat can submit (a tap, a move, a stick position). A bot submits the same `A`.
- `V` what one seat may see: the view data for that seat's region, and the only thing that seat's bot reads.

| Member | Meaning |
| --- | --- |
| `id` | `<number>-<slug>`, for example `33-tic-tac-toe`. The catalog loader checks it against the entry |
| `kind` | `"turn"` or `"realtime"` (below) |
| `match` | Partial `MatchConfig`: `pointsToWin`, `maxRounds`, `countdownTicks`, `roundEndTicks`. Defaults: first to 3, at most 5 rounds, 3 s countdown, 2 s result |
| `passDevice?` | True for hidden-information games: in a friend match the shell covers the screen with the "pass the device" overlay each time the turn changes hands |
| `bot?` | `Bot<V, A \| null>`. Seat 2 plays it in a bot match. `null` means "do nothing this step" |
| `botThinkTicks?` | Steps a turn-based bot waits per level, so the player can follow the board |
| `init({ seed, options, rng, firstSeat, mode, level })` | A fresh round. `firstSeat` alternates between rounds |
| `actor(state)` | `"p1"`, `"p2"`, `"both"` (real time, simultaneous) or `null` (nobody) |
| `isLegal(state, seat, action)` | The runner drops illegal actions; a bot that submits one fails the run with a clear message |
| `apply(state, seat, action, { rng })` | The next state. Must not change `state` |
| `step?(state, { rng })` | Real-time only: one fixed step (1/60 s) |
| `legalActions?(state, seat)` | For turn-based bots and bot-vs-bot tests |
| `outcome(state)` | `{ winner: "p1" \| "p2" \| "draw", points? }` once the round is decided, else `null`. Default points: 1 for the winner |
| `score?(state)` | In-round standing for display |
| `view(state, seat)` | What `seat` may see. Hidden information must not appear here |

### Turn-based and real-time, one contract

- `kind: "turn"` (grid, card, dice, aim-and-shoot turns): the state changes only in `apply`. `actor` names the seat to move and the runner rejects the other seat. The bot is asked once its think time has passed.
- `kind: "realtime"` (reaction, tap races, physics): the runner calls `step` once per fixed step and `apply` for each discrete input. Held controls (a joystick position, "finger is down") are inputs too: `apply` writes them into the state and `step` reads them. The bot is asked every step.

Time is the number of `step` calls. The core never reads a clock, never calls `Math.random`, and never touches the DOM.

### Randomness and determinism

The runner makes one seeded generator per round from `roundSeed(seed, round, rematchNumber)` and passes it to `init`, `apply` and `step`. The generator comes from the caller (`makeRng`, normally `createRng` from `@web-games/kit`); the core imports `Rng` as a type only, and `test/purity.test.ts` enforces that. The bot has its own generator, so how fast a human taps never changes what the game rolls. The same seed and the same accepted inputs at the same steps give the same match, and `runner.log()` records those inputs for replay.

### Seats and bots

Seat 1 (`p1`, Red) sits at the bottom of the screen, seat 2 (`p2`, Blue) at the top, rotated 180 degrees. In a bot match the human is seat 1 and the bot is seat 2. The bot gets only `view(state, "p2")` and acts through `runner.submit`, the same path a player's touch takes, so it cannot cheat.

## The match

`createMatchRunner({ core, seed, mode, level, makeRng, config?, gameOptions? })` drives one match:

```
setup -> countdown -> playing -> round-end -> countdown (next round) ... -> match-end -> rematch
```

- `begin()`, `tick()` (one fixed step), `submit(seat, action)`, `release()` (the device was passed), `pause()`/`resume()`, `rematch()`, `quit()`.
- `state()` returns `{ match, game, holdFor, tick }`; `view(seat)` the seat's view; `subscribe` gets `countdown`, `go`, `action`, `round-end`, `match-end` and `handoff` events for sound and haptics.
- Rounds: the first seat to `pointsToWin` points wins the match; after `maxRounds` rounds the leader wins on points (equal points are a draw). The seat that moves first alternates each round; a rematch resets the score and swaps who starts.
- The state machine alone is `reduceMatch(state, event)` in `controller.ts`: pure, immutable, and it throws with the phase named on an event that makes no sense there.

### A minimal real-time game

```ts
const race: GameCore<Race, "tap", RaceView> = {
  id: "9-race",
  kind: "realtime",
  match: { pointsToWin: 2 },
  bot: createReactorBot({ cue: (v) => String(v.taps[v.you]), tick: (v) => v.tick, respond: () => "tap" }),
  init: () => ({ taps: { p1: 0, p2: 0 }, tick: 0 }),
  actor: () => "both",
  isLegal: () => true,
  apply: (s, seat) => ({ ...s, taps: { ...s.taps, [seat]: s.taps[seat] + 1 } }),
  step: (s) => ({ ...s, tick: s.tick + 1 }),
  outcome: (s) => (s.taps.p1 >= 10 ? { winner: "p1" } : s.taps.p2 >= 10 ? { winner: "p2" } : null),
  view: (s, seat) => ({ you: seat, taps: s.taps, tick: s.tick }),
};
```

Two working examples live in `apps-games/two-player/src/shell/sandbox` (a real-time tap race and a turn-based pile game).

## Bots

`Bot<S, A> = { pick(state, rng, level): A, reset?() }` with levels `1 | 2 | 3` (easy, medium, hard). Adapters:

| Adapter | For | Level controls |
| --- | --- | --- |
| `createMinimaxBot(model)` | grid-turn: alpha-beta search over a `SearchModel` | search depth and blunder rate; node budget per decision |
| `createHeuristicBot(model)` | card, dice, aim: best-scoring candidate | noise on the scores and chance of a random move |
| `createReactorBot(model)` | reaction and real-time: waits a reaction time after a cue, then answers once | mean and spread of the reaction time, chance of a lapse; never faster than 8 steps |

`DEFAULT_*_LEVELS` hold the numbers; a game can pass its own table.

## Input maths

Pure functions and small state machines for the view layer, in `src/input`:

- Geometry: `splitZones(size, stripHeight)` (two equal seat regions and the centre strip), `seatAt`, `screenToSeat` / `seatToScreen` (mirror mapping: seat 2's region is rotated half a turn), `mirrorPoint`, `toSeatVector`.
- `createPointerTracker(limit = 2)`: pointers by pointerId, at most two per seat.
- Gestures, all fed `down` / `move` / `up` / `cancel` with positions in the seat's own frame: `createJoystick` (floating stick with dead zone), `createDragAim` (pull back, release: direction and power 0 to 1), `createSwipeDetector` / `classifySwipe`, `createTapMash` (count and taps per second).

## Loop and clock

`createFixedLoop({ clock, update, render, fpsCap })`: logic in exact 1/60 s steps whatever the frame rate, drawing capped separately (30 fps saves battery), no replay of time spent paused. `Clock` is injectable (`createManualClock` in tests; the app passes `performance.now`).

## Rules

- A game core is pure logic plus its bot. Bots pick the same actions a player can submit and get a seeded rng; they never read hidden information a player cannot see.
- Randomness comes from the caller (the kit rng from `@web-games/kit`). The core takes `Rng` as a type only; `test/purity.test.ts` fails on browser globals and on runtime imports of the kit.
- Game 74 (Chess) reuses `@web-games/chess-core`; `test/chess-core.test.ts` proves the import resolves.
- Games that share a rules core (10 and 89, 19 and 99, 8, 75 and 100) share one folder or import one kit, not copies.

## Scripts

- `bun run test`, `bun run test:coverage` (v8 coverage over `src/`), `bun run typecheck`, `bun run build` (declarations only).
