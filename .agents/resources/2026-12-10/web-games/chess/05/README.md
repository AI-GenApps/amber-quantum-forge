# Task 05 evidence: CC0 audio, haptics, motion, onboarding and how to play

Headless only. No browser, Playwright, device, emulator, listening test or app screenshot was used. Every check is
Vitest (happy-dom), `tsc`, `vite build` and Biome.

## Audio sources (all CC0 1.0)

Retrieved 2026-12-11. Kenney packs came from the free download link behind each kenney.nl asset page ("Continue
without donating"); the loop came from its OpenGameArt page, which states `License(s): CC0`, and its SHA-256 equals
the Lantern Loops copy of the same file. The throwaway downloads lived under
`/Users/ashutosh/Dev/W3DevMobile/aqf-wt/scratch/chess/` and were deleted afterwards.

| Id | Pack (source URL) | Original file in the pack | Bytes |
|---|---|---|---|
| `move` | Kenney Impact Sounds (https://kenney.nl/assets/impact-sounds) | `Audio/impactWood_light_000.ogg` | 2,759 |
| `capture` | Kenney Impact Sounds | `Audio/impactWood_medium_002.ogg` | 3,177 |
| `check` | Kenney Impact Sounds | `Audio/impactMetal_medium_000.ogg` | 2,759 |
| `castle` | Kenney Casino Audio (https://kenney.nl/assets/casino-audio) | `Audio/chips-collide-2.ogg` | 2,341 |
| `promote` | Kenney Interface Sounds (https://kenney.nl/assets/interface-sounds) | `Audio/confirmation_003.ogg` | 3,177 |
| `select` | Kenney Interface Sounds | `Audio/select_006.ogg` | 16,134 |
| `illegal` | Kenney Interface Sounds | `Audio/error_004.ogg` | 1,296 |
| `button` | Kenney UI Audio (https://kenney.nl/assets/ui-audio) | `Audio/click1.ogg` | 1,296 |
| `sheet` | Kenney Interface Sounds | `Audio/open_001.ogg` | 1,714 |
| `win` | Kenney Music Jingles (https://kenney.nl/assets/music-jingles) | `Audio/Steel jingles/jingles_STEEL10.ogg` | 7,775 |
| `lose` | Kenney Music Jingles | `Audio/Sax jingles/jingles_SAX13.ogg` | 6,730 |
| `draw` | Kenney Music Jingles | `Audio/Pizzicato jingles/jingles_PIZZI03.ogg` | 9,656 |
| `puzzle-solved` | Kenney Music Jingles | `Audio/Steel jingles/jingles_STEEL07.ogg` | 12,999 |
| `puzzle-wrong` | Kenney Interface Sounds | `Audio/error_006.ogg` | 4,640 |
| `star` | Kenney Interface Sounds | `Audio/glass_004.ogg` | 6,103 |
| `unlock` | Kenney Music Jingles | `Audio/Steel jingles/jingles_STEEL06.ogg` | 11,536 |
| `calm-loop` | OpenGameArt, Calm Loop by wipics (https://opengameart.org/content/calm-loop) | `Relaxing_0.mp3` (unmodified) | 314,222 |

Total 408,314 bytes (budget 1.5 MB); largest effect 16,134 bytes (budget 60 KB); music 314,222 bytes (budget 1 MB).
Full per-file source and shipped SHA-256 values are in `apps-games/chess/src/credits/sources.ts`,
`apps-games/chess/public/audio/LICENCES.md` and `.agents/games/chess/assets-index.md`; the licence text of each pack
is in `apps-games/chess/public/audio/LICENSES/`.

Tooling (ffmpeg 8, one run per effect): `ffmpeg -v error -y -i <source>.ogg -ac 1 -ar 44100 -c:a libmp3lame -b:a 64k -map_metadata -1 <id>.mp3`.
Files were picked from names and lengths and were not listened to (Q12).

## What was built

| Area | Files (`apps-games/chess/`) |
|---|---|
| Audio | `src/audio/{sounds,preload}.ts`, `public/audio/**`, `src/credits/{sources,audio}.ts` |
| Feedback bus | `src/feedback/{events,haptics,feedback}.ts` |
| Motion | `src/motion/{timings,presets,hooks,useBoardMotion}.ts`; `Board.tsx` uses `useBoardMotion` (slide, captured ghost fade, check ring pulse) |
| Flourishes | `ResultSheet.tsx` (win), `PuzzlePlayer.tsx` (solved flourish, star count-up, unlock event), `UnlockSheet.tsx` (staggered lines) |
| Onboarding | `src/onboarding/{machine.ts,GuidedBoard.tsx,OnboardingScreen.tsx}` |
| How to play | `src/howto/{diagrams.ts,Diagram.tsx,HowToScreen.tsx}` |
| Wiring | `src/app/boot.ts` (audio preload step), `src/app/App.tsx` (pause and resume), `src/main.tsx` (music bus level), `AboutScreen.tsx` (credits) |

## Verification results

| Command | Result |
|---|---|
| `bun run --filter '@web-games/chess*' typecheck` | pass (both packages) |
| `bun run --filter '@web-games/chess*' test` | pass: `chess-core` 34 files, 931 tests; `chess` 31 files, 472 tests |
| `bun run --filter '@web-games/chess' build` | pass: 215 modules, main JS 227.24 kB, 78.63 kB gzip (budget 300 KB gzip); `dist/audio` holds the 17 mp3 files, `LICENCES.md` and `LICENSES/` |
| `bunx biome check apps-games/chess apps-games/chess-core` | pass (no fixes) |

## New and changed tests (`chess` app)

| File | Covers |
|---|---|
| `audio.test.ts` | every sound id has a file; each effect <= 60 KB, music <= 1 MB, total <= 1.5 MB; MP3 headers; preload loads 16 + 1 files and reports progress; a failed file is tolerated; real files go through the kit manager and the loop starts on unlock; boot includes the audio step |
| `licences.test.ts` | every record's SHA-256 and size recomputed from disk; no stray mp3; each pack is CC0 with a licence text on disk; `LICENCES.md` and `assets-index.md` list URL, CC0 and hash per file; About credits cover every id |
| `feedback.test.ts` | 16 events; per event exactly one sound at its gain and the planned haptics once; the check double pulse; subscribers; with the real kit managers sound off and haptics off suppress each channel |
| `architecture.test.ts` | only `main.tsx`, `audio/` and `feedback/` create audio or haptics; no screen imports them; no direct play or impact calls; the shell is the only other user |
| `motion.test.tsx` | slide 120 to 220 ms by distance; all durations 0 when reduced; presets run with the planned durations or not at all; captured square and en passant; the board slides, fades the captured piece and pulses the check ring, and with reduced motion makes no `Element.animate` call |
| `polish.test.tsx` | solved flourish and star count-up (and reduced), win flourish, loss and draw sounds, chapter unlock stagger and one unlock event, music on and off, sound and haptics off, button click, the three switches survive a reload of the save, pause suspends and resume restarts audio, first gesture unlocks audio |
| `onboarding.test.tsx` | the machine, both boards are legal and the target mates on the second, first launch only, scripted run sets the flag, only the target move is accepted, highlight and arrow, Skip at all five steps, replay from Settings |
| `howto.test.tsx` | six pages, six legal diagrams, copy and captions from the string table, tabs and Next and Previous reach every page, reachable from Home and the pause sheet, diagrams are inert |
| `screens.test.tsx`, `strings.test.ts` | onboarding now needs Skip or the guided run; caption keys count as dynamic copy |

## Notes

- The Capacitor haptics plugin is the only haptics driver on a device; the web build is silent (Q7).
- Volume sliders are not part of v1 (D63, Q13).
- The scratch folder `/Users/ashutosh/Dev/W3DevMobile/aqf-wt/scratch/chess/` was removed.
