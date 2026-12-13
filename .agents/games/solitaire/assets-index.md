# Solitaire pack — assets and evidence index

## Code and planning

| What | Path | Milestone |
|---|---|---|
| Epic plan, decisions, scope fence | `tasks/epics/28-web-solitaire/STATUS.md` | M1 |
| Milestone task files | `tasks/epics/28-web-solitaire/` | M1 |
| App (Preact, Vite, Capacitor) | `apps-games/solitaire` (`@web-games/solitaire`) | M1 shell, M3, M5, M6 |
| Headless rules, deals, solver, scoring, daily generator | `apps-games/solitaire-core` (`@web-games/solitaire-core`) | M1 shell, M2 |
| Brand name and tagline (single source) | `apps-games/solitaire/src/brand.ts` | M1 |
| Registry entry | `scripts/games/registry-games.ts` (`solitaire`) | M1 |
| CI | `.github/workflows/web-games-ci.yml` | M1 |
| Backend (routes, service, tables) | `packages/api/src/games/solitaire`, `packages/db/src/schema-solitaire.ts`, `apps/web/app/api/solitaire` | M4 |
| Shared kit | `apps-games/web-kit` (`@web-games/kit`) | epic 18 |
| Evidence root | `.agents/resources/2026-12-13/solitaire/<milestone>/` | all |

## Art slots

Status values: `planned`, `placeholder` (code-drawn only), `generated`, `accepted`, `shipped`.

| Slot | File (when shipped) | Size or format | Status |
|---|---|---|---|
| App icon | `apps-games/solitaire/resources/icon.png` (plus foreground and background) | 1024 PNG | planned |
| Card back: Brass Lattice | `src/art/files/back-brass-lattice.webp` | 360 x 504 WebP | planned |
| Card back: Moth Wing | `src/art/files/back-moth-wing.webp` | 360 x 504 WebP | planned |
| Card back: Tidepool | `src/art/files/back-tidepool.webp` | 360 x 504 WebP | planned |
| Card back: Quilt | `src/art/files/back-quilt.webp` | 360 x 504 WebP | planned |
| Card back: Constellation | `src/art/files/back-constellation.webp` | 360 x 504 WebP | planned |
| Backdrop: Lamplit Teal | `src/art/files/table-lamplit-teal.webp` | 1080 x 1920 WebP | planned |
| Backdrop: Plum Velvet | `src/art/files/table-plum-velvet.webp` | 1080 x 1920 WebP | planned |
| Backdrop: Slate Linen | `src/art/files/table-slate-linen.webp` | 1080 x 1920 WebP | planned |
| Backdrop: Walnut Dusk | `src/art/files/table-walnut-dusk.webp` | 1080 x 1920 WebP | planned |
| Backdrop: Paper Day | `src/art/files/table-paper-day.webp` | 1080 x 1920 WebP | planned |
| Key art | `src/art/files/key-art.webp` | 1080 x 1920 WebP | planned |
| Variant tile: Klondike | `src/art/files/tile-klondike.webp` | 600 x 400 WebP | planned |
| Variant tile: Spider | `src/art/files/tile-spider.webp` | 600 x 400 WebP | planned |
| Variant tile: FreeCell | `src/art/files/tile-freecell.webp` | 600 x 400 WebP | planned |
| Daily medallion | `src/art/files/daily-medallion.webp` | 512 x 512 WebP | planned |
| Store feature graphic | `.agents/resources/2026-12-13/solitaire/art/feature-graphic.png` | 1024 x 500 PNG | planned |

Card faces, pips, court cards, suit glyphs, foundation slots and the win medallion are code-drawn SVG and
are not art slots. Every in-app slot keeps a code-drawn fallback (art-direction.md).

## Fonts (OFL, bundled woff2 with `OFL.txt`)

| Family | Role | Source | Status |
|---|---|---|---|
| Young Serif | Display | `@fontsource/young-serif` or google/fonts `ofl/youngserif`, committed unchanged | planned (M3) |
| Figtree | Body, UI, card indices | `@fontsource-variable/figtree` or google/fonts `ofl/figtree` | planned (M3) |

Source URL, commit or package version, file size and SHA-256 are recorded here when each file is added.

## Audio (CC0 only)

Source URL, licence and SHA-256 per file are recorded here by M3. No synthesized audio is labelled CC0.

## Evidence

| What | Path |
|---|---|
| M1 check logs (typecheck, tests, build, install) | `.agents/resources/2026-12-13/solitaire/M1/` |
