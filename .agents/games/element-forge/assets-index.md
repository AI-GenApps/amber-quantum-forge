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

## Art slots

Generated with Codex `image-gen` first, OpenArt (executor-dezi MCP) as the fallback; commands in
`.agents/resources/2026-12-13/merge-games-art-dry-run/README.md`. No text, logos or watermarks; no stock images.
Art motif for prompts: a glossy ember-orange tile with a small crystal facet.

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

## Code-drawn art (G2)

| What | Path |
|---|---|
| 12 tile drawings and the catalyst (SVG, 64 box) | `apps-games/element-forge/src/art/drawings.tsx` |
| Slot registry (bundled files, empty until G5) | `apps-games/element-forge/src/art/slots.ts` |
| Tile component with image-then-drawing fallback | `apps-games/element-forge/src/art/TileArt.tsx` |
| Palettes (normal, high contrast, colour-blind) | `apps-games/element-forge/src/theme/palette.ts` |

## Fonts and audio

Fonts: system stacks in G2 (decision D26). Audio: synthesised in code (`src/feedback/sfx.ts`), no files and no licences (D25).
If G3 or G5 bundles OFL fonts or CC0 audio: record the source URL, licence and SHA-256 here.

## Evidence

`.agents/resources/2026-12-13/merge-games/element-forge/G2/`: `browser-check.mjs` (the real-browser script), `browser-check-report.json`
(283 checks: overflow, 44 px targets, text contrast, board fit, play, swipe, undo, reload resume, daily one attempt, reduced motion, no external requests) and `shots/`.
