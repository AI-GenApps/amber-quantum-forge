# Chess — knowledge base

Mobile-first chess with a desktop layout: play calibrated local AI opponents, pass-and-play with a
turning board, or play online with clocks; solve 60 curated tactical and endgame puzzles and keep a
daily puzzle streak. Offline v1 shipped in epic 25; epic 26 adds the "Shatranj Royale" redesign, clocks
and online multiplayer (decisions E26-1 to E26-15 in `decisions-log.md`).

Single source of truth for the game (public name "Chess", slug `chess`, epics 25 and 26). Keep it current:
every decision or number change is updated here in the same commit as the code. Evidence lives under
`.agents/resources/2026-12-10/web-games/chess/`.

| File | Use it to answer |
|---|---|
| [`product.md`](product.md) | The exact v1 rules, modes, controls, screens, onboarding, accessibility |
| [`economy.md`](economy.md) | Stars, unlocks, rating (Elo), streak and medallion numbers (there is no currency) |
| [`content-plan.md`](content-plan.md) | The complete named content list: 60 puzzles, 5 AI personas with opening books, daily rules, themes, art briefs |
| [`store-listing.md`](store-listing.md) | Draft store answers (descriptions, category, content rating, data safety) |
| [`assets-index.md`](assets-index.md) | Art slots, fonts, audio, code and evidence locations |
| [`decisions-log.md`](decisions-log.md) | Dated owner and design decisions with rationale |
| [`open-questions.md`](open-questions.md) | Unresolved items and kit follow-ups |

## Quick facts

| | |
|---|---|
| Public name / slug | Chess / `chess` (the working title is the public name in v1) |
| Package ids | app `@web-games/chess` (`apps-games/chess`), rules `@web-games/chess-core` (`apps-games/chess-core`), kit `@web-games/kit` |
| Capacitor | appId `app.w3dev.chess`, appName `Chess`, webDir `dist`, portrait, dev port 4017 |
| Stack | TypeScript 5.9.3, Preact 11.0.1, Vite 8.3.4, Vitest 5.0.5 (happy-dom), Capacitor 8.5.3, DOM/SVG rendering; no chess library and no game engine |
| Platforms | Android and iOS (Capacitor projects, no store submission in v1), web build for owner QA |
| Rules | Full FIDE rules in pure TypeScript: legal moves, castling, en passant, promotion, check, checkmate, stalemate, threefold repetition, 50-move rule, insufficient material; SAN; FEN and PGN import and export; undo; move hints |
| Engine core | `chess-core` 0.1.0: headless, no DOM, no clock, no `Math.random`; seeded PRNG (`mulberry32`), node-budget search; public API `createPosition`, `parseFen`, `toFen`, `legalMoves`, `makeMove`, `unmakeMove`, `isCheck`, `gameStatus`, `toSan`, `parseSan`, `createGame`, `exportPgn`, `importPgn`, `PERSONAS`, `chooseMove`, `hintMove`; perft matches the standard suite; each AI tier scores 92% or more against the tier below in self-play |
| Modes | vs Local AI (5 tiers), Pass-and-Play (board turns to face the mover, face-to-face option, pause), Online (quick match, private rooms, rematch, Elo; epic 26), Puzzles (60), Daily Puzzle (with 30-day archive); optional clocks everywhere except puzzles (epic 26) |
| AI | Deterministic alpha-beta minimax: piece-square tables, move ordering, quiescence, bounded node budget; five personas Pip (Novice), Odette (Club), Ravi (Tactician), Ingrid (Candidate), Cordelia (Master); target strengths 600 / 1000 / 1350 / 1700 / 2000 (approximate, local) |
| Puzzles | 60 in 4 chapters of 15: Checkmate in One, Forks and Pins, Checkmate in Two, Endgames; every puzzle proven by the validator (forced objective, legal line) |
| Chapter unlocks | Chapter 1 open; chapter 2 at 24 stars, chapter 3 at 60, chapter 4 at 105 (maximum 180) |
| Stars | 0 hints = 3 stars, 1 hint = 2, 2 or more hints = 1; wrong moves cost nothing |
| Daily | Seeded from the local date, selected on device from the 60 puzzles in 4 board symmetries (240 variants), difficulty by weekday; generator `ch-daily-1`; valid and varied for 365 consecutive dates (test); 30-day archive |
| Streak | Freeze: 1 per ISO week (cap 1), spent automatically on exactly one missed day; medallions at 3 / 7 / 14 / 30 / 60 / 100 days |
| Rating | Local Elo, start 800, K 32 for the first 20 rated games then 20, floor 100; rated only vs AI with no hints and no takebacks |
| Cosmetics | 4 board themes and 4 piece sets unlocked with total puzzle stars (thresholds in `economy.md`) |
| Fonts | Per app theme, OFL, bundled woff2, loaded per theme: Shatranj Cinzel (display) + Inter (body) + JetBrains Mono (clocks); Tournament Hall Fraunces + Inter + JetBrains Mono; Midnight Arena Space Grotesk + JetBrains Mono; Paper Edition Newsreader + Inter + IBM Plex Mono |
| Art | 13 slots (icon, key art, 4 backdrops, 5 portraits, daily medallion, feature graphic); board and pieces are drawn in SVG by code; epic 26 M6: all 13 accepted, 11 shipped as WebP in the bundle (422,110 bytes) and `icon` and `feature-graphic` kept as store and launcher masters, none placeholder; every in-app slot keeps its code-drawn fallback |
| Audio | CC0 only (Kenney or sources that state CC0); source URL, licence and SHA-256 recorded per file in `assets-index.md` |
| Budgets | JS bundle <= 300 KB gzip including Firebase auth (measured 153,298 bytes, epic 26 M6; Firebase is a lazy chunk), art <= 8 MB, audio <= 1.5 MB, each woff2 <= 120 KB |
| Monetization | None: no ads, no IAP. Offline modes make no network calls; online play (epic 26) uses a Firebase anonymous guest account and nickname and sends anonymous id, nickname, moves and rating |
| Save | Versioned local save (Capacitor Preferences on device, `localStorage` on web) with migrations |
| QA | Agents ran headless checks only (Vitest, tsc, vite build, Biome); the owner does browser QA from `.agents/resources/2026-12-10/web-games/chess/qa-checklist.md` (13 sections). In dev builds the URL helper `?qa=stars:105,rating:1400,streak:6,onboarded:1,reset:1` sets up a state; it is absent from production bundles (test) |
| Epic | [`tasks/epics/25-web-chess`](../../../tasks/epics/25-web-chess/STATUS.md) (offline v1) and [`tasks/epics/26-chess-release`](../../../tasks/epics/26-chess-release/STATUS.md) (redesign, clocks, online) |
| Epic 26 plan (2026-12-11) | Visual direction D "Shatranj Royale" (indigo `#17153A`, saffron `#F2A93B`, ivory `#EFE6D2` / jade `#3F7A68` board, gold lattice frame; Cinzel + Inter + JetBrains Mono, self-hosted OFL). Time controls 1+0, 2+1, 3+2, 5+0, 10+0, 15+10, custom (1 to 180 min, 0 to 60 s), untimed. Online: Firebase anonymous + nickname, quick match and rooms, server-authoritative moves and clocks, Elo, preset chat; WebSocket via `upgradeWebSocket()` on Vercel Functions, Postgres truth, Redis Streams fan-out and presence (`REDIS_URL`). Fonts, Modes, Monetization and Save rows are brought in line by the milestone that changes the code (M1 fonts and look, M2 clocks and save v2, M5 online) |
| Shared kit | [`.agents/games/web-games-kit/`](../web-games-kit/README.md) |
| Status (2026-12-11) | Epic 26 M0 to M6 built (redesign, clocks, backend, realtime, online client, art and release readiness; the owner still has to run browser and device QA and publish the privacy page). Epic 25: tasks 00 to 08 built (scaffold, rules and AI, puzzles and daily, progression, screens and board, audio and onboarding, art integration with code-drawn fallbacks, Capacitor projects, release readiness with budgets, no-data audit, playthrough tests and the owner QA checklist). Remaining: owner browser QA, then the open questions |
