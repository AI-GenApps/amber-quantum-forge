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
Art motif for prompts: a glossy violet tile fusing with a smaller tile in a burst.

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

### Slot ids in the app (G2)

The app loads optional art from `apps-games/drop-fuse/src/art/files/<slot>.webp` (Vite glob, `src/art/slots.ts`). A missing file means the code-drawn fallback renders, so art can land in any order.

| App slot file | Store/art slot above | Used by | Fallback |
|---|---|---|---|
| `key-art.webp` | `key-art` | Home hero | a row of code-drawn tier tiles |
| `backdrop.webp` | `board-backdrop` | Home backdrop | the violet gradient |
| `tile-1.webp` to `tile-12.webp` | `tile-set` (one per tier) | Every tile and chip (replaces glyph and number, so a generated tile must carry its own tier cue; the number stays in the aria label) | starburst glyph plus number |
| `icon.webp` | `app-icon` | reserved | none shown |

## Fonts and audio

Fonts: none bundled; the UI uses the system rounded or sans stack (`src/theme/palettes.ts`). Audio: none bundled; every sound effect is synthesised in code (`src/audio/sounds.ts`, `src/audio/synth.ts`), so no source or licence entries are needed. Both stay open for G3 and G5.

## Evidence (G2)

`.agents/resources/2026-12-13/merge-games/drop-fuse/G2/`: screenshots of every screen at 360x640, 390x844, 844x390 (landscape), 768x1024 and 1280x800, high contrast and colour-blind palettes, plus the command logs (`*.log`).
