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
| Owner browser QA checklist | `.agents/resources/2026-12-10/web-games/chess/qa-checklist.md` | 08 |
| Budgets, no-data audit, release README | `.agents/resources/2026-12-10/web-games/chess/08/budgets.json`, `08/no-data-audit.txt`, `08/README.md` | 08 |
| Release tests and dev helper | `apps-games/chess/test/release/`, `apps-games/chess/scripts/no-data-audit.ts`, `apps-games/chess/src/qa/devParams.ts` | 08 |

## Fonts (OFL, bundled woff2 with `OFL.txt`, task 04, replaced in epic 26 M1)

Epic 26 M1 replaced Fraunces with Cinzel (display) and added JetBrains Mono (clocks). Cinzel and
JetBrains Mono are the Latin variable woff2 files of the `@fontsource-variable` 5.2.5 packages (npm, built from
github.com/google/fonts, OFL 1.1), fetched once and committed unchanged; each `OFL.txt` carries the upstream copyright
line and the full licence text. Inter keeps its task 04 subset (source below).

Inter source: github.com/google/fonts at commit `1179807583d55291a13604e30b6affd988d08bb4`, `ofl/inter/Inter[opsz,wght].ttf`, 876,576 bytes, SHA-256 `29160a80ff49ddcab2c97711247e08b1fab27a484a329ce8b813d820dc559031`.

| Family | Role | Shipped file | woff2 size | woff2 SHA-256 | `OFL.txt` SHA-256 | Licence | Status |
|---|---|---|---|---|---|---|---|
| Cinzel | Display (titles, headings, buttons) | `apps-games/chess/public/fonts/cinzel/Cinzel-Variable.woff2` | 25,068 bytes | `0d83a0dd25edb1418866b1e72c9b746cf46b96f4dcb5e30ff46f51c05b065f3d` | `f5a242cf68ad6ebd0603b3359a74c593ca080318a681035be5296ba2c6b04ae6` | SIL OFL 1.1 | done (epic 26 M1) |
| Inter | Body (UI, labels) | `apps-games/chess/public/fonts/inter/Inter-Variable.woff2` | 49,620 bytes | `ba5010a64a5a717473bc203916b9a55d2f8a16365b4f9a54c5dcd94d4828851a` | `5b9321a4298cfeb6b34354164a1c3afc3db114569984c502b9b35d988fd58c57` | SIL OFL 1.1 | done (task 04) |
| JetBrains Mono | Clocks, move list, numerals | `apps-games/chess/public/fonts/jetbrains-mono/JetBrainsMono-Variable.woff2` | 40,404 bytes | `18be452724bfdc236c074ca94a249a7f41a86752c7d04ab258ce9ed5651f6a7e` | `bb1c26eb6fe1839e3759548777c8a35b9495ce4878a4b833b1b63d43ff313a4b` | SIL OFL 1.1 | done (epic 26 M1) |

Each woff2 is at most 120 KB (checked by `test/assets.test.ts`) and all three are preloaded in `index.html`. Chess
figurine glyphs are not font text: the pieces are SVG paths. The credits screen reads
`src/theme/fonts.ts`.

## Art slots (13, task 06)

Status is `shipped` (a reviewed file is in `src/art/files/` and in the bundle) or `placeholder` (the code-drawn fallback is used). After task 08: 0 shipped, 13 placeholder.

| Slot | Shape | Used by | Status | Notes |
|---|---|---|---|---|
| `icon` | square, opaque | Capacitor icon source, store | placeholder | rejected in review (file missing), no master; not in the web bundle. Capacitor icon and splash use the code-drawn badge (task 07) |
| `key-art` | 2:3 | Home | placeholder | rejected in review (file missing), code-drawn fallback |
| `backdrop-studio` | 2:3 | Settings, Statistics, History, About | placeholder | rejected in review (round 2 art fail, later rounds missing), code-drawn fallback |
| `backdrop-parlor` | 2:3 | Play setup, Game | placeholder | not generated, code-drawn fallback |
| `backdrop-library` | 2:3 | Chapters 1 and 2, Puzzles | placeholder | not generated, code-drawn fallback |
| `backdrop-tournament` | 2:3 | Chapters 3 and 4, Daily | placeholder | not generated, code-drawn fallback |
| `portrait-novice` | 3:4 transparent | Pip Marlowe | placeholder | rejected in review (file missing), code-drawn fallback |
| `portrait-club` | 3:4 transparent | Odette Vance | placeholder | not generated, code-drawn fallback |
| `portrait-tactician` | 3:4 transparent | Ravi Okafor | placeholder | not generated, code-drawn fallback |
| `portrait-candidate` | 3:4 transparent | Ingrid Solheim | placeholder | not generated, code-drawn fallback |
| `portrait-master` | 3:4 transparent | Dame Cordelia Hart | placeholder | not generated, code-drawn fallback |
| `daily-medallion` | square transparent | Daily screen | placeholder | not generated, code-drawn fallback |
| `feature-graphic` | 3:2 | store (master only) | placeholder | not generated |

Slots and fallbacks live in `apps-games/chess/src/art/slots.ts`; accepted files drop into
`src/art/files/<slot-id>.webp`. Task 06 result: 0 of 13 slots accepted (art track `style_anchor_failed`; the generator hit quota errors and four review rounds saw no usable file), so every slot ships its code-drawn fallback, `src/art/files/` is empty and art in the bundle is 0 bytes. Home now uses the `key-art` slot; portraits also show in the Game banner and the result sheet. Details and hashes: `.agents/resources/2026-12-10/web-games/chess/06/README.md`. Briefs come from `content-plan.md` section 7.
The board and Staunton pieces are code, not art slots (`src/board/`).

## Audio (CC0 only, task 05)

Sixteen effects and one music loop, mapped one to one to the feedback events in `apps-games/chess/src/feedback/events.ts`
(sound id equals event id). Every file is CC0 1.0. Kenney packs were downloaded from kenney.nl on 2026-12-11 and
the calm loop from opengameart.org (page states `License(s): CC0`). Effects were not trimmed and were converted
with `ffmpeg -ac 1 -ar 44100 -c:a libmp3lame -b:a 64k -map_metadata -1`; the music loop is shipped unmodified. Source
file names, source hashes, licence texts and the same table live in `apps-games/chess/public/audio/LICENCES.md`,
`apps-games/chess/public/audio/LICENSES/` and `apps-games/chess/src/credits/sources.ts`; `test/licences.test.ts`
recomputes every SHA-256 below from disk. Files were chosen from filenames and durations; no listening test was done
(owner browser QA covers it). Budget: audio <= 1.5 MB (total 408,314 bytes), each effect <= 60 KB (largest 16,134
bytes), music <= 1 MB (314,222 bytes).

| Id | File | Pack | Source URL | Licence | SHA-256 | Bytes |
|---|---|---|---|---|---|---|
| `move` | `public/audio/move.mp3` | Kenney Impact Sounds | https://kenney.nl/assets/impact-sounds | CC0 1.0 | `23291aa4d18d6f22362a718833e304ab892e7a978d470a6cdc4d92704866c5a0` | 2,759 |
| `capture` | `public/audio/capture.mp3` | Kenney Impact Sounds | https://kenney.nl/assets/impact-sounds | CC0 1.0 | `f9bde11dfd6b6a2390baeb53966d68e0b47c08bc0daff0d20e7dd6a353645fad` | 3,177 |
| `check` | `public/audio/check.mp3` | Kenney Impact Sounds | https://kenney.nl/assets/impact-sounds | CC0 1.0 | `1246b0903ade6165d687fc3f03443bb7f2a674d98da84b3868dd3cb899e1605b` | 2,759 |
| `castle` | `public/audio/castle.mp3` | Kenney Casino Audio | https://kenney.nl/assets/casino-audio | CC0 1.0 | `0337ca8123009ad99e79b812b5e33e295fffd0076ccce5ca9af6f86d48da8956` | 2,341 |
| `promote` | `public/audio/promote.mp3` | Kenney Interface Sounds | https://kenney.nl/assets/interface-sounds | CC0 1.0 | `d743b71781c9d3ce4251b743edc9e2c4ef9c8473d51fec4dd695dd38ff2b9cea` | 3,177 |
| `select` | `public/audio/select.mp3` | Kenney Interface Sounds | https://kenney.nl/assets/interface-sounds | CC0 1.0 | `888947271ba33d714a3325bc3ef262b2393a88660f79756a9070461cf89ec1e9` | 16,134 |
| `illegal` | `public/audio/illegal.mp3` | Kenney Interface Sounds | https://kenney.nl/assets/interface-sounds | CC0 1.0 | `6fb7bffb0946fe67330c78236fb35dd04ce3b29ca7f7a8ef89fe3dfb862d9b71` | 1,296 |
| `button` | `public/audio/button.mp3` | Kenney UI Audio | https://kenney.nl/assets/ui-audio | CC0 1.0 | `4a51734cec88654698685982640f649d16765b6194398251b1c5e2f960eeb509` | 1,296 |
| `sheet` | `public/audio/sheet.mp3` | Kenney Interface Sounds | https://kenney.nl/assets/interface-sounds | CC0 1.0 | `3949f05b0f4015fe3ebdff2917cecc3d760988ae751692cc38e17cd4725be448` | 1,714 |
| `win` | `public/audio/win.mp3` | Kenney Music Jingles | https://kenney.nl/assets/music-jingles | CC0 1.0 | `b579cd9d8a778f010347137d52e530768fb00b2864650343b6dd2118cd4b4e31` | 7,775 |
| `lose` | `public/audio/lose.mp3` | Kenney Music Jingles | https://kenney.nl/assets/music-jingles | CC0 1.0 | `3ef31a938bc07118d7178d75298dbd41cf1e13a5ae3950cf36d38f51a629c525` | 6,730 |
| `draw` | `public/audio/draw.mp3` | Kenney Music Jingles | https://kenney.nl/assets/music-jingles | CC0 1.0 | `d648c8b117ceec2004c6de1f1543b9cdaf53e66ea79adc7b478e7f4020bee445` | 9,656 |
| `puzzle-solved` | `public/audio/puzzle-solved.mp3` | Kenney Music Jingles | https://kenney.nl/assets/music-jingles | CC0 1.0 | `b2a0f0bc04260dea27f7510ace70c88bfd54e749d98b4a2f97da1dcbb5459ec8` | 12,999 |
| `puzzle-wrong` | `public/audio/puzzle-wrong.mp3` | Kenney Interface Sounds | https://kenney.nl/assets/interface-sounds | CC0 1.0 | `86271e22116e54a18ed6d485f7a5a134708fa582f8ba9e2f5d256122d289ce35` | 4,640 |
| `star` | `public/audio/star.mp3` | Kenney Interface Sounds | https://kenney.nl/assets/interface-sounds | CC0 1.0 | `ba552fb0173fd4dde747872eb8290960f8872464f363c8147d4e61d72b070dcd` | 6,103 |
| `unlock` | `public/audio/unlock.mp3` | Kenney Music Jingles | https://kenney.nl/assets/music-jingles | CC0 1.0 | `ce1f5222baba848f803b858d58a4d5c69965855f5378e752279a8c145017e57d` | 11,536 |
| `calm-loop` | `public/audio/calm-loop.mp3` | OpenGameArt: Calm Loop by wipics | https://opengameart.org/content/calm-loop | CC0 1.0 | `1d7e386c079d4add6b3b1592054846e4977035f26844466e409467c6dc7bdbde` | 314,222 |

Status: done (task 05).

## Evidence

| Task | Path |
|---|---|
| 00 | `.agents/resources/2026-12-10/web-games/chess/00/README.md` |
| 01 to 08 | `.agents/resources/2026-12-10/web-games/chess/<task id>/README.md` |

## Capacitor icon and splash (task 07)

| What | Path | Status |
|---|---|---|
| Brand sources | `apps-games/chess/resources/{icon,icon-foreground,icon-background,splash,splash-dark}.png` | code-drawn fallback (knight badge on walnut `#2A1B12`), no accepted art; re-run with `bun run brand:sources` in `apps-games/chess` |
| Renderer | `apps-games/chess/scripts/render-brand-sources.ts` | done |
| Android icons and splash | `apps-games/chess/android/app/src/main/res/{mipmap-*,drawable*}` | generated by `bun run brand:assets` (`capacitor-assets` 3.0.5) |
| iOS icon and splash | `apps-games/chess/ios/App/App/Assets.xcassets/{AppIcon.appiconset,Splash.imageset}` | generated, 1024 icon without alpha, 3 light and 3 dark splash images |
| Evidence | `.agents/resources/2026-12-10/web-games/chess/07/README.md` | done |

Rejected or skipped for task 07: `icon`, `key-art`, `portrait-novice`, `backdrop-studio` (files missing, `out/` empty). Replace the code-drawn badge when an accepted `icon` exists.
