# Drop & Fuse — decisions log

Dated owner and design decisions with rationale. Newest section last. A change to any number or rule
in the other files is a new entry here, in the same commit as the code.

## 2026-12-13 — owner decisions (final, do not reopen)

See the table in [`product.md`](product.md) (O1 to O8).

## 2026-12-13 — milestone B1

| # | Decision | Rationale |
|---|---|---|
| D1 | Working name "Drop & Fuse", slug `drop-fuse`, registry id `drop_fuse`, appId `app.w3dev.dropfuse`, dev port 4033 | Fixed by the epic brief; the name is read only from `apps-games/drop-fuse/src/brand.ts` |
| D2 | The core is a stub implementing the full `GameCore` contract so the server, app and tests can be wired in parallel | Later milestones replace the stub without changing the surface |
| D3 | The `GAME_ID` is the slug `drop-fuse` (also the API path segment and the daily seed namespace) | One id everywhere |

## 2026-12-13 — milestone G1 (headless core)

| # | Decision | Rationale |
|---|---|---|
| D4 | State is column stacks (`cols[c]` bottom up). Gravity needs no extra data and floating tiles are impossible | Simplest representation that makes "gravity leaves no floating tile" a structural guarantee, and small JSON |
| D5 | Move = column 0 to 4. All five columns stay legal while the game runs; the drop that overflows is itself legal and ends the game | The pitch says the game ends when a drop would overflow a column. A full column then is a risk, not a forbidden move, and `legalMoves` is empty exactly when `isOver` |
| D6 | Overflow is resolved on a virtual 8th row: the tile lands there, the chain runs, and only if the column still stands above 7 the top tile is discarded and the game ends | Lets a matching tile rescue a full column; deterministic and testable. Only the landing column can overflow because fuses and gravity never add height |
| D7 | Group = connected set of equal tiles (flood fill, orthogonal). Fuse result tier = `min(12, tier + min(size - 1, 3))` | Gives the "3 or more fuse in one step and jump tiers" rule a simple, readable formula; the cap keeps big groups from skipping the whole ladder |
| D8 | Chain order: rounds. Anchor of a group is the landing cell in round 1, otherwise the first cell in scan order (lowest row, leftmost). All groups of a round fuse together, then gravity, then repeat | Fully deterministic and documented; round 1 has one group because the board is stable before the drop |
| D9 | Score: 1 per placed tile (none for the fatal drop) plus `2^newTier x link` per fuse. Combo multiplier = link number, resets next move | Rewards chains superlinearly yet stays integer and bounded. The drop point makes surviving longer worth something even without fuses |
| D10 | 12 tiers, win at tier 10 (flag only, play continues); `best` = highest tier reached | Reachable by skilled play (the greedy test bot reaches tier 8 and above) without ending the endless mode |
| D11 | Queue of 3 (next + 2 preview). Spawn weights 34/28/20/12/6 for tiers 1 to 5, cap 3 below tier 6, 4 from 6, 5 from 9 | Early boards stay readable; later games feed higher tiers so they do not stall. The queue already shown never changes |
| D12 | Move list is one character per drop via `encodeInts`; replay delegates to the contract's `replayWith` | A 1 000 move game is 1 KB, far below the 20 KB cap; illegal moves, moves after the end, bad encodings and bad seeds are rejected by construction |
| D13 | Save version 2 (bestScore, highestTier, longestChain, gamesPlayed, daily, current). Version 1 (B1 scaffold) migrates through `SAVE_MIGRATIONS`; `current` is kept only if it replays legally and is not over | Gives the migration hook a real first step and keeps resumed games tamper-checked |
| D14 | `GameCore.Options` is `{}`; `dailyOptions` is `{}`. Undo is client-side (keep previous states) and never part of the replay | Same board for everyone; keeps the server replay simple |
| D15 | Verification: vitest with 100 % line coverage of `src`, 220 random and 220 greedy seeds of property tests (stable board, no float, monotonic score, tile conservation, bounded chains, queue shift, replay equals live), and `packages/api/src/games/arcade/__tests__/drop-fuse.test.ts` which replays a played game through the default registry and the daily route | Acceptance criteria of G1 |

## 2026-12-13 — milestone G2 (offline client)

| # | Decision | Rationale |
|---|---|---|
| D16 | Tier names: Spark, Ember, Flicker, Flame, Blaze, Flare, Comet, Meteor, Nova, Star, Pulsar, Supernova (closes Q5). Tile = number plus a starburst glyph with `min(tier + 2, 12)` spikes, an inner ring from tier 11 | Fits the "sparks to stars" language; number and shape carry the tier so colour is never the only cue (colour-blind friendly) |
| D17 | Palette: deep violet surfaces (`#1F1236`), electric lilac accent (`#B58CFF`), ember orange (`#FF8A3D`) highlights; 12 tile colours climbing violet to pink to ember to gold to white. Two alternates: high contrast (black, yellow accent, white tile edge) and colour-blind (Okabe-Ito based) | Original look per O5; every text pair and tile label is checked at 4.5:1 and tiles at 3:1 on the board in `test/theme.test.ts` |
| D18 | Rendering: DOM tiles positioned by CSS `transform` in percent of one cell, keyed by tile id so tiles slide instead of remounting; no canvas | 35 cells at 60 fps is trivial for the compositor; DOM gives free accessibility labels and reduced-motion control |
| D19 | The core stays untouched. Animation frames are derived from the move's events (`buildTimeline`); a test proves the last frame always equals the core's next board for 60 random games | The server and the client share one rules engine; presentation never decides game state |
| D20 | Input: five real `<button>` columns over the board (tap, Enter and Space via click; pointer down, hover and focus show the landing preview with the real rule outcome; arrows move focus; keys 1 to 5 drop at once). A tap during an animation finishes it, then drops | Keyboard, touch and screen readers share one path; hold-to-preview matches the pitch |
| D21 | Undo: 3 per game, one step, a new drop is needed before the next undo; the count is saved with the game | Limited and tamper-proof across reloads; the replayed move list stays plain columns for the server |
| D22 | Save model: core `Save` (key `drop-fuse.save`, envelope version 2 so the kit store and the core migrations stay aligned) plus `drop-fuse.app` (onboarding, streak, daily run, undo counts) plus `drop-fuse.settings`. The core save is not changed; the Q6 version bump is not needed | Keeps G1 files untouched; G4 cloud sync can upload the core save and the app data as it sees fit |
| D23 | Daily: UTC date, one attempt, attempt registered when the board is opened, resumable, closed after game over or End this run; stale daily settled at app open; streak by consecutive UTC days via the kit `streakStep` | Matches the server window (today and yesterday) and cannot be gamed by quitting |
| D24 | Sounds are synthesised in code to WAV bytes and handed to the kit audio manager through a custom `fetchBuffer`, so there are no audio files and no network; music is omitted | Satisfies "no network calls" and the original-assets rule until G3 decides on recorded audio |
| D25 | Art slots exist for key art, backdrop and one tile per tier (`src/art/files/<slot>.webp`, see `assets-index.md`); until a file exists the code-drawn fallback renders | G5 drops files in without touching components |
| D26 | The G4 seam is `ACCOUNT_ENTRY_ENABLED` in `src/online/seam.ts` (settings row hidden) and `services.runs.subscribe` (called with every finished run, including its encoded moves for the leaderboard) | G4 plugs in without reshaping screens or state |

## 2026-12-13 — milestone G3 (generated art)

| # | Decision | Rationale |
|---|---|---|
| D27 | Art direction "ember glass" (`art-bible.md`): glossy lacquered-glass rounded-square tiles with a glowing starburst core, heat ramp violet to amber to ice to pearl, fuse seam ring and ember dots on a midnight-plum ground | Matches the sparks-to-stars tier language and the in-app palette; original per O5 |
| D28 | All nine slots generated with Codex (rounds: icon 1, foreground 2, splash 1, key art 2, backdrop 1, tiles 1, medallion 3, feature graphic 1); OpenArt not used | Codex met the rubric; OpenArt was unreachable in this session anyway |
| D29 | The 12 tier tiles come from one generated sheet (flat background, 4x3), sliced and rounded in `scripts/tiles.ts`, because generating 12 transparent files one by one is slow and drifts in style | One sheet guarantees one consistent style and ramp; the tier cue is the burst growth, not a number |
| D30 | The medallion is generated on a flat plum background and cut to a disc in code (rounds 1 and 2 of a directly transparent request had fringe); the adaptive foreground is scaled to the 60% safe zone | Clean alpha edges; the image content itself is untouched generated art |
| D31 | Shipped sizes follow the slot sizes (key art 1600x1000, backdrop 1290x2796, medallion 512) because the total stays about 147 KB; tiles are 128 px (2x their largest display size) | Within the 400 KB and 40 KB caps; no need to downscale further |
| D32 | Tile art is held back from the bundle: `src/art/slots.ts` excludes `files/tile-*.webp` from the glob and exports `TILE_ART_SHIPPED = false`; the files stay on disk | Review found the art hides the tier number and ignores the high-contrast and colour-blind palettes. Shipping needs a `Tile.tsx` change (number overlay, skip art in those palettes) outside the art milestone's paths |

## 2026-12-13 — milestone G4 (online integration)

| # | Decision | Rationale |
|---|---|---|
| D33 | One online client per app, built in `src/online/create.ts` (`createGameOnline`) from `import.meta.env` and passed to the UI as `env.online`; it is the only file that touches `fetch`, and no file imports firebase directly (the shared `@web-games/arcade-online` owns Firebase, lazily loaded) | Keeps the "no network outside one file" architecture test meaningful and makes tests swap the whole online layer |
| D34 | The seam flag `ACCOUNT_ENTRY_ENABLED` is gone; the settings Account card and the daily leaderboard render only when `online.configured` is true, and the shared components (`AccountSheet`, `SyncBadge`, `LeaderboardView`) also render nothing unconfigured | Without `VITE_*` values there is no online UI and no request at all (tested) |
| D35 | Cloud merge `mergeSaves(local, server)` (`src/online/merge.ts`, pure): best score, highest tier, longest chain and games played are the maximum of both copies (counts are never summed because the copies may share games); the daily record is the later date (same date: higher score, then tier); the game in progress is the newer one. The save has no timestamp, so "newer" is read from finished games: more games played wins; at equal counts a game in progress beats none, the same seed with more drops wins, and two different games keep this device's. The result is `local` or `server` when it equals one of them, `merged` otherwise; it never asks the player | Nothing earned is lost, a finished game is never resurrected from a stale cloud copy, and a fresh device takes the cloud game. Drop & Fuse has no unlocks, levels or collection to union (statistics are the only progression) |
| D36 | Streak, undo counts, onboarding and the daily run in progress are app data beside the core save and are not synced | The cloud contract carries the core `Save` only; the streak lapses with a missed day anyway |
| D37 | A finished daily is submitted from `services.runs.subscribe` as `{ date, moves: core.encodeMoves(moves) }` (identical to what the save stores); only boards that replay to game over are sent (the server refuses unfinished boards with `invalid_replay`, so a board given up early is never queued). Every finished game then triggers `online.afterGame()` (save sync and queue flush) | A refused result would sit in the queue and be retried for nothing; offline results are queued by the shared client and retried on start, resume and with backoff |
| D38 | The result sheet of a daily shows one status line (sent with rank, waiting for the network, or refused); the Daily screen re-reads the leaderboard when the server accepted a result | The player sees the effect of the submission without waiting on it; nothing blocks the sheet |
| D39 | `online.start()` runs in the background right after the local profile loaded (never awaited by boot), `online.resume()` runs on app resume, and every call is also wrapped in `.catch` | Network failure or a slow server can never delay or break play |
| D40 | "Also erase on this device" in the account deletion flow calls `services.resetProgress()` (statistics and games in progress; settings stay); without the tick the offline progress is kept | Matches the shared client's contract and the offline-first rule |

## 2026-12-13 — milestone G5 (Playwright web testing)

| # | Decision | Rationale |
|---|---|---|
| D41 | The e2e suite runs the real app (Vite, port 4033) against the real arcade routes on the in-memory dev server (`packages/api/scripts/arcade-dev-server.ts`, port 4133) with `VITE_ONLINE_FAKE_AUTH=1`; every spec runs as two projects, `phone-390x844` (touch, taps) and `desktop-1280x800` (mouse and keyboard) | Same pattern as chess; proves the full offline and online flows without any real Firebase, database or Vercel resource |
| D42 | The bot reads the board only through the column labels the app shows players ("Fuses into ...", "Overflow", "n of 7 filled") and plays with real taps or clicks; `Math.random` is seeded in the page so a classic game (whose seed comes from it) repeats; each test gets its own fake uid | Deterministic and honest: no hooks into the app, no test-only code paths in `src` |
| D43 | "Second device" for the cloud round trip is a second browser context with the same fake uid (the dev server has no Apple or Google, so the fake guest is the sign-in) | The shared client syncs per account id; this is exactly what a second device does after signing in |
| D44 | `shot()` doubles as a layout check: it fails when text sticks out of the viewport, the page scrolls sideways or a box clips its own text, then saves the screenshot under `G5/<390|1280>/` | Screenshots alone prove nothing about overflow; the check runs on every screen at both sizes |
| D45 | Fixed while testing: the Daily screen read "1 days" for a one-day streak (now "1 day"); the Credits text claimed artwork "lands in a later release" although the icon and home art ship (now says the icon and home artwork are original AI-generated art, tiles, effects and sounds are code) | Found in the G5 screenshots; both are copy fixes in `src/copy/screens.ts` and `DailyScreen.tsx`, covered by `test/app.test.tsx` |


## G6 packaging and release (2026-12-13)

| # | Decision | Why |
|---|---|---|
| D46 | Native projects were added with `cap add android` and `cap add ios`; icons and splash come from the accepted G5 art in `resources/` through `bun run brand:assets` (`capacitor-assets generate --android --ios`); the stray default `splash-2732x2732*.png` files were removed, as chess does | One pipeline, no hand edits to generated PNGs; the accepted art is used unchanged |
| D47 | iOS settings live only in `ios/App/project.yml` (XcodeGen, copied from chess): bundle id `app.w3dev.dropfuse`, team `54GU9HH6YU`, automatic signing, `MARKETING_VERSION` 1.0.0, `CURRENT_PROJECT_VERSION` 1, iPhone and iPad portrait, deployment target iOS 15, Sign in with Apple entitlement. `project.pbxproj` is regenerated with `xcodegen generate` and never hand-edited. No alternate app icons (chess has five; this game ships one) | Same approach as chess; the Capacitor-generated pbxproj does not carry signing, entitlement or version settings |
| D48 | `Info.plist` carries the Google URL scheme placeholder `com.googleusercontent.apps.REPLACE_WITH_REVERSED_CLIENT_ID`; `GoogleService-Info.plist` is gitignored (repo rule) and `GoogleService-Info.plist.template` holds placeholders only (no real id of any project) | No Firebase resource exists in build mode; TestFlight mode fills the two values (`open-questions.md` Q22) |
| D49 | `PrivacyInfo.xcprivacy` declares User ID, Gameplay Content and Other User Content (display name), all linked, App Functionality, no tracking, plus the UserDefaults reason code for the Capacitor Preferences plugin. The Product Interaction type chess declares is dropped because this game has no ratings or interaction analytics | The labels must match the online features that exist; the store listing and a test compare them |
| D50 | Android: `versionName` 1.0.0 (code 1), portrait lock, brand-coloured status bar, window and adaptive background (`#1F1236`), permissions INTERNET (manifest) and VIBRATE (haptics plugin) | Mirrors chess; the listing documents both permissions |
| D51 | Builds are local only: Simulator Debug build and an unsigned Release archive (`CODE_SIGNING_ALLOWED=NO`) into `aqf-art-inbox/merge-games/drop-fuse/{DerivedData,build}`; nothing is uploaded and no Apple, Firebase or store resource is created | Owner decision O8 |
| D52 | The store listing keeps the working name first and lists Spark Cascade and Ember Drop as the other two candidates (Kindle Columns is the reserve); the owner confirms the name (`open-questions.md` Q20) | Owner decision O7 |
| D53 | The privacy URL is recorded as a path (`/arcade/drop-fuse/privacy`) because the host is only known at deployment; `test/release/storeListing.test.ts` checks the page files, the `games.ts` entry and the privacy manifest | Keeps the listing, the legal pages and the native privacy manifest consistent |
