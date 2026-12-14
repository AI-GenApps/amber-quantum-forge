---
title: Solitaire pack
description: How to run, configure, build, package and release the Solitaire pack web game (Klondike, Spider, FreeCell on the shared web-games kit), including env vars, architecture, art pipeline and native projects.
---

Brand **Hearthfold**, confirmed by the owner on 2026-12-14 (`apps-games/solitaire/src/brand.ts` is the single
source; a store and trademark search is still due before submission). Three variants, **Klondike** (draw 1 and 3), **Spider** (1, 2 and 4 suits) and
**FreeCell**, with daily deals and streaks, stats, stars that unlock cosmetics, onboarding, how to play,
accessibility, audio and haptics. The whole game works offline. An optional online layer adds a guest or
Apple/Google account, cloud save, a daily-deal leaderboard and in-app account deletion. No ads, no IAP, no
analytics.

Epic: [`tasks/epics/28-web-solitaire`](https://github.com/ashutoshpw/amber-quantum-forge/blob/main/tasks/epics/28-web-solitaire/STATUS.md).
Knowledge base (rules, economy, decisions, open questions, store copy): `.agents/games/solitaire/`.
Backend contract: [Solitaire Online Backend](../architecture/solitaire-online).

## Architecture

```
apps-games/
  web-kit/            @web-games/kit              shared framework (save, settings, audio, router, UI)
  solitaire-core/     @web-games/solitaire-core   headless rules, deals, solver, hints, scoring, daily, save
  solitaire/          @web-games/solitaire        Preact 11 + Vite 8 app, Capacitor 8 android and ios
packages/api/src/games/solitaire     Hono routes, service, memory and Drizzle stores (mounted at /api/games/solitaire)
packages/db/src/schema-solitaire.ts  three solitaire_* tables; migration 0015_solitaire_online.sql (additive only)
apps/web/app/solitaire               public privacy and support pages (host of the store privacy URL)
```

- The core has no DOM, no `Date.now` and no `Math.random` (an architecture test scans for them); a deal is
  fully determined by `(variant, options, seed)`. The same `replay()` is used by the app save loader and by
  the server leaderboard validator.
- Daily deals come from certified (solver-proven winnable) seed lists. Spider 4 suits is not certified, so
  "winnable only" is unavailable there.
- Card faces, pips, court cards and suit glyphs are drawn in SVG by code. Generated art fills the icon,
  card backs, table backdrops, key art, variant tiles and the daily medallion; each slot has a code-drawn
  fallback (`src/art/fallbacks.tsx`).
- Online code lives only under `src/online/`. The offline audit
  (`bun apps-games/solitaire/scripts/no-data-audit.ts`) fails if any other file uses a network API.

## Run it

```bash
bun install
bun run --filter @web-games/solitaire dev          # Vite on http://localhost:4018, fully offline
bun run --filter @web-games/solitaire typecheck
bun run --filter @web-games/solitaire test          # Vitest (happy-dom)
bun run --filter @web-games/solitaire-core test
bun run --filter @web-games/solitaire e2e           # Chromium, offline specs
bun run --filter @web-games/solitaire e2e:online    # app plus the real routes on an in-memory store
bun run web-games:build                             # every web game
```

Backend tests: `cd packages/api && bun run test src/games/solitaire`. Setting
`SOLITAIRE_TEST_DATABASE_URL` to a **local throwaway** PostgreSQL also runs the Drizzle suite (it refuses
any non-local host and empties only the three solitaire tables). CI does this in the `solitaire_api` job of
`.github/workflows/web-games-ci.yml`.

## Environment variables (client)

Copy `apps-games/solitaire/.env.example` to `.env.local` (dev) or `.env.production.local` (release build);
both are gitignored. All values are public client config; there are no secrets in the app.

| Variable | Meaning |
|---|---|
| `VITE_API_BASE_URL` | Backend origin, no trailing slash. Empty in a production build means the live backend `https://mobile-games-backend.vercel.app`; empty in dev means online stays off |
| `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` | Public Firebase web config (same values as `NEXT_PUBLIC_FIREBASE_*` in `apps/web`). All four are required, otherwise online features do not exist in the build |
| `VITE_ONLINE_FAKE_AUTH` | `1` signs in with a fake id token for the local E2E API only; ignored in production builds |

Server side the routes use the existing `DATABASE_URL`, `API_JWT_SECRET` and Firebase admin variables; no
new variable was added.

## Native projects (Capacitor 8)

`apps-games/solitaire/android` and `apps-games/solitaire/ios` are committed (appId `app.w3dev.solitaire`,
display name from `brand.ts`, version 1.0, build 1). Copied web assets, local config and build output are
gitignored.

```bash
bun run --filter @web-games/solitaire cap:sync     # vite build, then cap sync android and ios
bun run --filter @web-games/solitaire brand:sources  # rebuild the five resources/*.png from the accepted art
bun run --filter @web-games/solitaire brand:assets   # capacitor-assets icons and splash, then the iOS icon
cd apps-games/solitaire/ios/App && xcodegen generate # after editing project.yml
```

- **Orientation**: phones are portrait only (Android: `MainActivity` locks portrait under 600 dp smallest
  width and the manifest sets no orientation; iOS: portrait on iPhone). Tablets keep landscape (iPad lists all
  four orientations and `UIRequiresFullScreen`).
- **Icons and splash**: `resources/icon.png` is the accepted store and launcher master, never re-rendered.
  `scripts/render-brand-sources.ts` derives the adaptive foreground (the accepted keyed mark in
  `src/art/files/icon-foreground.webp`), the adaptive background (the icon's teal `#052F35`) and the splash
  (the mark on the table teal `#0F2E35`). `scripts/generate-app-icons.ts` writes the opaque iOS 1024 icon.
- **Firebase files (not committed)**: `ios/App/App/GoogleService-Info.plist` (a build phase copies it into
  the app and warns when it is missing; the committed `.template` shows the shape) and
  `android/app/google-services.json` (the Gradle plugin applies only when the file exists). Both are
  gitignored.
- **Sign-in setup (iOS done 2026-12-14)**: the iOS app `app.w3dev.solitaire` is registered in the Firebase
  project `w3dev-games` (download its plist with `firebase apps:sdkconfig IOS
  1:698799279720:ios:84ee1304fa99123198f5dd --project w3dev-games`), the bundle id is in the Apple
  provider's `bundleIds`, and `ios/App/App/Info.plist` carries its reversed client id URL scheme. Still to
  do: register the Android app and add its SHA-1. The Sign in with Apple entitlement is in
  `App.entitlements`. The Swift package traits keep GoogleSignIn and drop the Facebook SDK
  (`capacitor.config.ts`).
- **Privacy manifest**: `PrivacyInfo.xcprivacy` declares user id, gameplay content, other user content and
  product interaction as linked, not tracked, for app functionality, plus the UserDefaults reason.
- Release readiness tests: `apps-games/solitaire/test/capacitor` (projects, icons, splash, versions,
  orientation, no secrets) and `test/release` (size budgets, no-data audit, store listing).

## Before the owner tests online

1. Merge, so Vercel deploys `mobile-games-backend` with the solitaire routes and privacy page.
2. Apply `packages/db/migrations/0015_solitaire_online.sql` to the production database through the usual
   migration path. It only creates three tables and one index; it alters and drops nothing. Until it is
   applied, the online routes fail and the app falls back to offline play.
3. Do the Firebase console steps above, then follow `tasks/epics/28-web-solitaire/M6-owner-qa.md`.

## Art pipeline

Art is generated by a Codex subagent through the built-in image generation, reviewed against a strict
rubric (no text, logos or watermarks; original look), converted with `sharp` to WebP and committed under
`apps-games/solitaire/src/art/files`. The slot list, sizes, provenance and the working files outside the
repo are in `.agents/games/solitaire/assets-index.md` and `art-direction.md`. A slot that is not accepted
keeps its code-drawn fallback, so the app never depends on a missing image.

## Budgets

Measured by `test/release/budgets.test.ts` into
`.agents/resources/2026-12-13/solitaire/M6/budgets.json`: JS at most 300 KB gzip, art at most 8 MB, each
woff2 at most 120 KB. Sounds are synthesised in code, so there are no audio files.

## Store copy

`.agents/games/solitaire/store-listing.md` holds every store field; `test/release/storeListing.test.ts`
enforces the length limits and checks the claims against the code. Privacy URL:
`/solitaire/privacy` on the games backend host.
