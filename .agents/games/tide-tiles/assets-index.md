# Tide Tiles — assets and evidence index

## Code and planning

| What | Path | Milestone |
|---|---|---|
| Epic plan and decisions | `tasks/epics/29-merge-games/` | B1 |
| Per-game milestones G1 to G6 | `tasks/epics/29-merge-games/tide-tiles/` | B1 |
| App (Preact, Vite, Capacitor) | `apps-games/tide-tiles` (`@web-games/tide-tiles`) | B1 shell, G2 to G6 |
| Headless rules | `apps-games/tide-tiles-core` (`@web-games/tide-tiles-core`) | B1 stub, G1 |
| Shared contract and online client | `apps-games/arcade-contract`, `apps-games/arcade-online` | B1, B3 |
| Backend and legal pages | `packages/api/src/games/arcade`, `packages/db/src/schema-arcade.ts`, `apps/web/app/arcade/[game]` | B2 |
| Registry entry | `scripts/games/registry-games.ts` (`tide_tiles`) | B1 |
| CI | `.github/workflows/web-games-ci.yml` | B1 |
| Evidence root | `.agents/resources/2026-12-13/merge-games/tide-tiles/<milestone>/` | all |

## Art slots

Art direction and strict rubric: `.agents/resources/2026-12-13/merge-games/tide-tiles/G3/generation/art-bible.md` (working copy
`/Users/ashutosh/Dev/W3DevMobile/aqf-art-inbox/merge-games/tide-tiles/art-bible.md`: "tidepool lacquer", moonlit teal and coral, glossy rounded
tiles with a small scalloped foam crest). Generated with Codex `image-gen` first (all slots were accepted from Codex; OpenArt was never needed);
commands in `.agents/resources/2026-12-13/merge-games-art-dry-run/README.md`. No text, logos or watermarks; no stock images. Prompts, logs and
previews of every round: `.agents/resources/2026-12-13/merge-games/tide-tiles/G3/generation/`; full-size round folders:
`/Users/ashutosh/Dev/W3DevMobile/aqf-art-inbox/merge-games/tide-tiles/{r1,r2}/`, accepted copies in `.../accepted/` with `manifest.json`.
Conversion: `bun apps-games/tide-tiles/scripts/convert-art.ts` (sharp; Codex output sizes are 1254 px at most, so splash and the board backdrop are
upscaled; they are smooth, low-detail art), contact sheets: `bun apps-games/tide-tiles/scripts/contact-sheet.ts`.

| Slot id | Slot | Generator | Round | Size | Alpha | Shipped file | Bytes | Status |
|---|---|---|---|---|---|---|---|---|
| `app-icon` | App icon | codex | 2 | 1024x1024 | opaque | `resources/icon.png` | 347 KB | accepted |
| `icon-background` | Adaptive icon background | none (solid `#0F4256`, made by the convert script) | n/a | 1024x1024 | opaque | `resources/icon-background.png` | tiny | config colour, not generated art |
| `icon-foreground` | Adaptive icon foreground | codex | 1 | 1024x1024 | transparent | `resources/icon-foreground.png` | 146 KB | accepted |
| `splash` | Splash, light | codex | 1 | 2732x2732 | opaque | `resources/splash.png` | 1.3 MB | accepted |
| `splash-dark` | Splash, dark | codex | 1 | 2732x2732 | opaque | `resources/splash-dark.png` | 1.5 MB | accepted |
| `key-art` | Key art | codex | 1 | 1600x1000 | opaque | `resources/key-art.webp`, `src/art/files/key-art.webp` (640x400) | 162 KB, 30 KB | accepted |
| `board-backdrop` | Board backdrop | codex | 1 | 1290x2796 | opaque | `resources/board-backdrop.webp`, `src/art/files/backdrop.webp` (860x1864) | 19 KB, 7 KB | accepted |
| `tile-set` | One tile per tier (`tile-1` to `tile-15`) | codex | tiers 1-5 round 2, 6-15 round 1 | 192x192 each | transparent | `src/art/files/tile-<n>.webp` | 5 to 10 KB each (cap 40 KB) | accepted (15 of 15) |
| `daily-medallion` | Daily medallion | codex | 2 | 512x512 | transparent | `resources/daily-medallion.png`, `src/art/files/daily-medallion.webp` (168x168) | 68 KB, 8 KB | accepted |
| `feature-graphic` | Store feature graphic | codex | 1 | 1024x500 | opaque | `resources/feature-graphic.png` | 180 KB | accepted |

Rejections (reason, then what changed):

- `app-icon` round 1: tile was blobby and uneven, the wave read as a whipped-cream comma, a moon crowded the corner. Round 2 asked for a clean symmetric tile, no moon, a sculpted wave: accepted.
- `daily-medallion` round 1: egg-shaped coin with a crest sticking out of the rim and stray red specks in the alpha. Round 2 asked for a true circle with nothing outside it: accepted. A parallel second round-2 request hung until the 420 s timeout and was discarded.
- `tiles-a` (tiers 1-5) round 1: a foam wave line along the bottom of every tile (the other 10 tiles have none) and the clam looked like the scallop of tier 6. Round 2 candidate 1 repeated the wave lines (rejected); candidate 2 had clean faces and a smooth round clam: accepted.
- `icon-foreground`, tile sheets b and c, splashes, key art, backdrop, feature graphic: accepted in round 1.
- Codex notes: asking Codex to "save a PNG at ./name.png" fails in its read-only sandbox, but its built-in image tool still produced the transparent PNG in `~/.codex/generated_images/<session>/` (real alpha, verified); the wrapper then printed the missing path, so those images were recovered by session id. Transparent runs often keep looping after the image exists; the leftover processes were killed.
- Post-processing (the only edits to generated pixels): resize and centre crop to the slot size; tile sheets are cut into 15 images by connected alpha shapes; stray alpha specks (components below 5 percent of the artwork, 1 to 2 pixels each, in tile sheet b) are cleared. Nothing is repainted.

Tile subjects, tier by tier (the art matches the existing `tile.<n>` names): pebble, twin pebbles, pebble trio, spiral shell, clam, scallop, starfish,
sand dollar, conch, nautilus, coral branch, pearl shell, anemone, wave crown, tide pearl. Each is a full rounded tile (rim, highlight, tier colour)
that fills its image edge to edge with transparent corners, so it sits exactly inside the 12 px rounded tile body and reads in every palette.

## Fonts and audio

Fonts: G2 uses the system font stack (rounded where the device has it), nothing is bundled or downloaded. If G5 bundles an OFL font, record it here with its `OFL.txt`.
Audio: G2 synthesizes its 11 cues with WebAudio (`src/feedback/synth.ts`), no files. If G3 adds CC0 audio, record source URL, licence and SHA-256 here.

## In-app art slots (G2)

Drop a finished file at `apps-games/tide-tiles/src/art/files/<slot id>.webp` (also `.png` or `.jpg`) and rebuild; no code change is needed.
Until then each slot draws its code fallback (`src/art/glyphs.tsx`, `src/art/Scenes.tsx`).

| In-app slot id | Used by | Code-drawn fallback | Status |
|---|---|---|---|
| `tile-1` to `tile-15` | Each tile on the board (`TileView`); screens that draw `Glyph` directly keep the glyph | Two-tone glyph per tier | art bundled (accepted) |
| `key-art` | Home hero | Four glyph tiles | art bundled (accepted) |
| `backdrop` | Home background | Layered waves | art bundled (accepted) |
| `daily-medallion` | Daily screen | Tide pearl glyph | art bundled (accepted) |

## G2 evidence

`.agents/resources/2026-12-13/merge-games/tide-tiles/G2/`: `screens/` (every screen at 360x640, 360x780, 430x932, 812x375 landscape, 768x1024, 1280x800), `play/` (merge animation, risen tide, resumed run, game over), `layout-audit.json`, `play-audit.json`.

## Native projects and release (G6)

| What | Path | Notes |
|---|---|---|
| iOS project spec (XcodeGen) | `apps-games/tide-tiles/ios/App/project.yml` | `bun run ios:project`; bundle id, team, version, entitlements, signing live here |
| iOS sources | `ios/App/App/` (`Info.plist`, `App.entitlements`, `PrivacyInfo.xcprivacy`, `GoogleService-Info.plist.template`, storyboards, `Assets.xcassets`) | real `GoogleService-Info.plist` is gitignored |
| Android project | `apps-games/tide-tiles/android/` | `google-services.json` gitignored; needs JDK 21 to build |
| Icons and splash | generated by `bun run brand:assets` from `resources/` (`scripts/shrink-splash.ts` compresses the splash) | |
| Store copy | `.agents/games/tide-tiles/store-listing.md` | asserted by `apps-games/tide-tiles/test/release/storeListing.test.ts` |
| Release tests | `apps-games/tide-tiles/test/release/` | store listing, native project identity and secrets |
| Evidence | `.agents/resources/2026-12-13/merge-games/tide-tiles/G6/` | build logs, archive info, owner QA checklist |
