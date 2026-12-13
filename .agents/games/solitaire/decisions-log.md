# Solitaire pack — decisions log

Dated owner and design decisions with rationale. Newest section last. A change to any number or rule in
the other files is a new entry here, in the same commit as the code.

## 2026-12-13 — owner decisions (final, do not reopen)

| # | Decision | Rationale |
|---|---|---|
| O1 | Three variants, all full quality: Klondike (draw 1 and draw 3), Spider (1, 2, 4 suits), FreeCell | A complete pack is the product |
| O2 | Scope "full-fledged like chess": stats, daily deals with streaks, progression and cosmetic unlocks, onboarding, how-to, settings, audio, haptics, accessibility, responsive mobile and desktop, Capacitor Android and iOS, store copy. No ads, no IAP, no analytics | Same bar as chess |
| O3 | Offline-first with online support: fully playable offline; optional Firebase guest, Apple and Google linking, cloud save sync, daily leaderboard, account deletion | Reuses the chess identity design |
| O4 | The owner tests against the live backend (Vercel `mobile-games-backend`, `apps/web` hosts the Hono API at `/api/*`) after merge: server code is production-safe, migrations are additive only | No second environment |
| O5 | Card faces, pips and court cards are drawn in code as SVG (original designs, readable indices); generated art only for icon, card backs, table backdrops, key art, variant tiles, daily medallion and the store feature graphic | Legibility; art where it adds warmth |
| O6 | Brand name: three original candidates proposed in M1, the first used via `apps-games/solitaire/src/brand.ts`, owner confirmation tracked as open question Q1 | Name is not chosen yet |
| O7 | Never copy the look, art, animations or text of any existing solitaire product; the win celebration is original. No stock or downloaded graphics; no text, logos or watermarks in generated art | Originality and licence safety |

## 2026-12-13 — M1 design decisions

| # | Decision | Rationale |
|---|---|---|
| D1 | Packages are `apps-games/solitaire` (`@web-games/solitaire`) and `apps-games/solitaire-core` (`@web-games/solitaire-core`), registered like chess (id `solitaire`, engine web, lifecycle concept, appId `app.w3dev.solitaire`, dev port 4018, e2e web port 4028) | Same layout as every web game |
| D2 | Brand candidates (all invented, none searched in store or trademark registries yet): 1. **Hearthfold** (chosen as working name), 2. **Plumeline**, 3. **Tidewell**. Hearthfold: tagline "Klondike, Spider and FreeCell at one quiet table"; warm lamplit mood that matches the palette and avoids card, "solitaire", "patience" and any known product word. Plumeline: a plume-line drawn from a card edge, a calm writer's-desk mood. Tidewell: a still pool that refills each day, which fits the daily deal | A name was required for the shell; the first is used, the owner confirms in Q1 |
| D3 | The registry title stays the generic working title "Solitaire pack" until the owner confirms the brand; `brand.ts` drives app and page titles | Registry tests and tooling must not churn on a rename |
| D4 | The app declares every dependency it will need (Capacitor plugins, `@capacitor-firebase/authentication` 8.7.0, `firebase` 12.12.0, `@playwright/test`, `sharp`, Capacitor assets and CLI) at exact versions equal to chess, so later parallel milestones never touch `bun.lock` | Avoids lockfile conflicts between parallel agents |
| D5 | Deals use an own seeded shuffle; the pack does not use numbered-deal schemes of other products. Daily deals are solver-proven winnable | Originality and fairness |
| D6 | Palette: deep teal table, parchment cards, ember red, ink, brass accent. Fonts: Young Serif (display) and Figtree (body), both OFL | Original, warm, distinct from green-baize and from chess's indigo look |
| D7 | Original win celebration "The Unfolding" (foundations fan open, cards turn to embers that gather into a brass medallion) | No bouncing-card cascade |
| D8 | Epic 28 milestones: M1 scaffold and plan, M2 core, M3 app offline game, M4 backend (parallel with M3), M5 online client, M6 Capacitor and release, Art (parallel after M1) | Matches the workflow's six milestones plus Art |
| D9 | CI path filters for the backend folders are added by M4 together with the matching expectation in `scripts/games/web-games-ci-workflow.test.ts`; M1 adds only the two app folders | Folders do not exist yet |
