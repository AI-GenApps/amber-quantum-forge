---
title: Crowd cannon (Glimmerhorn)
description: How to run, configure, build, deploy and verify the original crowd-cannon web game (PixiJS arena, deterministic core, optional online), including env vars, the sim and render split, determinism rules, replay validation and the art pipeline.
---

Brand name **Glimmerhorn** (slug `crowd-cannon`), confirmed by the owner on 2026-12-16 (open question Q1 in the knowledge base, resolved). The player-facing name lives only in `apps-games/crowd-cannon/src/brand.ts`. A lane-defence game: slide a brass horn-cannon along the bottom of a vertical
arena, stream glims up the field through gates that multiply or tax them, cancel the Murk coming down, call a champion when the charge meter
fills and topple each world's spire before the Murk reaches the cannon. It is inspired by the genre only; every name, art asset, level and rule is
original.

Scope: 60 handcrafted levels in 4 worlds, 4 cannon upgrade tracks, 5 champions with distinct abilities, coins, a light base-building meta
(8 buildings), a daily challenge, and an optional online layer (Firebase guest, then Apple or Google, cloud save, daily leaderboard validated by
replay). No ads, no IAP, no analytics. Web only: no Capacitor projects.

Epic: [`tasks/epics/32-crowd-cannon`](https://github.com/AI-GenApps/amber-quantum-forge/blob/main/tasks/epics/32-crowd-cannon/STATUS.md).
Knowledge base (rules, economy, level plan, art slots, decisions, open questions): `.agents/games/crowd-cannon/`.

## Architecture

```
apps-games/
  crowd-cannon-core/   @web-games/crowd-cannon-core   headless deterministic sim, levels, economy, save, arcade-contract core
  crowd-cannon/        @web-games/crowd-cannon        Preact 11 + Vite 8 app on @web-games/kit, PixiJS 8 arena
  arcade-contract/     shared GameCore contract, move codec, replay helper
  arcade-online/       shared sign-in, cloud save and leaderboard client
packages/api/src/games/arcade     generic backend (/api/games/arcade/crowd-cannon), registry lists this core
apps/web/app/arcade               privacy and support pages (generic, keyed by game id)
scripts/games/registry-games.ts   registry entry `crowd_cannon` (engine web)
scripts/games/cloudflare.ts       slug `crowd-cannon` in the static Cloudflare deploy
```

### Sim and render split

The rules live in the core and know nothing about drawing. `apps-games/crowd-cannon/src/game` steps the core at a fixed 60 Hz from a
requestAnimationFrame accumulator and exposes the current and previous sim state; `src/arena/interpolate.ts` blends the two for the frame being
drawn. The Pixi renderer (`src/arena/pixiArena.ts`, `scene.ts`) only reads that state: it never writes to the sim, and nothing in the sim waits for
a frame. Unit sprites are pooled (one per live unit, hidden when unused, sized to the 400 friendly and 200 enemy caps) so a frame allocates
nothing; hit effects (`effects.ts`) are allocated once too. The arena is mounted through an injectable `MountArena`, so unit tests (happy-dom, no WebGL) swap it for a stub, and the
Playwright specs prove the real canvas. Every art slot has a code-drawn fallback (`src/arena/fallback.ts`), used whenever a file fails to load.
Menus, shop, base, daily and settings are Preact on the kit; only the arena is Pixi.

### Determinism rules

`apps-games/crowd-cannon-core/src` is checked by an architecture test (the "purity" tests in `test/package.test.ts`, which also forbid any import outside the core and the arcade contract) and by review:

- Integer and Q8 fixed-point maths only. No `Math.sin`, `Math.cos`, `Math.sqrt`, floats in state, `Math.random`, `Date.now`,
  `performance.now`, `window`, `document`, `pixi` or `localStorage`. Distances are compared as squared integers (a square of a Q8 coordinate stays
  below 2^53). Gate motion uses an integer triangle wave.
- Randomness is the seeded RNG from `@web-games/arcade-contract` stored inside a plain-JSON state; time is the tick counter (60 Hz).
- State is plain JSON (serialisable, hashable), so a run can be stopped, saved and replayed.
- Constants are in `constants.ts`; arena 1000 x 1800 units, cannon line y = 1680, tower line y = 260; at most 400 friendly units (clones refused by the
  cap convert to charge, "Overload") and 200 enemies.

### Replay and server validation

The core implements `GameCore` from `@web-games/arcade-contract` with `GAME_ID = "crowd-cannon"`. A move is a run of held input:
`{ ticks 1..31, aimX 0..1023, swap, fireChampion }` packed as `(ticks - 1) + aimX x 32 + swap x 2^15 + fireChampion x 2^16` into one 17-bit integer and
written as at most 4 characters by the contract codec. The client samples input at 20 Hz and records the log while playing (`src/game`), so a three-minute
run is at most 4000 moves (16,000 characters), under the contract's 20,000-character limit (`MAX_ENCODED_LENGTH`). `core.replay(seed, moves, options)` re-simulates the run and returns `{ valid, finished, score, ... }`
without ever throwing.

`POST /api/games/arcade/crowd-cannon/daily` with `{ date, moves }` replays the log on the server with the same core and ranks the recomputed
score, never a claimed one. The registry entry in `packages/api/src/games/arcade/registry.ts` sets `dailyRequiresFinish` and
`dailyMinScore: 1`, because a lost run scores 0: only a won daily is ranked or even submitted. Score is
`1000 + max(0, 7200 - ticks) + 5 x survivors + 1000 x stars + 50 x integrity` (`.agents/games/crowd-cannon/game-design.md`).

## Run it

```bash
bun install
bun run --filter @web-games/crowd-cannon dev          # Vite on http://localhost:4036, fully offline
bun run --filter @web-games/crowd-cannon typecheck
bun run --filter @web-games/crowd-cannon test          # Vitest (happy-dom, stub arena)
bun run --filter @web-games/crowd-cannon-core test
bun run --filter @web-games/crowd-cannon-core test:coverage
bun run --filter @web-games/crowd-cannon-core verify:levels   # bot and idle-player check of all 60 levels, prints the difficulty table
bun run --filter @web-games/crowd-cannon e2e           # Chromium, phone 390x844 and desktop 1280x800
bun run --filter @web-games/crowd-cannon perf          # 400 friendly units and 200 enemies, frame-time budget
bun run web-games:build                                # every web game
```

The production build ships a service worker (`apps-games/crowd-cannon/vite/offline.ts`, written to `dist/sw.js` by `vite build` and registered by
`src/main.tsx` in production only). It caches every built file (the page, scripts, atlases, backdrops, favicon) on the first visit, so the game reloads and
plays with no network afterwards; other origins and `/api/` calls are never touched. The e2e run builds the production app into
`node_modules/.cache/crowd-cannon-e2e-dist` and serves it on port 4038 for `e2e/offline-production.spec.ts`.

The e2e run starts four servers by itself: the plain Vite server on port 4036 (no env, proves the "online not configured" build), the arcade dev
backend on port 4136 (`packages/api/scripts/arcade-dev-server.ts`: the real arcade routes on an in-memory store with a stand-in for Firebase) and a
second Vite server on port 4037 with online switched on, and the production preview on port 4038 (offline spec). No database, Firebase project or Vercel env is touched.

Backend tests: `cd packages/api && bun test src/games/arcade`. CI runs them in the `arcade_api` job of `.github/workflows/web-games-ci.yml`, and the
core suites in the same job (`@web-games/crowd-cannon-core` is one of its filters); the app's Vitest suite runs in the `quality` job through
`web-games:test`. CI never runs Playwright.

## Environment variables (client)

Copy `apps-games/crowd-cannon/.env.example` to `.env.local` (gitignored). All values are public client config; there are no secrets in the app.

| Variable | Meaning |
|---|---|
| `VITE_API_BASE_URL` | Backend origin, no trailing slash (serves `/api/auth/exchange` and `/api/games/arcade/crowd-cannon`). Empty means online stays off |
| `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` | Public Firebase web config (same values as `NEXT_PUBLIC_FIREBASE_*` in `apps/web`). All four are required, otherwise the account card, sync badge and leaderboard are not rendered |
| `VITE_ONLINE_FAKE_AUTH` | `1` signs in with a fake id token for the local E2E backend only; ignored in production builds |

Server side the routes use the existing `DATABASE_URL`, `API_JWT_SECRET` and Firebase admin variables; no new variable and no new migration were
added (the generic arcade tables already exist). Without the client variables the game is fully playable offline and no online UI exists.

## Registry and Cloudflare deploy

- `scripts/games/registry-games.ts` has the entry `crowd_cannon` (engine `web`, bundle id `com.zyberstudio.games.glimmerhorn` reserved for later, rendering
  recorded as `dom` because the registry only knows `dom`, `babylon`, `flame` and `flutter_widgets`; the arena is Pixi/WebGL in practice).
- `scripts/games/cloudflare.ts` lists the slug `crowd-cannon`; `bun run games:cloudflare build crowd-cannon` builds `apps-games/crowd-cannon` into
  `node_modules/.cache/cloudflare-games/crowd-cannon/site` and checks it (a standard Vite `index.html` with a `/assets/*.js` entry, no `.map`, `.env`
  or oversized file). The Worker is `w3games-crowd-cannon` (static assets only, workers.dev). Deploys run only from the existing deploy workflow
  after merge; this epic never deploys.
- `.github/workflows/web-games-ci.yml` watches `apps-games/crowd-cannon/**` and `apps-games/crowd-cannon-core/**`, and the `arcade_api` job runs
  the core tests.

## Art and audio pipeline

Graphics priority is fixed by the owner: 1) a Codex subagent, 2) an agy (Antigravity) subagent, 3) MCP image tools. All 47 slots were produced by
Codex in the first round, passed the rubric (no text, logos or watermarks, readable at 24 px, original look) and were packed with `sharp`
(`process-art.ts`) into two atlases (`atlas-arena`, `atlas-meta`) plus WebP backdrops, tiles and key art under
`apps-games/crowd-cannon/src/art/files`; icons and the feature graphic are in `apps-games/crowd-cannon/resources`. Briefs, validation logs and
contact sheets are in `.agents/resources/2026-12-16/crowd-cannon/Art/`; the slot table, sizes and provenance are in
`.agents/games/crowd-cannon/assets-index.md`. A slot that fails to load keeps its code-drawn fallback, so the game never depends on an image. No
stock or downloaded images were used. Audio is synthesised in code (`src/audio/synth.ts`), so there are no audio files.

## Performance

Target: 60 fps on a mid phone with about 400 live units. The E2E stress level (`e2e/perf.spec.ts`) holds 400 friendly and 200 enemy units and
asserts an average frame under 20 ms; the latest numbers are in `.agents/resources/2026-12-16/crowd-cannon/M3/perf-390.txt` and `perf-1280.txt` (a
software renderer in headless Chromium, so a real phone is expected to do better; the owner confirms on a device, Q7).

## Before the owner tests online

1. Merge, so Vercel deploys the backend with the crowd-cannon registry entry and Cloudflare deploys the static site.
2. Firebase: enable anonymous, Apple and Google sign-in for the project, add the Cloudflare host to the authorised domains and set the five
   `VITE_*` variables for the production build (Q4, Q9).
3. Live QA of the leaderboard after deploy (Q10): play a scored daily, check it ranks, check a tampered log is refused.
4. Confirm the support address (Q3) and run a store and trademark search for Glimmerhorn before any store use (the name itself is confirmed, Q1).
