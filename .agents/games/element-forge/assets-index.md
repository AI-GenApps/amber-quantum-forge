# Element Forge — assets and evidence index

## Code and planning

| What | Path | Milestone |
|---|---|---|
| Epic plan and decisions | `tasks/epics/29-merge-games/` | B1 |
| Per-game milestones G1 to G6 | `tasks/epics/29-merge-games/element-forge/` | B1 |
| App (Preact, Vite, Capacitor) | `apps-games/element-forge` (`@web-games/element-forge`) | B1 shell, G2 to G6 |
| Headless rules | `apps-games/element-forge-core` (`@web-games/element-forge-core`) | B1 stub, G1 |
| Shared contract and online client | `apps-games/arcade-contract`, `apps-games/arcade-online` | B1, B3 |
| Backend and legal pages | `packages/api/src/games/arcade`, `packages/db/src/schema-arcade.ts`, `apps/web/app/arcade/[game]` | B2 |
| Registry entry | `scripts/games/registry-games.ts` (`element_forge`) | B1 |
| CI | `.github/workflows/web-games-ci.yml` | B1 |
| Evidence root | `.agents/resources/2026-12-13/merge-games/element-forge/<milestone>/` | all |

## Art slots (G3)

Direction and rubric: [`art-bible.md`](art-bible.md) (copy of the working file in the art inbox). Generated with Codex `image-gen` first
(round folders with every prompt and log: `.agents/resources/2026-12-13/merge-games/element-forge/G3/rounds/`, raw images in the art inbox
`/Users/ashutosh/Dev/W3DevMobile/aqf-art-inbox/merge-games/element-forge/{r1,r2}/`); OpenArt was not needed (no slot was rejected twice).
Pipeline: `apps-games/element-forge/scripts/convert-art.ts` (sheet splitting, WebP, PNG sources, report), `scripts/contact-sheet.ts`.
Every status below is `accepted` unless stated. Round = the Codex round whose image was accepted; "rejected" lists what an earlier round got wrong.

| Slot id | Slot | Size | Alpha | Generator | Round | Status | Delivered file |
|---|---|---|---|---|---|---|---|
| `app-icon` | App icon | 1024x1024 | opaque | codex | 2 (r1 rejected: the facet read as a peeling sticker corner, not a crystal) | accepted | `resources/icon.png` (PNG source, 1.5 MB) |
| `icon-foreground` | Adaptive icon foreground | 1024x1024 | transparent | codex | 1 | accepted (scaled to 91% so the tile sits in the 66% safe zone) | `resources/icon-foreground.png` |
| `icon-background` | Adaptive icon background | 1024x1024 | opaque | none (flat colour #1E1B1A drawn by the script, not generated art) | n/a | accepted (flat colour) | `resources/icon-background.png` |
| `splash` | Splash, light | 2732x2732 | opaque | codex | 1 | accepted | `resources/splash.png` (PNG source) |
| `splash-dark` | Splash, dark | 2732x2732 | opaque | codex | 1 | accepted | `resources/splash-dark.png` (PNG source) |
| `key-art` | Key art | 1600x1000 | opaque | codex | 2 (r1 rejected: photoreal painting, did not match the enamel icon) | accepted | `src/art/files/key-art.webp` (73 KB) |
| `board-backdrop` | Board backdrop | 1290x2796 | opaque | codex | 1 | accepted | `src/art/files/board-backdrop.webp` (16 KB) |
| `tile-set` | 12 material objects + catalyst, one transparent WebP each | 256x256 | transparent | codex | sheet A 1, sheets B and C 2 (r1 rejected: stray facet flecks and embers stuck to the objects) | accepted | `src/art/files/tile-<id>.webp`, 10 to 18 KB each (cap 40 KB) |
| `daily-medallion` | Daily medallion | 512x512 | transparent | codex | 1 | accepted | `src/art/files/daily-medallion.webp` (54 KB) |
| `feature-graphic` | Store feature graphic | 1024x500 | opaque | codex | 1 | accepted | `src/art/store/feature-graphic.webp` (not bundled), `resources/store/feature-graphic.jpg` (store upload) |

No slot is a placeholder. The tile sheets were generated as three transparent sprite rows (A: pebble to prism, B: crystal to moonstone, C: sunstone,
forge-heart, catalyst) and split by `scripts/split-sheet.ts` (connected shapes, morphological opening removes specks).
Codex wrote the sheet images into `~/.codex/generated_images/<session>/` but the wrapper could not always print the path (it refused to write `./sheet.png`
and timed out at 300 s); the images were taken from the Codex session folders. Same generator, same prompts (`rounds/*/prompt.txt`).

Wiring: `src/art/slots.ts` bundles `src/art/files/*.webp` (tiles by `tile-<id>.webp`, scenes by name; `feature-graphic` is outside the bundle);
`TileArt` shows the image and falls back to the code drawing on a missing or failing file; `ArtImage` does the same for key art, board backdrop
and daily medallion (render a fallback child). `src/art/art.test.tsx` asserts the 13 tile files, the WebP type and byte caps, and both fallbacks.

Art budget: bundled art 302,040 bytes (13 tiles 159,610 bytes, key art 72,780, backdrop 15,646, medallion 54,004); PNG sources in `resources/` (about 10 MB, never bundled).
Shipped sizes follow the slot sizes of the table (tiles 256 px = about 3x the 84 px board tile). Evidence: `contact-sheet.png`,
`art-report.json` (sha256 of every source and output, generator, round), `accepted-manifest.json`, `shots/board.png` (the real board with the art).
Art motif of the style: a glossy ember-orange tile with a faceted crystal gem.

## Code-drawn art (G2)

| What | Path |
|---|---|
| 12 tile drawings and the catalyst (SVG, 64 box) | `apps-games/element-forge/src/art/drawings.tsx` |
| Slot registry (bundles `src/art/files`, G3) | `apps-games/element-forge/src/art/slots.ts` |
| Tile component with image-then-drawing fallback | `apps-games/element-forge/src/art/TileArt.tsx` |
| Scene image with fallback child | `apps-games/element-forge/src/art/ArtImage.tsx` |
| Palettes (normal, high contrast, colour-blind) | `apps-games/element-forge/src/theme/palette.ts` |

## Fonts and audio

Fonts: system stacks in G2 (decision D26). Audio: synthesised in code (`src/feedback/sfx.ts`), no files and no licences (D25).
If G3 or G5 bundles OFL fonts or CC0 audio: record the source URL, licence and SHA-256 here.

## Evidence

`.agents/resources/2026-12-13/merge-games/element-forge/G2/`: `browser-check.mjs` (the real-browser script), `browser-check-report.json`
(283 checks: overflow, 44 px targets, text contrast, board fit, play, swipe, undo, reload resume, daily one attempt, reduced motion, no external requests) and `shots/`.

`.agents/resources/2026-12-13/merge-games/element-forge/G3/`: art evidence (contact sheet, report, manifest, prompts and logs of every round, `art-shots.mjs`, `shots/`).

`.agents/resources/2026-12-13/merge-games/element-forge/G6/`: Xcode Debug simulator build and unsigned Release archive logs (trimmed), `cap-sync.txt`, test, typecheck and build output, the native project listing, `owner-qa-checklist.md`.

## Native projects (G6)

| What | Path |
|---|---|
| iOS XcodeGen spec (all build settings) | `apps-games/element-forge/ios/App/project.yml` (regenerate with `xcodegen generate` in `ios/App`) |
| iOS Info.plist, entitlements, privacy manifest, Firebase plist template | `apps-games/element-forge/ios/App/App/` |
| iOS AppIcon (1024 px) and Splash (light, dark) | `apps-games/element-forge/ios/App/App/Assets.xcassets/` (from `resources/icon.png`, `splash.png`, `splash-dark.png`) |
| Android project | `apps-games/element-forge/android/` (icons: `mipmap-*`, adaptive foreground and background, splash `drawable-*`) |
| Asset generation | `bun run brand:assets` in `apps-games/element-forge` (`capacitor-assets` then `scripts/optimize-native-art.ts`) |
| Release tests | `apps-games/element-forge/test/release/` |
