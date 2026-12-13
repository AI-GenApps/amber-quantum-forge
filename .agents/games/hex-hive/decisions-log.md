# Hex Hive — decisions log

Dated owner and design decisions with rationale. Newest section last. A change to any number or rule
in the other files is a new entry here, in the same commit as the code.

## 2026-12-13 — owner decisions (final, do not reopen)

See the table in [`product.md`](product.md) (O1 to O8).

## 2026-12-13 — milestone B1

| # | Decision | Rationale |
|---|---|---|
| D1 | Working name "Hex Hive", slug `hex-hive`, registry id `hex_hive`, appId `app.w3dev.hexhive`, dev port 4032 | Fixed by the epic brief; the name is read only from `apps-games/hex-hive/src/brand.ts` |
| D2 | The core is a stub implementing the full `GameCore` contract so the server, app and tests can be wired in parallel | Later milestones replace the stub without changing the surface |
| D3 | The `GAME_ID` is the slug `hex-hive` (also the API path segment and the daily seed namespace) | One id everywhere |

## 2026-12-13 — milestone G1 (headless core)

| # | Decision | Rationale |
|---|---|---|
| D4 | Flat-topped hexagons; directions numbered clockwise from the upper right: 0 NE, 1 SE, 2 S, 3 SW, 4 NW, 5 N | Gives straight up (N) and straight down (S), so the Q W E / A S D keyboard block reads like the honeycomb: W up, S down, Q and E the upper diagonals, A and D the lower ones. Matches "clockwise from the upper right" in the epic brief |
| D5 | Swipe sectors are 60 degrees centred on the six directions; borders go to the sector clockwise; a pure horizontal swipe is SE (right) or NW (left) | A flat-topped board has no east or west direction, so horizontal is a border. The tie-break is fixed and tested rather than left to float noise |
| D6 | Keyboard: E NE, D SE, S S, A SW, Q NW, W N | Left-hand 2x3 block mirrors the six neighbours |
| D7 | Cells numbered 0..18 row by row (r then q); tiles are plain tiers in an array of 19 | Plain JSON state, trivially serialisable, no lookups in the hot path |
| D8 | Merge rule: front-first, each tile merges at most once per move (three equal tiles give merged + one left) | Standard slide-merge semantics, deterministic, tested on lines of length 3, 4 and 5 |
| D9 | Spawn: 3 tiles on a fresh board; one per legal move; tier 1 at 90 percent and tier 2 at 10 percent; empty cell chosen uniformly; both draws from the state's seeded generator (`rngInt`) | 19 cells fill fast, so a mostly-1 spawn keeps games around a few hundred moves for random play and about 2000 for a greedy bot |
| D10 | Score is `2 ** newTier` per merge; second figure ("best") is the highest tier | Score only grows; tier is the readable milestone; both are replayable by the server |
| D11 | Win at tier 10 (Queen), play continues; highest tier is 14 (Golden hive) and two of them do not merge | Win is reachable in a long game, endless afterwards; a cap keeps tile values finite in the unreachable extreme |
| D12 | A swipe that changes nothing is illegal and throws `IllegalMoveError`; game over exactly when no direction changes anything | Contract rule; also stops a replay from padding moves |
| D13 | Move encoding is one character per swipe through the contract's `encodeInts`; values above 5 are rejected on decode | 20000 swipes fit in 20000 characters, the contract maximum |
| D14 | Undo is client-side (`History`): 3 per game, restores the random generator, undone moves leave the replayed list | Per the milestone brief; restoring the generator means undo cannot be used to fish for a better spawn |
| D15 | Save moved to version 2 (`bestScore`, `bestTier`, `gamesPlayed`, `daily`, `streak`, `resume`); version 1 stub saves migrate; the resume game is stored as seed + encoded moves and re-validated by replay | A save never stores a board, so a tampered save cannot smuggle an impossible position; `mergeSaves` gives the sync a deterministic merge (every record at its best) |
| D16 | Streak counts consecutive UTC days with a finished daily board; a daily result keeps the day's best score | Engagement hook for G3; pure and tested in the core |
| D17 | Reused `@web-games/arcade-contract` RNG (mulberry32) and codec rather than web-kit's | The server must replay with exactly the same generator; the contract package is the shared dependency of the server and the cores |
| D18 | Three store-name proposals recorded in `open-questions.md` (Q1) | Brief for G1; the working name stays "Hex Hive" until the owner confirms |

## 2026-12-13 — milestone G2 (offline client)

| # | Decision | Rationale |
|---|---|---|
| D19 | Rendering is DOM plus SVG: 19 slot hexagons in one SVG, each tile an absolutely positioned box with an SVG hexagon, animated with the kit's `motion.tween` (Web Animations). Tiles keep an id across moves (`game/tiles.ts`) so they slide; merged pairs become two fading "ghost" tiles plus one new tile that pops; the spawn grows in | No canvas needed at 19 cells; DOM keeps per-tile screen-reader labels. The tile tracker is tested against the core board after every move of seeded games |
| D20 | Original celebration: "honey drops", six small hexagons flung off a merge of tier 5 or higher; skipped completely under reduced motion | Brief asks for original effects; the board never draws them when motion is reduced |
| D21 | Tiles show the tier number (1 to 14), not 2^n, plus colour from a honey ramp; the colour-blind and high-contrast modes switch to a luminance ramp, the number always stays | Numbers are the tier index, not a copied scheme; hue never carries the meaning alone |
| D22 | Settings: sound, haptics, reduce motion, high contrast, colour-blind tiles, on-screen direction buttons (default off, for switch and screen-reader users). The kit's `music` flag is kept in the data but not shown: there is no music yet | Matches the milestone list; no dead switch |
| D23 | Two stores on the kit save store: `hex-hive.save` (the core `Save`, envelope version 1, core versions migrate inside `validateSave`) and `hex-hive.meta` (onboarded, undos left, daily attempt date, total moves, queens). Settings in `hex-hive.settings`. The game in progress is `Save.resume` (seed + encoded moves); the board is rebuilt by replay on resume and undo history is rebuilt with it | A save never stores a board; the cloud sync of G4 can replace `hex-hive.save` as is (`profile.applySave`) |
| D24 | Daily rule: one attempt per UTC day. Starting it records `meta.dailyAttempt`; it can be continued until finished. Finished = result and streak. Abandoning it by starting a classic game (after a confirmation) ends it with the score so far; a daily from an earlier day found at launch is ended the same way. A saved game that disappeared leaves the attempt `used` | Closes the "start, quit, start again" loophole offline; the server still decides the leaderboard in G4 |
| D25 | Classic and daily share the single resume slot; starting the daily over a classic game in progress is not offered a second slot (a confirmation protects the game) | Core save has one `resume` |
| D26 | Win sheet appears once at the Queen with "Keep playing"; game over shows the result sheet with share text (kit share: OS sheet, then clipboard, no links) | Brief |
| D27 | Fonts are system stacks (no bundled fonts), sounds are synthesised in code (`audio/synth.ts`, `AudioBuffer` constructor, merge pitched by tier through playback rate); real art slots (`tile-1..14`, `key-art`, `board-backdrop`, `daily-medallion`, `app-icon`) fall back to code-drawn SVG until G5 drops `<slot>.webp` or `.png` into `src/art/files/` | No licences to track yet; nothing blocks G3 and G5 |
| D28 | Layout: single column up to 560px, landscape (height up to 600px) and desktop (1024px and wider) put the board left and the status panel right; the board is sized by `min(100%, height available x 0.9238)`. Native build stays portrait-locked through the kit lifecycle (existing config test) | Mobile first, uses width on desktop |
| D29 | Seam for G4: `src/features.ts` (`ACCOUNT_ENTRY_ENABLED = false`) hides the Account row in settings; `profile.onFinish` hands the finished game (seed, encoded moves, score, date) to a future leaderboard queue; `profile.applySave` takes a cloud merge result | Online code stays out of the offline client; a test fails if the client touches network APIs or imports arcade-online |
| D30 | Art direction (art bible, `art-bible.md`): glossy honey-glass flat-topped hexagons with a wax-cream bevel rim on a deep comb-brown ground, the tiny translucent bee-wing sparkle as the only signature accent, warm palette with the same hex values as `theme/palette.ts`; tile centres stay calm because the number is drawn on top | Original look (no bee mascot, no brand, no number-tile look), consistent with the code-drawn fallbacks |
| D31 | Generation was Codex only (all slots accepted within 2 rounds; OpenArt not used). The tile set is one 4x4 sheet generated at once and cut apart by code (alpha blobs), plus a 2-tile round 2 sheet for tiers 10 and 14, so all 14 tiles share one rendering | Single-pass sheet keeps tiles consistent; per-tile generation would take 14 slow transparent runs. The Codex sandbox is read-only, so transparent candidates are taken from `~/.codex/generated_images/<session>/` |
| D32 | Splash (2732) and board backdrop (1290x2796) are upscaled from 1254 and 852 px Codex output; both are smooth gradients, so softness is invisible and no upscaler model was used. Splash and icon PNG sources live in `resources/`; the adaptive-icon background is a plain #2B1A06 fill made in code and is documented as not generated art | Honest sizes: the generator cannot return those resolutions |
| D33 | A tile art file replaces the tile face for every palette: the colour-blind luminance ramp (`safe` palette) only applies to code-drawn tiles. The tier number stays on every tile; making the art follow the palette needs a change to `board/Tile.tsx` (not part of the art milestone) | See open question Q7 |

## 2026-12-13 — milestone G4 (online integration)

| # | Decision | Rationale |
|---|---|---|
| D34 | `src/online/index.ts` is the only file that reads the Vite environment and hands `fetch` to `@web-games/arcade-online` (`createGameOnline`); `createEnv` builds it, `AppEnv.online` carries it, and every online control is rendered only when `online.configured` (the old `features.ts` seam is gone). A source scan test keeps network primitives and `import.meta.env` out of every other file | One place to audit; no env config or a partly given Firebase config leaves the game exactly as offline as before |
| D35 | Cloud sync: the local save stays the source of truth. The adapter reads `profile.get().save`, replaces it only through `profile.applySave` (then flushes), validates cloud data with `core.validateSave`, and merges with `mergeHexSaves` (`src/online/merge.ts`) | A cloud copy can never skip the core's checks or overwrite play in progress in memory; the next local move saves its own game anyway |
| D36 | Merge rules: each record keeps its best (best score, highest tile, games played, latest daily result, streak ending later: the core's `mergeSaves`); the game in progress comes from the copy with more games played (a finished game clears the resume, so the other copy's game is stale), else the longer game, else the lone one; a daily game whose day already has a result is dropped. Returns `local` or `server` when one side already holds everything, `merged` otherwise, never `ask` | Hex Hive has no unlocks, levels or collection, only records, so a merge is always lossless and the player is never interrupted. Convergent: merging the merged save changes nothing |
| D37 | Daily result: after a finished daily game (listener on `profile.onFinish`) the finished record's move string, which is `core.encodeMoves` of the game's moves with undone moves removed, goes to `online.daily.submit(date, moves)`, then `online.afterGame()` syncs the save. Games that were abandoned (not over when replayed) are not sent, because the server only ranks finished games and would refuse them | Payload equals the core encoding (test replays it with the real core on a fake server); fewer pointless 422s |
| D38 | Start-up order: `boot()` loads settings and the profile, then starts `online.start()` without awaiting it, and `lifecycle.onResume` calls `online.resume()`. Every online call is fire and forget with errors swallowed | The cloud never delays the first screen, and the sync needs the loaded local save |
| D39 | UI: Settings shows an Account button (opens the shared `AccountSheet`: save with Apple or Google, add the other login, sign out, two-step delete with an optional "also erase my progress on this device") and the `SyncBadge`; Home shows the badge; the Daily screen shows the `LeaderboardView` of today's date, re-fetched after the player's result was accepted. "Also erase" resets progress through `profile.reset()` and drops the game in memory | Matches chess' pattern of sign-in under settings; a leaderboard that updates itself after the submit |
| D40 | `capacitor.config.ts` already carried the chess-style Firebase authentication setup (`skipNativeAuth`, Apple and Google providers, `Google` SPM trait); unchanged. `.env.example` documents `VITE_API_BASE_URL`, the four `VITE_FIREBASE_*` values and the dev-only `VITE_ONLINE_FAKE_AUTH`; no secrets | Native sign-in only fetches the credential, the Firebase JS SDK links it |

