# Task 06 evidence: art integration

Headless only. No browser, Playwright, device, emulator or app screenshot was used. Checks are Vitest (happy-dom),
`tsc`, `vite build` and Biome.

## Result: no generated art was accepted, all 13 slots keep their code-drawn fallback

The art track returned `status=style_anchor_failed`. The inbox manifest `aqf-art-inbox/chess/accepted/manifest.json`
is `[]` and `accepted/` holds no image. Per the task, every slot therefore keeps its fallback and nothing was copied,
converted or committed under `apps-games/chess/src/art/files/` (it holds only `.gitkeep`) or `apps-games/chess/resources/`.
No conversion command was run because there was no accepted PNG; the planned command is
`cwebp -q 82 -alpha_q 100 -resize <w> 0 <slot>.png -o <slot>.webp` (lossless resize and WebP conversion only).

## Per slot

| Slot | Status | Review rounds | Shipped file | SHA-256 | Review verdict |
|---|---|---|---|---|---|
| `icon` | rejected, fallback (kept as master slot, not in web bundle) | 1 to 4 | none | none | file missing in rounds 1 to 3; round 4 review saw an empty out/ folder |
| `key-art` | rejected, fallback | 1 to 4 | none | none | file missing in rounds 1 to 3; round 4 review saw an empty out/ folder |
| `backdrop-studio` | rejected, fallback | 1 to 4 | none | none | round 2 delivered a file that failed rubric points 3 and 6 (board zone luminance 34.7% vs 12 to 28%, bright shelf and lamp in the board zone, glossy table); rounds 1, 3, 4 delivered nothing at review time |
| `backdrop-parlor` | not generated, fallback | none | none | none | not part of batch b1 |
| `backdrop-library` | not generated, fallback | none | none | none | not part of batch b1 |
| `backdrop-tournament` | not generated, fallback | none | none | none | not part of batch b1 |
| `portrait-novice` | rejected, fallback | 1 to 4 | none | none | file missing in rounds 1 to 3; round 4 review saw an empty out/ folder |
| `portrait-club` | not generated, fallback | none | none | none | not part of batch b1 |
| `portrait-tactician` | not generated, fallback | none | none | none | not part of batch b1 |
| `portrait-candidate` | not generated, fallback | none | none | none | not part of batch b1 |
| `portrait-master` | not generated, fallback | none | none | none | not part of batch b1 |
| `daily-medallion` | not generated, fallback | none | none | none | not part of batch b1 |
| `feature-graphic` | not generated, no fallback needed in app (store master only) | none | none | none | not part of batch b1 |

Generator: the built-in image generator returned HTTP 429 RESOURCE_EXHAUSTED, so the batch fell back to
`higgsfield/nano_banana_3` (Higgsfield). Review notes live in `aqf-art-inbox/chess/b1/round-{1..4}/review/review.md`.

## Unreviewed files seen in the inbox (not integrated)

After the round 4 review, `aqf-art-inbox/chess/b1/round-4/out/` contained four PNGs and a manifest (the review had
seen the folder empty). They were never reviewed or accepted, so they are not integrated. If the orchestrator reviews and
accepts them later, drop the converted WebP files into `src/art/files/` and the app and tests pick them up with no
code change.

| File | Size (px) | Bytes | SHA-256 |
|---|---|---|---|
| `icon.png` | 1024x1024 | 1,698,642 | `262ef3f2f5afb7f5010e3d36892c0c0ec5e503398f361755586812c2289ca5e8` |
| `key-art.png` | 1024x1536 | 2,351,867 | `ee80ba0b95d1a3148ee4feca447592291856a02ae90acc93e1383055acc4711e` |
| `backdrop-studio.png` | 1024x1536 | 2,137,251 | `df713e5bbedae25e725f23fe9dae769e8a38d0c71312ddb4560b1efd63e5daff` |
| `portrait-novice.png` | 1152x1536 | 1,958,125 | `0aab800e0739c45adba06307c9d18f482d11bcc625dbf7444d5a9f655825ad98` |

## Wiring done in code (works with fallback and with files)

- Home uses the `key-art` slot as its hero backdrop (its fallback is the studio scene); Settings, Statistics, History, Replay, About and Onboarding use `backdrop-studio`; Play setup and Game use `backdrop-parlor`; Chapters 1 and 2, Puzzles and How to play use `backdrop-library`; Daily, Daily play and Archive use `backdrop-tournament` (these were already wired in task 04).
- The five portraits show in the play-setup carousel, in the Game banner (opponent avatar, AI games only) and on the result sheet (AI games only). `ArtImage` gained a `fill` prop so a portrait scales to its container.
- `daily-medallion` shows on the Daily screen.

## Tests

- `test/art-files.test.ts`: any file placed in `src/art/files/` must be named after an in-app slot, be valid WebP (RIFF/WEBP
  header), match the slot aspect ratio within 2%, respect the width caps, have alpha for portraits and medallion, stay under
  2 MB each and 8 MB in total, and the five portraits must share dimensions. With zero files these checks pass vacuously;
  the header parser itself is covered by synthetic VP8X buffers.
- `test/art-screens.test.tsx`: mounts Home, Settings, Statistics, Play setup, Chapters, Daily, Game and the result sheet with no files
  (fallback) and with every slot delivered (img with the right URL), and checks each persona gets its own portrait.
