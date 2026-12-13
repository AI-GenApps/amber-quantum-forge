# Hex Hive — assets and evidence index

## Code and planning

| What | Path | Milestone |
|---|---|---|
| Epic plan and decisions | `tasks/epics/29-merge-games/` | B1 |
| Per-game milestones G1 to G6 | `tasks/epics/29-merge-games/hex-hive/` | B1 |
| App (Preact, Vite, Capacitor) | `apps-games/hex-hive` (`@web-games/hex-hive`) | B1 shell, G2 to G6 |
| Headless rules | `apps-games/hex-hive-core` (`@web-games/hex-hive-core`) | B1 stub, G1 |
| Shared contract and online client | `apps-games/arcade-contract`, `apps-games/arcade-online` | B1, B3 |
| Backend and legal pages | `packages/api/src/games/arcade`, `packages/db/src/schema-arcade.ts`, `apps/web/app/arcade/[game]` | B2 |
| Registry entry | `scripts/games/registry-games.ts` (`hex_hive`) | B1 |
| CI | `.github/workflows/web-games-ci.yml` | B1 |
| Evidence root | `.agents/resources/2026-12-13/merge-games/hex-hive/<milestone>/` | all |

## Art slots

Generated with Codex `image-gen` first, OpenArt (executor-dezi MCP) as the fallback; commands in
`.agents/resources/2026-12-13/merge-games-art-dry-run/README.md`. No text, logos or watermarks; no stock images.
Art motif for prompts: a glossy amber hexagon tile with a tiny bee-wing sparkle.

| Slot id | Slot | Size | Alpha | Status |
|---|---|---|---|---|
| `app-icon` | App icon | 1024x1024 | opaque | planned (G5) |
| `icon-foreground` | Adaptive icon foreground | 1024x1024 | transparent | planned (G5) |
| `splash` | Splash | 2732x2732 | opaque | planned (G5) |
| `key-art` | Key art | 1600x1000 | opaque | planned (G5) |
| `board-backdrop` | Board backdrop | 1290x2796 | opaque | planned (G5) |
| `tile-set` | Tile or piece set (one transparent PNG per tier) | 1024x1024 each | transparent | planned (G5) |
| `daily-medallion` | Daily medallion | 512x512 | transparent | planned (G5) |
| `feature-graphic` | Store feature graphic | 1024x500 | opaque | planned (G5) |

## Art slot mapping in the app (G2)

Drop a generated file into `apps-games/hex-hive/src/art/files/` named `<slot>.webp` or `<slot>.png` and the app uses it; without a file the code-drawn SVG fallback in `src/art/fallbacks.tsx` and `src/board/Tile.tsx` is drawn.

| App slot id | Plan slot | Used by |
|---|---|---|
| `tile-1` to `tile-14` | `tile-set` (one transparent image per tier) | Board tiles, how-to ladder. The tier number is always drawn on top |
| `key-art` | `key-art` | Home screen |
| `board-backdrop` | `board-backdrop` | Behind the game board |
| `daily-medallion` | `daily-medallion` | Daily and onboarding screens |
| `app-icon` | `app-icon` | Boot screen |

## Fonts and audio

G2: system font stacks (no font files, nothing to license). Sounds are synthesised in code (`src/audio/synth.ts`), so no audio assets exist yet; G3 may add CC0 music with source URL, licence and SHA-256 recorded here.

## G2 evidence

`.agents/resources/2026-12-13/merge-games/hex-hive/G2/`: screenshots at 360, 430, landscape 844x390, tablet 820 and desktop 1280 widths, `report.json` (no horizontal overflow, no target under 44px, no console errors, no off-origin requests, swipe/mouse/resume/daily flows) and `capture.mjs` that produced them.
