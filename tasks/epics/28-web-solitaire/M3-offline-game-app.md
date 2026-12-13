---
epic: 28-web-solitaire
task: M3-offline-game-app
status: built
commit_scope: solitaire
depends_on: [M2-core-rules-and-solver]
estimate: XL
owner: agent
---

# M3 — The offline game app

## Goal

The complete game in `apps-games/solitaire` with no network: versioned save with migrations, stats,
stars and cosmetic unlocks, daily deals with streaks and archive, all screens, the SVG card system, the
play UI for the three variants, settings, onboarding, how-to-play, audio, haptics, accessibility and a
responsive mobile and desktop layout. Modelled on `apps-games/chess` (copy and adapt, do not edit chess).

## Checklist

- Save: Capacitor Preferences on device and `localStorage` on web, versioned with migrations, move-log
  based game persistence, last game resume (pattern of `apps-games/chess/src/save`).
- Stats per variant and option set; stars per `economy.md`; unlocks (table themes, card backs, face
  styles); daily mode with 30-day archive, streak, freeze and medallions (pattern of chess daily).
- Screens: boot, home, variant setup, play, daily, stats, collection, settings, about, how-to-play,
  onboarding; routing through the kit router.
- SVG cards: original suit glyphs, pips, emblem court cards, corner indices, face styles (Parchment, Ink
  and Ember, Four-colour), large-index option; card back and table themes with code-drawn fallbacks
  (`.agents/games/solitaire/art-direction.md`).
- Play UI: tap-to-move, drag-and-drop with pointer events, keyboard play, undo, redo, hint, auto-move,
  auto-complete, left-handed layout, the original "The Unfolding" win celebration, reduced motion.
- Audio (CC0 only with SHA-256 records) and haptics through the kit; sound, music and haptics toggles.
- Fonts: Young Serif and Figtree, OFL, bundled woff2.
- Accessibility: announcer for every move, focus management, 44 px targets, contrast tests of the tokens.
- Dev QA helper URL parameters absent from production bundles (test), as in chess.
- Unit and component tests (Vitest, happy-dom), Playwright e2e for the main flows.

## Files owned

`apps-games/solitaire/**` except `capacitor.config.ts` (M6) and the `android/` and `ios/` folders (M6),
`.agents/games/solitaire/**`, `.agents/resources/2026-12-13/solitaire/M3/**`. May read, not edit,
`apps-games/solitaire-core`.

## Acceptance Criteria

- [ ] All three variants are fully playable end to end through the UI: a recorded playthrough test wins a proven-winnable deal of each variant (Klondike draw 1 and 3, Spider 1, 2 and 4 suits, FreeCell) using hints, undo and auto-complete.
- [ ] The save round-trips and migrates: tests load saves of every previous schema version and resume a game in progress; a corrupt save falls back safely without losing stats.
- [ ] Daily deals, streak, freeze, medallions and archive match `economy.md` (a test asserts file and code constants agree).
- [ ] Stars and unlocks match `economy.md`; locked items show the missing star count.
- [ ] Cards are drawn in SVG by code with readable corner indices at the smallest tableau overlap; no raster card faces; the three face styles and large-index option render.
- [ ] Onboarding runs once, how-to-play exists for each variant and is reachable from Home and Play.
- [ ] Accessibility: keyboard-only play of a full deal, announcer messages, reduced motion honoured, contrast tests pass.
- [ ] The app makes no network call (a test asserts that `fetch`, `WebSocket` and Firebase are not touched in offline mode).
- [ ] Responsive: layouts verified at 360 x 640, 390 x 844, 768 x 1024 and 1440 x 900; screenshots saved under the evidence folder.
- [ ] JS bundle at most 300 KB gzip, art at most 8 MB, audio at most 1.5 MB, each woff2 at most 120 KB.
- [ ] All verification commands pass.

## Verification Commands

```
bun run --filter '@web-games/solitaire*' typecheck
bun run --filter '@web-games/solitaire*' test
bun run --filter '@web-games/solitaire' build
bunx biome check apps-games/solitaire
```

## Out of Scope

Backend, Firebase and sync (M4, M5), Capacitor native projects (M6), generated art files (Art).

## Commit message

`feat(solitaire): offline game app with three variants, daily deals and progression [28-web-solitaire/M3]`
