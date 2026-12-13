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

Generated with Codex `image-gen` first, OpenArt (executor-dezi MCP) as the fallback; commands in
`.agents/resources/2026-12-13/merge-games-art-dry-run/README.md`. No text, logos or watermarks; no stock images.
Art motif for prompts: a glossy green tile on a forest trail with a thin ice crack.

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
