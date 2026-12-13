# @web-games/chess-engine

Shatranj Engine: an original UCI chess engine written from scratch in TypeScript. It runs as a
command-line UCI engine (Bun/Node), as a library, and as a Web Worker for the browser (the live
evaluation bar). No third-party engine code is used; the only runtime dependency is
`@web-games/chess-core`, which supplies FEN parsing and the Chess960 setup (and is the reference
oracle in the tests).

## Quick start

```bash
cd apps-games/chess-engine
bun install            # once, from the repo root
bun run uci            # UCI engine on stdin/stdout
bun run bench          # fixed-depth speed benchmark
bun run match -- --games 20 --movetime 1000   # strength match against chess-core "cordelia"
bun run test           # vitest (perft, mate suite, tactics, draws, eval, UCI, worker, vite)
bun run typecheck
bun run build          # vite bundle of the library and the worker into dist/
```

Example session:

```text
$ bun run uci
uci
id name Shatranj Engine
id author W3 Dev
option name Hash type spin default 16 min 1 max 1024
option name UCI_Chess960 type check default false
uciok
isready
readyok
position fen 6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1
go depth 8
info depth 1 seldepth 1 score mate 1 nodes 24 nps 8000 time 3 pv d1d8
bestmove d1d8
quit
```

## UCI support

| Command | Behaviour |
| --- | --- |
| `uci`, `isready`, `ucinewgame`, `quit` | Standard. `quit` stops any search and exits. |
| `setoption name Hash value N` | Transposition table size in MB (1 to 1024, default 16). |
| `setoption name UCI_Chess960 value true` | Chess960 notation: castling is written king-takes-own-rook. Parsing accepts both notations in either mode. |
| `position startpos \| fen <FEN> [moves ...]` | Chess960 start positions are detected from the FEN (X-FEN or Shredder castling letters). |
| `go depth N`, `movetime T`, `nodes N`, `infinite`, `wtime/btime/winc/binc/movestogo` | Time management allocates from the clock and keeps an 8 ms safety margin. |
| `go perft N` | Prints `Nodes searched: N`. |
| `stop` | Handled immediately, even in the middle of a deep search; `bestmove` follows within a few ms. |
| `d` | Prints `info string fen <current FEN>`. |
| `eval` | Prints the static evaluation from the side to move, in centipawns. |

Output: one `info depth D seldepth S score cp|mate X [lowerbound|upperbound] nodes N nps N time T pv ...`
line after every completed iteration (and for aspiration re-searches, with the bound flag), then
`bestmove`. Scores are from the side to move; `mate X` counts moves, negative when being mated.
A position with no legal moves prints `info depth 0 score mate 0` (or `cp 0` for stalemate) and
`bestmove 0000`. A new `go` implicitly stops and awaits the running search, so output of two
searches never interleaves.

## Architecture

```text
src/
  types.ts        constants, move encoding (from | to | promotion | flags in one int)
  zobrist.ts      deterministic Zobrist keys
  tables.ts       material + piece-square tables (generated from formulas), game phase
  board.ts        0x88 board, piece lists, incremental hash/eval, make/unmake, repetition
  movegen.ts      pseudo-legal generator (all, captures+queen promotions), Chess960 castling
  check-table.ts  "does this quiet move give check" tables for quiescence checks
  see.ts          static exchange evaluation
  eval.ts         tapered evaluation (pawns, mobility, king safety, bishop pair, rooks, mop-up)
  tt.ts           transposition table (Int32 arrays, mate-score adjustment, aging)
  search-state.ts heuristics tables (killers, history, countermoves), move ordering, limits
  search.ts       alpha-beta, quiescence, pruning/reduction decisions (synchronous nodes)
  search-deep.ts  iterative deepening, aspiration windows, root handling, time-sliced generators
  searcher.ts     public Searcher class (setFen, playUci, search, searchSync, time budgets)
  uci.ts          UCI protocol (createEngine: send(line) / onOutput(line))
  cli.ts          stdin/stdout wrapper for bun
  worker-scope.ts attachEngine(scope): the same protocol over postMessage
  worker.ts       Web Worker entry
  index.ts        library exports
```

Search: iterative deepening with aspiration windows, principal variation search, transposition
table, null-move pruning, late move reductions, check extensions, internal iterative reduction,
razoring, reverse futility, futility and late-move pruning (all skipped when the move gives check
or a mate is being chased), killers, history with gravity, countermoves, MVV-LVA and SEE ordering,
mate-distance pruning, and a quiescence search (delta pruning, SEE filter, evasions in check, quiet
checks at the first quiescence ply). Draws: repetition, fifty-move rule (mate takes priority),
insufficient material.

Stop responsiveness: nodes close to the leaves run as plain recursion; nodes near the root run as
generators that yield to the event loop about every 8 ms (`setImmediate`, or a `MessageChannel`
in browsers), so `stop` and `quit` are processed promptly without any threads. `Searcher.searchSync`
runs the same search without yielding, for tests and scripts.

Chess960: castling is stored internally as king-takes-own-rook. UCI output uses the king's
destination square unless `UCI_Chess960` is on.

## Using the worker from Vite

```ts
// Vite query form
import EngineWorker from "@web-games/chess-engine/worker?worker";
const engine = new EngineWorker();

// or the URL form
const engine2 = new Worker(new URL("@web-games/chess-engine/worker", import.meta.url), {
  type: "module",
});

engine.onmessage = (event) => console.log(event.data); // one UCI output line per message
engine.postMessage("uci");                             // one UCI command per message
engine.postMessage("position startpos");
engine.postMessage("go movetime 500");
```

Each posted string is one command (a message may hold several lines); each received string is one
output line. For a live eval bar, send `position fen ...` and `go infinite` (or `go depth 14`) and
read the latest `info ... score ...` line; send `stop` before the next position. Both forms are
built by Vite in `test/vite-smoke.test.ts`.

## Library use

```ts
import { Searcher, moveToUci } from "@web-games/chess-engine";

const searcher = new Searcher(16); // 16 MB hash
searcher.setFen("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
const result = await searcher.search({ movetime: 500 });
console.log(moveToUci(result.bestMove, false), result.score, result.depth);
```

## Verification

- `test/perft.test.ts`: published perft counts and equality with chess-core on 14 positions,
  including five Chess960 starts.
- `test/mates.test.ts`: 27 forced mates (mate in 1 to 4), solved independently by an exhaustive
  solver over chess-core's move generator, and the colour-flipped versions of each.
- `test/tactics.test.ts`: 32 distinct hand-picked tactics (pattern positions, textbook traps and
  studies, and positions from engine games; the idea of each is written next to it in
  `test/fixtures/tactics.ts`), at least 15 of which a depth-1 search does not solve. 80 percent must
  be solved within depth 12, both as listed and with the colours flipped.
- `scripts/tactics-oracle.ts` (`bun scripts/tactics-oracle.ts [depth] [name filter]`): an
  independent material-only alpha-beta over chess-core's move generator that prints its best two
  root moves per tactic; it was used to vet the entries, and the fixture header records where it
  agrees and where an entry is beyond its horizon.
- `test/draws.test.ts`, `test/eval.test.ts`: draw rules, evaluation colour symmetry.
- `test/uci-protocol.test.ts`, `test/responsiveness.test.ts`, `test/cli.test.ts`: UCI conversation,
  stop within 50 ms, no interleaved output, spawned CLI.
- `test/chess960.test.ts`, `test/worker*.test.ts`, `test/vite-smoke.test.ts`, `test/speed.test.ts`.

Evidence (bench and match output) is committed under
`.agents/resources/2026-12-13/chess-play-modes/M3/`.

## Bench and match

`bun run bench` searches 13 fixed positions to depth 15 and prints nodes, nps and time per position
plus a summary against the targets (start position <= 5 s, all positions <= 30 s, median <= 10 s).
`--depth`, `--hash` and `--out <file>` are available. Timings depend on machine load.

`bun run match` plays `--games` games (default 20) against a chess-core persona (default
`cordelia`), alternating colours over ten opening lines, with `--movetime` ms per move and
`--parallel` games at once; `--out <file>` saves the report with the final score.
