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

Per-theme fonts (T-7) added Fraunces (again), Space Grotesk, Newsreader (upright and italic) and IBM Plex Mono: the Latin woff2 files of the `@fontsource-variable` 5.2.5 packages (Fraunces, Space Grotesk, Newsreader) and `@fontsource/ibm-plex-mono` 5.3.2 (static 400 and 600), fetched once and committed unchanged. Their `OFL.txt` files are the upstream ones from github.com/google/fonts at commit `97b86ff6f36da243cc5de16185f9e82eebec2970` (`ofl/fraunces`, `ofl/spacegrotesk`, `ofl/newsreader`, `ofl/ibmplexmono`).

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
| Fraunces | Tournament Hall display | `apps-games/chess/public/fonts/fraunces/Fraunces-Variable.woff2` | 36,620 bytes | `7f9d191d999336d3b9790afa72e1358e50a13b06d4f289341e92a311967a80f9` | `bdf4c22802eaf804f998195871c6b8938aac2ac14b2d78a8bd66a6f1eced833b` | SIL OFL 1.1 | done (per-theme fonts, T-7) |
| Space Grotesk | Midnight Arena display and body | `apps-games/chess/public/fonts/space-grotesk/SpaceGrotesk-Variable.woff2` | 22,284 bytes | `7d707172ce856c4ce5413ba9adb35483106a2f1ad9b4fdd285f3b1540cb4f7e4` | `564ce565c371c5e5bbf286006565a7c9aa55a9f56e7ca58d56e05d649dd61a72` | SIL OFL 1.1 | done (per-theme fonts, T-7) |
| Newsreader | Paper Edition display (upright) | `apps-games/chess/public/fonts/newsreader/Newsreader-Variable.woff2` | 57,396 bytes | `1d90689c09f33ebf0b19f294047d9a21767bb3d505012eb75d88e303ac94c8ef` | `fdfad38143ec470553cae82a1e45320bdd1b9ec70415d37bd0171051d8a4ded8` | SIL OFL 1.1 | done (per-theme fonts, T-7) |
| Newsreader Italic | Paper Edition headings and buttons (italic) | `apps-games/chess/public/fonts/newsreader/Newsreader-Italic-Variable.woff2` | 63,804 bytes | `5d972c6c3a15ac6277836b16fdfe8210bf07ab4b3a88d3c1b50069ff82cc3f14` | `fdfad38143ec470553cae82a1e45320bdd1b9ec70415d37bd0171051d8a4ded8` | SIL OFL 1.1 | done (per-theme fonts, T-7) |
| IBM Plex Mono 400 | Paper Edition clocks, move list | `apps-games/chess/public/fonts/ibm-plex-mono/IBMPlexMono-Regular.woff2` | 14,648 bytes | `7ced53420784c93cecccb7c27237594f0e41e5a7990581565f0aef8eda9e9d2f` | `7e6b2818edbd8f6a01ae80641cc8f16a51080d08fb4e532be3a0b6f74adb07da` | SIL OFL 1.1 | done (per-theme fonts, T-7) |
| IBM Plex Mono 600 | Paper Edition clocks (bold) | `apps-games/chess/public/fonts/ibm-plex-mono/IBMPlexMono-SemiBold.woff2` | 15,588 bytes | `cecb8f0bc58b996a828bc0a23e2814e4acec33f0f531adf565c0248e242061e1` | `7e6b2818edbd8f6a01ae80641cc8f16a51080d08fb4e532be3a0b6f74adb07da` | SIL OFL 1.1 | done (per-theme fonts, T-7) |

Each woff2 is at most 120 KB (checked by `test/assets.test.ts`). Each app theme has its own faces (Shatranj: Cinzel, Inter, JetBrains Mono; Tournament Hall: Fraunces, Inter, JetBrains Mono; Midnight Arena: Space Grotesk, JetBrains Mono; Paper Edition: Newsreader with its italic, Inter, IBM Plex Mono 400 and 600). Nothing is preloaded in `index.html`: boot loads the saved theme's faces and picking a theme loads that theme's faces (`src/theme/fontLoader.ts`). Chess
figurine glyphs are not font text: the pieces are SVG paths. The credits screen reads
`src/theme/fonts.ts`.

## Art slots (13, accepted in epic 26 M6)

Status is `shipped` (a reviewed file is in `src/art/files/` and in the bundle), `master` (accepted, but a launcher or store
master kept outside the web bundle) or `placeholder` (the code-drawn fallback is used). After epic 26 M6: 11 shipped, 2 master,
0 placeholder. All 13 files were generated by the art track (Codex subagent, gpt-6.2-sol, medium, two rounds), reviewed and
accepted on 2026-12-11; round 1 of the key art (skewed board) was rejected and redone. The files are the accepted WebP
renderings (retina sizes: backdrops and key art 720x1080, portraits 480x640 RGBA, medallion 240x240 RGBA), copied unchanged; the
slot sizes in `src/art/slots.ts` are the CSS display sizes. Portraits and medallion were keyed from a magenta source with
despill; the art bible forbids letters, logos and watermarks in the files.

| Slot | Shape | Used by | Status | Notes |
|---|---|---|---|---|
| `icon` | square, opaque | Capacitor icon source, store | master | ivory knight on a jade disc with saffron ring on an indigo lattice; 1024x1024 PNG at `apps-games/chess/resources/icon.png` (adaptive foreground, background and splash derive from it, `bun run brand:sources`); 512 px store copy in the M6 evidence `store-art/`; not in the web bundle |
| `key-art` | 2:3 | Home | shipped | `src/art/files/key-art.webp`, 720x1080; board and pieces sit at 52 to 72 percent of the height, title band calm |
| `backdrop-studio` | 2:3 | Settings, Statistics, History, About | shipped | `src/art/files/backdrop-studio.webp`, 720x1080; calm indigo majlis, lamp niche in the top band |
| `backdrop-parlor` | 2:3 | Play setup, Game | shipped | `src/art/files/backdrop-parlor.webp`, 720x1080; jade felt plane with a jharokha window in the top band |
| `backdrop-library` | 2:3 | Chapters 1 and 2, Puzzles | shipped | `src/art/files/backdrop-library.webp`, 720x1080; shelves, arched window, lantern in the top band |
| `backdrop-tournament` | 2:3 | Chapters 3 and 4, Daily | shipped | `src/art/files/backdrop-tournament.webp`, 720x1080; cool arched windows in the top band, dark carpet below |
| `portrait-novice` | 3:4 transparent | Pip Marlowe | shipped | `src/art/files/portrait-novice.webp`, 480x640 RGBA; saffron scarf, ivory flat cap |
| `portrait-club` | 3:4 transparent | Odette Vance | shipped | `src/art/files/portrait-club.webp`, 480x640 RGBA; jade cardigan, glasses on a gold chain |
| `portrait-tactician` | 3:4 transparent | Ravi Okafor | shipped | `src/art/files/portrait-tactician.webp`, 480x640 RGBA; indigo waistcoat, pen behind the ear |
| `portrait-candidate` | 3:4 transparent | Ingrid Solheim | shipped | `src/art/files/portrait-candidate.webp`, 480x640 RGBA; lavender cable-knit jumper |
| `portrait-master` | 3:4 transparent | Dame Cordelia Hart | shipped | `src/art/files/portrait-master.webp`, 480x640 RGBA; indigo gold-embroidered jacket, pearl and gold hair ornament |
| `daily-medallion` | square transparent | Daily screen | shipped | `src/art/files/daily-medallion.webp`, 240x240 RGBA; gold lattice coin, jade plate, ivory pawn |
| `feature-graphic` | 3:2 | store (master only) | master | 1536x1024 WebP master and the 1024x500 PNG store crop under `.agents/resources/2026-12-11/chess-release/M6/store-art/`; not in the web bundle |

Slots and fallbacks live in `apps-games/chess/src/art/slots.ts`; accepted bundle files sit in `src/art/files/<slot-id>.webp`.
No slot is a placeholder any more, but every in-app slot keeps its code-drawn fallback, which is used if a file is missing or fails
to load. Art in the bundle: 11 files, 422,110 bytes (budget 8 MB). Epic 25 history (0 of 13 accepted, art track `style_anchor_failed`) is
in `.agents/resources/2026-12-10/web-games/chess/06/README.md`. Briefs come from `content-plan.md` section 7. Art-track source files:
`aqf-art-inbox/chess/r2/accepted/` (outside the repo) with its `manifest.json`.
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
| Epic 26 M6 (art integration, bundle budget, store art, screens) | `.agents/resources/2026-12-11/chess-release/M6/README.md` (`budgets.json`, `screens/`, `store-art/`) |

## Capacitor icon and splash (task 07, regenerated in epic 26 M6)

| What | Path | Status |
|---|---|---|
| Brand sources | `apps-games/chess/resources/{icon,icon-foreground,icon-background,splash,splash-dark}.png` | from the accepted `icon`: `icon.png` is the master, the others are derived (disc cut out for the adaptive foreground at 66 percent, flat indigo `#17153A` background, disc at 900 px on indigo for the splash); re-run with `bun run brand:sources` in `apps-games/chess` |
| Renderer | `apps-games/chess/scripts/render-brand-sources.ts` | done |
| Android icons and splash | `apps-games/chess/android/app/src/main/res/{mipmap-*,drawable*}` | regenerated by `bun run brand:assets` (`capacitor-assets` 3.0.5); launch theme, status bar and adaptive background now indigo `#17153A` (were walnut `#2A1B12`) |
| iOS icon and splash | `apps-games/chess/ios/App/App/Assets.xcassets/{AppIcon.appiconset,Splash.imageset}` | regenerated, 1024 icon without alpha, 3 light and 3 dark splash images |
| Sync | `bun run cap:sync` in `apps-games/chess` | done in M6 (web build copied, six plugins found for Android and iOS) |
| Evidence | `.agents/resources/2026-12-10/web-games/chess/07/README.md`, `.agents/resources/2026-12-11/chess-release/M6/` | done |

The code-drawn knight badge on walnut (epic 25) is gone from the icon and splash; the in-app fallback artwork in `src/art/fallbacks.tsx` stays.
