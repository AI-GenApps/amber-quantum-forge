# Solitaire pack (working title) — knowledge base

A three-variant solitaire pack for phones and desktop browsers: **Klondike** (draw 1 and draw 3),
**Spider** (1, 2 and 4 suits) and **FreeCell**, with daily deals and streaks, stats, stars that unlock
cosmetics, onboarding, accessibility and a fully offline game. Optional online layer: Firebase guest,
Apple and Google linking, cloud save sync, a daily-deal leaderboard and in-app account deletion.

This folder is the single source of truth for the game (slug `solitaire`, epic 28). Keep it current:
every decision or number change is updated here in the same commit as the code. Evidence lives under
`.agents/resources/2026-12-13/solitaire/<milestone>/`.

| File | Use it to answer |
|---|---|
| [`product.md`](product.md) | The exact rules of the three variants, modes, screens, onboarding, accessibility, online layer |
| [`economy.md`](economy.md) | Stars, unlocks, daily streak and medallion numbers (there is no currency, no ads, no IAP) |
| [`art-direction.md`](art-direction.md) | Original visual direction: palette, typography, card style, table themes, mood |
| [`assets-index.md`](assets-index.md) | Art slots, fonts, audio, code and evidence locations |
| [`store-listing.md`](store-listing.md) | Final store copy (name, short and long description, keywords, rating and data safety answers, privacy URL), enforced by a release test |
| [`decisions-log.md`](decisions-log.md) | Dated owner and design decisions with rationale, including the three brand candidates and the confirmation |
| [`open-questions.md`](open-questions.md) | Unresolved items; Q1 (brand name) is closed: Hearthfold |

## Quick facts

| | |
|---|---|
| Brand (confirmed 2026-12-14) | **Hearthfold** (`apps-games/solitaire/src/brand.ts` is the only place the name and tagline live; owner confirmed the name on 2026-12-14) |
| Registry title | "Solitaire pack" (working title in `scripts/games/registry-games.ts`, id `solitaire`) |
| Package ids | app `@web-games/solitaire` (`apps-games/solitaire`), rules `@web-games/solitaire-core` (`apps-games/solitaire-core`), kit `@web-games/kit` |
| Capacitor | appId `app.w3dev.solitaire`, appName from `brand.ts`, webDir `dist`, dev port 4018; `android/` and `ios/` projects committed (version 1.0, build 1), portrait on phones, landscape on tablets, `bun run --filter @web-games/solitaire cap:sync` |
| Stack | TypeScript 5.9.3, Preact 11.0.1, Vite 8.3.4, Vitest 5.0.5 (happy-dom), Capacitor 8.5.3, Firebase 12.12.0 and `@capacitor-firebase/authentication` 8.7.0, DOM and SVG rendering; no game engine, no solitaire library |
| Variants | Klondike (draw 1, draw 3), Spider (1, 2, 4 suits), FreeCell |
| Modes | Free play per variant and difficulty, Daily deal (one per variant per day, with archive), Stats, Settings |
| Offline | Everything except sync and the leaderboard works with no network |
| Online (optional) | Firebase anonymous guest, Apple and Google linking, cloud save, daily leaderboard, account deletion; backend is the Hono API in `apps/web` (Vercel project `mobile-games-backend`) |
| Monetization | None: no ads, no IAP, no analytics |
| Art | Card faces, pips and court cards are drawn in SVG by code. Generated art only for icon, card backs, table backdrops, key art, variant tiles, daily medallion and feature graphic, each with a code-drawn fallback |
| Epic | [`tasks/epics/28-web-solitaire`](../../../tasks/epics/28-web-solitaire/STATUS.md) |
| Shared kit | [`.agents/games/web-games-kit/`](../web-games-kit/README.md) |
| Status (2026-12-13) | Epic 28 built, awaiting owner QA: M1 (scaffold), M2 (core), M3 (offline app), M4 (backend), M5 (online client), Art and M6 (Capacitor Android and iOS projects, brand assets, CI job, store copy, docs). Owner checklist: `tasks/epics/28-web-solitaire/M6-owner-qa.md`; developer guide: `docs-internal/gaming/solitaire.md` |
| Online env | `apps-games/solitaire/.env.example`: `VITE_API_BASE_URL`, `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`, dev-only `VITE_ONLINE_FAKE_AUTH` |
