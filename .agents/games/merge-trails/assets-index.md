# Merge Trails — assets and evidence index

## Code and planning

| What | Path | Milestone |
|---|---|---|
| Epic plan and decisions | `tasks/epics/29-merge-games/` | B1 |
| Per-game milestones G1 to G6 | `tasks/epics/29-merge-games/merge-trails/` | B1 |
| App (Preact, Vite, Capacitor) | `apps-games/merge-trails` (`@web-games/merge-trails`) | B1 shell, G2 to G6 |
| Headless rules | `apps-games/merge-trails-core` (`@web-games/merge-trails-core`) | B1 stub, G1 |
| Shared contract and online client | `apps-games/arcade-contract`, `apps-games/arcade-online` | B1, B3 |
| Backend and legal pages | `packages/api/src/games/arcade`, `packages/db/src/schema-arcade.ts`, `apps/web/app/arcade/[game]` | B2 |
| Registry entry | `scripts/games/registry-games.ts` (`merge_trails`) | B1 |
| CI | `.github/workflows/web-games-ci.yml` | B1 |
| Evidence root | `.agents/resources/2026-12-13/merge-games/merge-trails/<milestone>/` | all |

## Art slots

Generated with Codex `image-gen` first (gpt-6-luna); OpenArt (executor-dezi MCP) is the fallback and was **not needed**: no slot
was rejected twice, so no OpenArt credit was spent. Commands: `.agents/resources/2026-12-13/merge-games-art-dry-run/README.md`.
Direction and the strict review rubric: [`art-bible.md`](art-bible.md) ("trailmarker enamel": satin-enamel plaques, lantern-gold trail
studs and one hairline frost crack in a frosted pine forest). No text, logos or watermarks; no stock images; nothing is hand-made.
Work files (prompts, logs, every round) live outside the repo in `/Users/ashutosh/Dev/W3DevMobile/aqf-art-inbox/merge-games/merge-trails/`
(`r1`, `r2`, `accepted/manifest.json`); the prompts and the accepted manifest are copied to the evidence folder (`G3/gen-log/`).

| Slot id | Slot | Master size | Shipped files (size, bytes) | Alpha | Generator, round | Status |
|---|---|---|---|---|---|---|
| `app-icon` | App icon | 1254 | `resources/icon.png` 1024x1024, 353 971 B | opaque | codex, 1 | accepted |
| `icon-foreground` | Adaptive icon foreground | 1254 | `resources/icon-foreground.png` 1024x1024, 199 124 B (+ `icon-background.png`, flat #12281E) | transparent | codex, 2 (round 1 tile was 6% wider than tall) | accepted |
| `splash` | Splash, light (frosted morning) | 1254 | `resources/splash.png` 2732x2732, 2.27 MB | opaque | codex, 1 | accepted |
| `splash-dark` | Splash, dark (forest night) | 1254 | `resources/splash-dark.png` 2732x2732, 1.76 MB | opaque | codex, 1 | accepted |
| `key-art` | Key art | 1586x992 | `resources/key-art.webp` 1600x1000, 328 356 B; in-app hero `src/art/files/key-art.webp` 360x360 (centre square), 26 928 B | opaque | codex, 1 | accepted |
| `board-backdrop` | Board backdrop (very low detail) | 759x2072 | `src/art/files/board-backdrop.webp` 780x1690, 24 542 B; `resources/board-backdrop.webp` 1290x2796, 70 164 B | opaque | codex, 1 | accepted |
| `tile-set` | Tile set: tiers 1-12 (`tile-1` .. `tile-12`) | 2172x724 sheets | `src/art/files/tile-N.webp` 256x256, 4.8 to 6.5 KB each | transparent | codex, round 2 for tiers 1-4 and 9-12 (round 1 sheets had stray studs and cracks on one tile), round 1 for 5-8 | accepted |
| `tile-set` | Key tile and obstacles (`tile-key`, `cell-stone`, `cell-ice`, `cell-lock`) | 2172x724 sheet | `src/art/files/<slot>.webp` 256x256, 8.0, 11.0, 13.2, 10.2 KB | transparent | codex, 1 | accepted |
| `daily-medallion` | Daily medallion | 1254 | `src/art/files/daily-medallion.webp` 192x192, 12 390 B; `resources/daily-medallion.png` 512x512, 111 350 B | transparent | codex, 1 | accepted |
| `feature-graphic` | Store feature graphic | 1774x887 | `resources/feature-graphic.png` 1024x500, 309 759 B | opaque | codex, 1 | accepted |

Every slot is accepted; none is a placeholder. The code-drawn tile, cell and home board stay as the fallback whenever a file is missing
(`artUrl` returns null; `src/art/files.test.ts` proves it for every slot id).

Rules the art follows so the game stays readable: the tile centre carries no motif because the game draws the tier number over it
(`scripts/art-checks.ts` measures the centre colour against `src/theme/palette.ts`: every tier is within 28 per channel of its palette
colour and the number keeps 4.6:1 or better contrast); `tile-key` and `cell-lock` carry no key or lock symbol because the game draws it.

### Known limits and follow-ups (outside the G3 art paths)

- `src/board/BoardView.tsx` renders `tile-*` and `tile-key` art but not `cell-stone`, `cell-ice`, `cell-lock` yet (obstacles stay code-drawn).
- The generated tiles ignore the colour-blind and high-contrast palette (the `steady` ramp and its outline patterns): the board should hide the art in that palette.
- `src/art/art.css` lifts the tile number above the art; the proper home for that rule is `src/theme/styles-board.ts`.
- `board-backdrop` and `daily-medallion` are bundled and exposed through `artUrl` but no screen shows them yet.
- `test/art.test.ts` asserts that the default `artUrl` is null for every slot, which is no longer true once art is bundled.

## Fonts and audio

TBD in G2 and G3: OFL fonts bundled as woff2 with their `OFL.txt`; audio CC0 only, source URL, licence and SHA-256 recorded here.

## G2 (offline client)

| What | Path |
|---|---|
| Board, tile tracking, input | `apps-games/merge-trails/src/board/` |
| Session, snapshot (resume) and daily rule | `apps-games/merge-trails/src/model/`, `src/save/`, `src/game/open.ts` |
| Screens | `apps-games/merge-trails/src/screens/`, `src/game/`, `src/howto/`, `src/onboarding/` |
| Art slots (code-drawn fallbacks; G5 files go in `src/art/files/`) | `apps-games/merge-trails/src/art/slots.ts` |
| Synthesised sound | `apps-games/merge-trails/src/audio/synth.ts` |
| Screenshots and layout audit (360, 430, landscape, tablet, desktop) | `.agents/resources/2026-12-13/merge-games/merge-trails/G2/` (`layout-audit.json`) |

## G3 (art, workflow milestone G3 = epic file G5)

| What | Path |
|---|---|
| Art bible and rubric | `.agents/games/merge-trails/art-bible.md` |
| Converter (sharp; manifest of accepted images to files; byte caps; alpha and tile-centre checks) | `apps-games/merge-trails/scripts/convert-art.ts` with `art-spec.ts`, `art-alpha.ts`, `art-checks.ts` |
| Contact sheets built from the shipped files | `apps-games/merge-trails/scripts/contact-sheet.ts` |
| Shipped files | `apps-games/merge-trails/src/art/files/`, `apps-games/merge-trails/resources/` |
| File tests (names, caps, alpha, fallback) | `apps-games/merge-trails/src/art/files.test.ts` |
| Evidence (contact sheets, report.json with sizes, hashes and tile-centre checks, screenshots, generation log) | `.agents/resources/2026-12-13/merge-games/merge-trails/G3/` |

Re-run: `cd apps-games/merge-trails && bun scripts/convert-art.ts && bun scripts/contact-sheet.ts` (reads the inbox manifest above).

## Native brand outputs (G6)

Generated, never hand-edited, from the accepted `resources/` art by `bun run brand:assets` in `apps-games/merge-trails`
(`capacitor-assets generate --android --ios`, then `scripts/generate-app-icons.ts`):

| Output | Source | Location |
|---|---|---|
| iOS app icon 1024 (flattened, no alpha) | `resources/icon.png` | `ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png` |
| iOS splash light and dark (1x, 2x, 3x) | `resources/splash.png`, `resources/splash-dark.png` | `ios/App/App/Assets.xcassets/Splash.imageset/` |
| Android adaptive icon (foreground, background, legacy, round) | `resources/icon-foreground.png`, `resources/icon-background.png` | `android/app/src/main/res/mipmap-*/` |
| Android splash, light and night, portrait and landscape | `resources/splash.png`, `resources/splash-dark.png` | `android/app/src/main/res/drawable-*/splash.png` |

Launch screen and Android launcher colours use the brand background `#12281E` (`GAME_BACKGROUND`).
