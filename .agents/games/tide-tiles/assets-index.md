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

Generated with Codex `image-gen` first, OpenArt (executor-dezi MCP) as the fallback; commands in
`.agents/resources/2026-12-13/merge-games-art-dry-run/README.md`. No text, logos or watermarks; no stock images.
Art motif for prompts: a glossy rounded tile with a small foam crest (see the art dry run: teal and coral).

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

## Fonts and audio

Fonts: G2 uses the system font stack (rounded where the device has it), nothing is bundled or downloaded. If G5 bundles an OFL font, record it here with its `OFL.txt`.
Audio: G2 synthesizes its 11 cues with WebAudio (`src/feedback/synth.ts`), no files. If G3 adds CC0 audio, record source URL, licence and SHA-256 here.

## In-app art slots (G2)

Drop a finished file at `apps-games/tide-tiles/src/art/files/<slot id>.webp` (also `.png` or `.jpg`) and rebuild; no code change is needed.
Until then each slot draws its code fallback (`src/art/glyphs.tsx`, `src/art/Scenes.tsx`).

| In-app slot id | Used by | Code-drawn fallback | Status |
|---|---|---|---|
| `tile-1` to `tile-15` | Each tile, the ladder in How to play, the result sheet | Two-tone glyph per tier | fallback only |
| `key-art` | Home hero | Four glyph tiles | fallback only |
| `backdrop` | Home background | Layered waves | fallback only |
| `daily-medallion` | Daily screen | Tide pearl glyph | fallback only |

## G2 evidence

`.agents/resources/2026-12-13/merge-games/tide-tiles/G2/`: `screens/` (every screen at 360x640, 360x780, 430x932, 812x375 landscape, 768x1024, 1280x800), `play/` (merge animation, risen tide, resumed run, game over), `layout-audit.json`, `play-audit.json`.
