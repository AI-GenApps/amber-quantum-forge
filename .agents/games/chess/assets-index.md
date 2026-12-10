# Chess — assets and evidence index

## Code and planning

| What | Path | Task |
|---|---|---|
| Epic plan, decisions, scope fence | `tasks/epics/25-web-chess/STATUS.md` | 00 |
| Task files 01 to 08 | `tasks/epics/25-web-chess/` | 00 |
| App (Preact, Vite, Capacitor) | `apps-games/chess` (`@web-games/chess`) | 00 (shell), 04 (screens, board, tokens), 05 to 07 |
| Headless rules, AI, content data, progression | `apps-games/chess-core` (`@web-games/chess-core`) | 00 (shell), 01 to 03 |
| Registry entry | `scripts/games/registry-games.ts` (`chess`) | 00 |
| CI | `.github/workflows/web-games-ci.yml` | 00 |
| Shared kit | `apps-games/web-kit` (`@web-games/kit`), docs `.agents/games/web-games-kit/` | epic 18 |
| Evidence root | `.agents/resources/2026-12-10/web-games/chess/` | all |
| Owner browser QA checklist | `.agents/resources/2026-12-10/web-games/chess/qa-checklist.md` | 08 (planned) |

## Fonts (OFL, bundled woff2 with `OFL.txt`, task 04)

Source: github.com/google/fonts at commit `1179807583d55291a13604e30b6affd988d08bb4` (main head, 2026-12-07T22:30:05Z).

| Role | Family | Source file (variable TTF) | Source size | Source SHA-256 |
|---|---|---|---|---|
| Display (title, headings, numerals) | Fraunces | `ofl/fraunces/Fraunces[SOFT,WONK,opsz,wght].ttf` | 360,440 bytes | `177ff6c0f14e5550a3c624247cd1189611d4eb65d000b14944c63d967958abbb` |
| Body (UI, move list, labels) | Inter | `ofl/inter/Inter[opsz,wght].ttf` | 876,576 bytes | `29160a80ff49ddcab2c97711247e08b1fab27a484a329ce8b813d820dc559031` |

| Family | Shipped file | woff2 size | woff2 SHA-256 | `OFL.txt` SHA-256 | Licence | Status |
|---|---|---|---|---|---|---|
| Fraunces | `apps-games/chess/public/fonts/fraunces/Fraunces-Variable.woff2` | 109,928 bytes | `3ee3ab215a85ff23ebc0fa3959655dbae430a5867e65466e9b5cfeb674a65109` | `bdf4c22802eaf804f998195871c6b8938aac2ac14b2d78a8bd66a6f1eced833b` | SIL OFL 1.1 | done (task 04) |
| Inter | `apps-games/chess/public/fonts/inter/Inter-Variable.woff2` | 49,620 bytes | `ba5010a64a5a717473bc203916b9a55d2f8a16365b4f9a54c5dcd94d4828851a` | `5b9321a4298cfeb6b34354164a1c3afc3db114569984c502b9b35d988fd58c57` | SIL OFL 1.1 | done (task 04) |

Tooling: fonttools 4.61.1 with brotli. Command (same for both, Latin subset, variable axes kept):

```
pyftsubset <source>.ttf --unicodes="U+0020-007E,U+00A0-00FF,U+2013,U+2014,U+2018,U+2019,U+201C,U+201D,U+2022,U+2026,U+2212,U+00D7,U+2192,U+2190" --flavor=woff2 --layout-features='kern,liga,lnum,onum,tnum,pnum' --output-file=<name>.woff2
```

Each woff2 is at most 120 KB (checked by `test/assets.test.ts`) and both are preloaded in `index.html`. Chess
figurine glyphs are not font text: the pieces are SVG paths. The credits screen reads
`src/theme/fonts.ts`.

## Art slots (13, task 06)

| Slot | Shape | Used by | Status |
|---|---|---|---|
| `icon` | square, opaque | Capacitor icon source, store | planned (kept as master, not in the web bundle) |
| `key-art` | 2:3 | Home | planned, code-drawn fallback |
| `backdrop-studio` | 2:3 | Home, Settings, Statistics | planned, code-drawn fallback |
| `backdrop-parlor` | 2:3 | Play setup, Game | planned, code-drawn fallback |
| `backdrop-library` | 2:3 | Chapters 1 and 2, Puzzles | planned, code-drawn fallback |
| `backdrop-tournament` | 2:3 | Chapters 3 and 4, Daily | planned, code-drawn fallback |
| `portrait-novice` | 3:4 transparent | Pip Marlowe | planned, code-drawn fallback |
| `portrait-club` | 3:4 transparent | Odette Vance | planned, code-drawn fallback |
| `portrait-tactician` | 3:4 transparent | Ravi Okafor | planned, code-drawn fallback |
| `portrait-candidate` | 3:4 transparent | Ingrid Solheim | planned, code-drawn fallback |
| `portrait-master` | 3:4 transparent | Dame Cordelia Hart | planned, code-drawn fallback |
| `daily-medallion` | square transparent | Daily screen | planned, code-drawn fallback |
| `feature-graphic` | 3:2 | store (master only) | planned |

Slots and fallbacks live in `apps-games/chess/src/art/slots.ts`; accepted files drop into
`src/art/files/<slot-id>.webp`. The art inbox is read in task 06; briefs come from `content-plan.md` section 7.
The board and Staunton pieces are code, not art slots (`src/board/`).

## Audio (CC0 only, task 05)

Effects and one music loop per `content-plan.md` section 8. Each file is recorded here with its source
URL, licence (CC0) and SHA-256. Status: planned (task 05). Budget: audio <= 1.5 MB (effects <= 60 KB
each, music <= 1 MB).

## Evidence

| Task | Path |
|---|---|
| 00 | `.agents/resources/2026-12-10/web-games/chess/00/README.md` |
| 01 to 08 | `.agents/resources/2026-12-10/web-games/chess/<task id>/README.md` |
