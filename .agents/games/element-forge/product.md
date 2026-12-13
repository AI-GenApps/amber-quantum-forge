# Element Forge — product

## Pitch

A sliding-merge game where tiles are materials, not numbers: pebbles become sand, sand becomes glass, glass becomes lenses and prisms, and a collection book remembers every element you discover.

## Owner decisions (2026-12-13, final)

| # | Decision (owner, final, do not re-ask) |
|---|---|
| O1 | Stack: web, like chess (Vite + Preact 11 + Capacitor 8 on `@web-games/kit`). Delivery: worktrees and a linear gh stack of PRs (base, then one PR per game). Agents merge nothing |
| O2 | v1 scope: full game plus sign-in like chess (Firebase guest, Apple/Google linking), cloud save sync, seeded daily board with a server-validated leaderboard (the server replays the move list with the game core), account deletion, privacy and support pages |
| O3 | No ads, no IAP, no analytics |
| O4 | Offline-first: fully playable with no network; the online UI hides gracefully without env configuration |
| O5 | Originality: do not copy the name, look, art, text or animations of any existing game or brand; never call anything "2048" or "Threes"; original palettes and original celebration effects |
| O6 | Art: Codex image generation first, OpenArt (executor-dezi MCP) as the fallback when Codex output is rejected; commands in `.agents/resources/2026-12-13/merge-games-art-dry-run/README.md`; no stock or downloaded images; no text, logos or watermarks in generated art |
| O7 | Brand: three original store names are proposed; the working name lives only in `apps-games/element-forge/src/brand.ts`; the owner confirms the name at the approval gate |
| O8 | TestFlight upload only in mode `testflight` after the owner approves; in build mode nothing is uploaded and no Apple or Firebase resources are created |

## Rules (design of record, G1 may refine and must log any change in `decisions-log.md`)

1. Board 4x4. Tiles are an original chain of 12 materials (e.g. pebble, sand, glass, lens, prism, crystal ...); G1 finalises the chain and names.
2. Slide and merge like the classic: equal materials merge into the next material once per swipe; one seeded spawn per move.
3. Collection book: every material discovered for the first time is recorded in the save.
4. Catalyst: a seeded catalyst tile appears every 25 moves; merging any tile with the catalyst upgrades it one tier.
5. Game over when no legal move exists.

Core contract: every move is serialisable (`direction 0..3 (up, right, down, left)`); `applyMove` is pure; the game is fully
determined by `(seed, options, moves)`, which is what the server replays.

## Modes

Classic forge (endless), Daily Forge (seeded board, leaderboard), Collection book.

## Controls

Swipe or arrow keys or WASD.

## Daily board and leaderboard

One shared board and catalyst schedule per UTC day; one score per player per day; the server replays the move list. The score is always computed by the server from the replay, never trusted from the client.
A result is accepted for today's UTC date and the day before.

## Look and feel

Palette and theme: Original molten orange, charcoal and glass-blue; materials drawn as small illustrated objects (no numbers copied from any existing game).

Celebrations (merge pops, milestones, game over) are original effects drawn in code, not copies of any existing game.

## Accounts and data

Optional sign-in (Firebase guest, then Apple or Google). Cloud save sync and the daily leaderboard need it; everything else works
offline without it. Account deletion is available in the app and removes the profile, save and leaderboard rows. No ads, no analytics.
