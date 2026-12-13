# Drop & Fuse — assets and evidence index

## Code and planning

| What | Path | Milestone |
|---|---|---|
| Epic plan and decisions | `tasks/epics/29-merge-games/` | B1 |
| Per-game milestones G1 to G6 | `tasks/epics/29-merge-games/drop-fuse/` | B1 |
| App (Preact, Vite, Capacitor) | `apps-games/drop-fuse` (`@web-games/drop-fuse`) | B1 shell, G2 to G6 |
| Headless rules | `apps-games/drop-fuse-core` (`@web-games/drop-fuse-core`) | B1 stub, G1 |
| Shared contract and online client | `apps-games/arcade-contract`, `apps-games/arcade-online` | B1, B3 |
| Backend and legal pages | `packages/api/src/games/arcade`, `packages/db/src/schema-arcade.ts`, `apps/web/app/arcade/[game]` | B2 |
| Registry entry | `scripts/games/registry-games.ts` (`drop_fuse`) | B1 |
| CI | `.github/workflows/web-games-ci.yml` | B1 |
| Evidence root | `.agents/resources/2026-12-13/merge-games/drop-fuse/<milestone>/` | all |

## Art slots

Generated with Codex `image-gen` first, OpenArt (executor-dezi MCP) as the fallback; commands in
`.agents/resources/2026-12-13/merge-games-art-dry-run/README.md`. No text, logos or watermarks; no stock images.
Art direction and review rubric: [`art-bible.md`](art-bible.md) ("ember glass": glossy lacquered-glass tiles with a glowing
starburst core on a midnight-plum ground, fuse seam ring and ember dots). Motif for prompts: a glossy violet tile fusing
with a smaller tile in a burst.

Status after milestone G3 (2026-12-13). Generator is `codex` for every file; OpenArt was not needed (and the executor-dezi
MCP was not connected). Round = the Codex round that was accepted (rejected rounds are in the evidence `rejected/` folder).

| Slot id | Slot | Size | Alpha | Generator | Round | Status | Shipped file |
|---|---|---|---|---|---|---|---|
| `app-icon` | App icon | 1024x1024 | opaque | codex | 1 | accepted | `apps-games/drop-fuse/resources/icon.png` (and `src/art/files/icon.webp`, 256) |
| `icon-foreground` | Adaptive icon foreground | 1024x1024 | transparent | codex | 2 | accepted | `resources/icon-foreground.png` (subject scaled to the 60% safe zone) |
| (code-drawn) | Adaptive icon background | 1024x1024 | opaque | none, flat `#1F1236` | n/a | code-drawn (not generated art) | `resources/icon-background.png` |
| `splash` | Splash, light | 2732x2732 | opaque | codex | 1 | accepted | `resources/splash.png` |
| `splash-dark` | Splash, dark | 2732x2732 | opaque | codex | 1 | accepted | `resources/splash-dark.png` |
| `key-art` | Key art | 1600x1000 | opaque | codex | 2 | accepted | `src/art/files/key-art.webp` |
| `board-backdrop` | Board backdrop | 1290x2796 | opaque | codex | 1 | accepted | `src/art/files/backdrop.webp` |
| `tile-set` | Tile set, one per tier (tiers 1 to 12, one generated sheet sliced into 12) | 128x128 each (master about 295 px) | transparent corners | codex | 1 | accepted as art, held back from the bundle (not wired; tiles keep the code-drawn face) | `src/art/files/tile-1.webp` to `tile-12.webp` (kept on disk, excluded by the glob in `src/art/slots.ts`) |
| `daily-medallion` | Daily medallion | 512x512 | transparent | codex | 3 | accepted | `src/art/files/daily-medallion.webp` |
| `feature-graphic` | Store feature graphic | 1024x500 | opaque | codex | 1 | accepted | `resources/store/feature-graphic.png` (store upload) and `.webp` |

Files: WebP q82 under `src/art/files/` (tiles at most 40 KB, others at most 400 KB; bundled total about 147 KB), PNG sources under
`resources/`. Masters (WebP q90, original size), prompts, rejected candidates, the manifest, `report.json` (sizes, caps, alpha
checks) and the contact sheet are in `.agents/resources/2026-12-13/merge-games/drop-fuse/G3/`. Regenerate the files with
`bun scripts/convert-art.ts` from `apps-games/drop-fuse` (reads the accepted inbox) and the sheet with `bun scripts/contact-sheet.ts`.

Known limits: the splash and the backdrop are upscaled from the 1254 / 852 px generations (both are low-detail gradients).
The tier cue of a generated tile is its burst (more rays, rings and brighter colour per tier) and the 12 colours of the app palette;
it has no number, so shipping it as a replacement face made tiers hard to read and bypassed the high-contrast and colour-blind palettes (G3 review, fix round 1). The tile art is therefore held back (`TILE_ART_SHIPPED = false` in `src/art/slots.ts`): tiles keep the code-drawn, numbered, palette-aware face. To ship it, `Tile.tsx` must draw `df-tile-num` over the art and skip the art when the high-contrast or colour-blind palette is active, then the `!./files/tile-*.webp` glob pattern is removed.

### Slot ids in the app (G2)

The app loads optional art from `apps-games/drop-fuse/src/art/files/<slot>.webp` (Vite glob, `src/art/slots.ts`). A missing file means the code-drawn fallback renders, so art can land in any order.

| App slot file | Store/art slot above | Used by | Fallback |
|---|---|---|---|
| `key-art.webp` | `key-art` | Home hero | a row of code-drawn tier tiles |
| `backdrop.webp` | `board-backdrop` | Home backdrop | the violet gradient |
| `tile-1.webp` to `tile-12.webp` | `tile-set` (one per tier) | Held back, not bundled. When enabled it would replace the glyph and number on every tile and chip, which needs the number overlay and the palette skip first | starburst glyph plus number (the shipped face) |
| `icon.webp` | `app-icon` | reserved | none shown |
| `daily-medallion.webp` | `daily-medallion` | reserved for the Daily card (not wired yet) | none shown |

## Fonts and audio

Fonts: none bundled; the UI uses the system rounded or sans stack (`src/theme/palettes.ts`). Audio: none bundled; every sound effect is synthesised in code (`src/audio/sounds.ts`, `src/audio/synth.ts`), so no source or licence entries are needed. Both stay open for G3 and G5.

## Evidence (G2)

`.agents/resources/2026-12-13/merge-games/drop-fuse/G2/`: screenshots of every screen at 360x640, 390x844, 844x390 (landscape), 768x1024 and 1280x800, high contrast and colour-blind palettes, plus the command logs (`*.log`).
