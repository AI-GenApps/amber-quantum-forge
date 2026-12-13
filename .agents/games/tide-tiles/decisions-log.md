# Tide Tiles — decisions log

Dated owner and design decisions with rationale. Newest section last. A change to any number or rule
in the other files is a new entry here, in the same commit as the code.

## 2026-12-13 — owner decisions (final, do not reopen)

See the table in [`product.md`](product.md) (O1 to O8).

## 2026-12-13 — milestone B1

| # | Decision | Rationale |
|---|---|---|
| D1 | Working name "Tide Tiles", slug `tide-tiles`, registry id `tide_tiles`, appId `app.w3dev.tidetiles`, dev port 4031 | Fixed by the epic brief; the name is read only from `apps-games/tide-tiles/src/brand.ts` |
| D2 | The core is a stub implementing the full `GameCore` contract so the server, app and tests can be wired in parallel | Later milestones replace the stub without changing the surface |
| D3 | The `GAME_ID` is the slug `tide-tiles` (also the API path segment and the daily seed namespace) | One id everywhere |

## 2026-12-13 — milestone G1 (headless core)

| # | Decision | Rationale |
|---|---|---|
| D4 | Tile value is `2 ** tier` and a merge into tier `t` scores `2 ** t`; `best` is the highest tier ever reached | Simple, explainable scoring; the art shows sea objects, numerals are only labels. The scoring is plain arithmetic, nothing of another game's look or text |
| D5 | Spawn: tier 1 nine times in ten, tier 2 one time in ten, on a random open cell above the water; two seeded draws (cell, then tier); two tiles at the start | A low, steady pressure; one RNG state in the game state keeps replay exact |
| D6 | Submerged rows are frozen as whole rows: empty submerged cells are walls too and take no spawn | "Frozen tiles block sliding" holds even for a column whose lower cell is empty; the dry area is a clean 4, 3 or 2 rows, which the UI can draw as a water line |
| D7 | The tide rises on every 8th legal swipe, absolute cadence (8, 16, 24...), never reset by a recede; at 2 rows it stays | Easy to show as a countdown (`swipesUntilRise`) and to replay |
| D8 | A swipe that creates a tier >= 6 tile recedes the tide by one row at most, however many big merges it has; with no water nothing happens | One row per swipe matches the rise rate and keeps recede a reward, not a reset |
| D9 | Order in one swipe: slide and merge, score, recede, rise, spawn. Recede and rise on the same swipe therefore cancel | Deterministic and testable; the spawn can use cells that just thawed and never lands in water that has just risen |
| D10 | Thaw order: the highest submerged row first, the bottom row last; thawed tiles move from the next swipe | Mirror image of the rise (the bottom row freezes first, so it thaws last) |
| D11 | If rising water leaves no open dry cell, no tile spawns that swipe (and no RNG is drawn). Game over is then decided by merges alone | A forced spawn would have no legal place; this is part of the tide pressure |
| D12 | Frozen tiles never count for legality or game over: a board whose dry rows are locked is over even if frozen tiles could slide or merge | Matches "frozen tiles cannot move or merge" |
| D13 | Move = direction number 0 up, 1 right, 2 down, 3 left; encoded one character per swipe through the contract's `encodeInts`; values >= 4 are rejected by `decodeMoves` | Smallest possible daily payload (a 20 000 swipe game is 20 000 characters, the contract maximum) |
| D14 | The game ends at 20 000 swipes (the contract's `MAX_MOVES_PER_GAME`) | A replay can never be refused as too long for a game the core still accepts |
| D15 | `isWon` at tier 10 (value 1024) is a milestone only; the run is endless | Daily leaderboard ranks by score, a win must not stop a run |
| D16 | Save version 2 with `bestScore`, `bestTier`, `gamesPlayed`, `totalSwipes`, `daily` (60 most recent days) and `run` (seed plus encoded swipes, resumed by replay); `MIGRATIONS[1]` upgrades the scaffold save `{ best }`; newer versions are rejected; an unreplayable `run` is dropped instead of failing the whole save | Cloud sync must not lose a good save over one broken run; saving a run as its swipes avoids a second state format |
| D17 | The core uses the contract's pure RNG (`rngFrom`, `rngInt`) with the generator state inside `State`, not the chess-core RNG | The contract's generator is already the shared, tested one |
| D18 | Undo is not part of the core; the app keeps earlier states and omits undone swipes from the move list (daily mode offers no undo) | Replay stays a plain list of legal swipes |
| D19 | Balance is measured, not tuned: a lookahead bot lasts a median of about 70 swipes and usually reaches tier 6. Constants are exported for G2 and G3 playtests to adjust | See product.md. Any change is a new entry here |
| D20 | Three store names proposed in `open-questions.md` (Q1) | Owner confirms at the approval gate; working name stays in `brand.ts` |

## 2026-12-13 — milestone G2 (offline app)

| # | Decision | Rationale |
|---|---|---|
| D21 | The board is DOM, not canvas: each tile is an absolutely positioned element whose `--c` and `--r` custom properties drive a CSS `transform` transition (130 ms). Tile ids survive a slide, so the browser animates it; merged-away tiles stay as "ghosts" at the merge cell until the slide ends, then the merged tile pops and a burst plays | 16 elements at most, GPU transforms, no frame loop to keep alive, trivially reduced-motion safe and easy to test in happy-dom |
| D22 | Reduced motion (player switch or system `prefers-reduced-motion`) removes the slide transition, ghosts, pops and bursts: the session never creates them and `:root[data-reduced-motion]` plus the media query zero every animation | Honoured in logic and in CSS, so a missing media query cannot bring motion back |
| D23 | Original celebration: a ring and a spray of bubbles in the merged tile's colour at the merge cell (a gold, larger ring for tier 6 and up), and a band of foam that sweeps the board when the tide recedes. Rising water pulses brighter | Sea language, drawn in code; nothing resembles another game's effects |
| D24 | The tide is a drawn layer: water fills the bottom `tide` rows with a drifting wave edge; frozen tiles get an ice outline and diagonal frost stripes, so the state is never colour-only. A tide meter above the board has 8 pips (one per swipe until the rise), the water depth in words, and a text line ("Tide rises in 5 swipes") | The mechanic is visible at a glance and readable by screen readers (`role=progressbar` with `aria-valuetext`) |
| D25 | Tile art is code-drawn: 15 two-tone glyphs (pebble, twin pebbles, pebble trio, spiral shell, clam, scallop, starfish, sand dollar, conch, nautilus, coral branch, pearl shell, anemone, wave crown, tide pearl) filled in the tile's ink colour with details cut out in the tile colour. Real art drops into `src/art/files/<slot>.webp` (slots `tile-1` to `tile-15`, `key-art`, `backdrop`, `daily-medallion`); a missing file keeps the glyph and nothing is requested from the network | G5 can replace art file by file without touching code |
| D26 | Numerals stay accessibility labels by default. Settings adds "Show numbers on tiles" (value in a corner chip in the tile colour) as an aid for telling finds apart | Honours the product decision while helping low-vision and colour-blind players |
| D27 | Three tile palettes: sea (teal ramp for tiers 1 to 8, coral ramp then a gold pearl for 9 to 15), colour-blind (a light-to-dark viridis-style ramp, steady luminance steps), high contrast (strong alternating hues) plus a darker UI token set. Every tile colour is fitted so its ink (near-black or white) reads at 4.5:1; a test checks all three palettes and all UI token pairs | Contrast is guaranteed by construction and by test, not by eye |
| D28 | Undo: one tap takes back one swipe, 3 per classic run, none on the daily board. The count is stored on the device (`meta.undosLeft`) so a reload cannot refill it; after a reload the last 3 swipes are rebuilt by replay, so undo still works | "1 per move, limited count" from the brief; the number is a knob in `save/meta.ts` (`UNDO_LIMIT`) |
| D29 | Save layout: the core `Save` (what cloud sync will carry) lives under `tide-tiles.save` through a kit save store whose parse is the core's `validateSave`; device-only state (intro seen, colour-blind palette, show numbers, undos left, the daily run's encoded swipes) lives under `tide-tiles.meta`; kit settings (sound, music, haptics, reduced motion, high contrast) under `tide-tiles.settings`. Writes are debounced 250 ms and flushed when the app pauses | Cloud sync in G4 can send the core save untouched; a broken meta can never block play |
| D30 | A classic run is resumed by replaying `run.moves` from `run.seed` (the core's save format); abandoning a run (New game over a saved run, Restart) counts as a played game; a finished run clears `run` and books score, best tier and swipes | Matches the core save schema from G1; no second state format |
| D31 | The daily board uses the UTC date (the server validates by UTC date): seed `core.dailySeed(utcDate)`, one attempt per day. Opening it creates `meta.dailyRun {date, moves, finished}`; a started run is resumed, never restarted; game over banks the score in `save.daily[date]` and closes the day; a stale unfinished run from an earlier day is dropped. The encoded swipes stay in `dailyRun` for G4's leaderboard submit | One attempt cannot be dodged by leaving the screen, and G4 needs the move list |
| D32 | Streak = consecutive UTC days with a banked daily score, ending today or (while today is open) yesterday; best streak is the longest run in the 60-day history | Derived from `save.daily`, nothing extra to sync |
| D33 | Sound is synthesized with WebAudio oscillators (no files, no network): 11 short cues; haptics: light impact on a merge, medium on a big merge, warning on a tide rise, success on a recede or win, error on game over. Both follow the settings | G3 may swap in sampled audio; the feedback interface (`emit(event)`) stays |
| D34 | Layout: one column for portrait phones (stats, tide meter, board, sized by width and by `100dvh`), two columns in landscape or at 1024 px and wider (panel left, board right, board up to 640 px); safe-area padding; 44 px targets (a `min-height` and `min-width` rule on every control); the body never scrolls sideways. A real-browser audit (`apps-games/tide-tiles/test/tools/layout-audit.mjs`) checks 6 viewports from 360x640 to 1280x800 | Acceptance: no horizontal overflow at 360 px, 44 px targets |
| D35 | Screen readers: the visual tiles are `aria-hidden`; the board is a labelled group with a hidden 4x4 table whose cells read "Row 2, column 3: Scallop, value 64, under water"; one polite live region announces each swipe, merges, tide changes, undo and game over; four hidden-until-focused move buttons swipe too | Swiping is not possible for every player |
| D36 | The Account entry in Settings is a seam: `src/online/seam.ts` exports `accountEntry.enabled = false`; G4 turns it on only with the online config. No code in the app imports `arcade-online` or Firebase yet, and a test scans the source for network APIs | Offline-first; clean seam for G4 |
| D37 | Win: reaching tier 10 shows a one-time sheet (keep sliding or finish); the run continues otherwise | Matches `isWon` being a milestone only (D15) |

### G2 measurements and evidence

- Evidence: `.agents/resources/2026-12-13/merge-games/tide-tiles/G2/` (`screens/` one screenshot per screen at six viewports, `play/` merge, tide, resume and game-over frames, `layout-audit.json`, `play-audit.json`).
- Re-run the audits from `apps-games/tide-tiles` with Bun: `bun test/tools/layout-audit.mjs --shots <dir>` and `bun test/tools/play-audit.mjs --shots <dir>`.
- Balance (Q5): the play-audit's fixed left-down-right-up pattern ends a run in about 35 swipes; the core's lookahead bot median stays about 70. No constant was changed.

### Art (workflow milestone G3, 2026-12-13)

| # | Decision | Why |
|---|---|---|
| D38 | Art direction "tidepool lacquer": moonlit abyss-teal sea, glossy lacquered rounded-square tiles with a thin foam-cream rim, one upper-left highlight, a small scalloped foam crest as the signature accent; palette in `.agents/resources/2026-12-13/merge-games/tide-tiles/G3/generation/art-bible.md`. No text, no pure black or white, no faces | Original, matches the teal and coral theme and the app palette, readable at small sizes |
| D39 | Each of the 15 tile images is a full rounded tile (own rim, highlight and tier colour) filling its canvas edge to edge with transparent corners, holding one smooth sea find that matches `tile.<n>` in `copy/common.ts` | The art then works in every palette (sea, colour-blind, high contrast) and sits inside the 12 px rounded tile body without a visible sliver; the value badge stays readable at the bottom right |
| D40 | Codex `image-gen` produced every accepted slot; OpenArt was not needed. Three slots needed a second Codex round (app icon, daily medallion, tiles 1-5), see `assets-index.md` | Brief rule: Codex first, OpenArt only after two rejected rounds or a Codex failure |
| D41 | Tile sheets are generated five at a time (three sheets) and cut by connected alpha shapes; shipped at 192x192 WebP q82 (5 to 10 KB each, cap 40 KB). Key art ships at 640x400, the backdrop at 860x1864, the medallion at 168x168; larger masters live in `resources/` | 2x display size per slot; small bundle; consistent look across a sheet |
| D42 | Splash (2732) and the board backdrop (1290x2796) are upscaled from Codex's 1254 px and 759x2072 outputs (backdrop also centre-cropped to the phone aspect). Both are smooth, low-detail art, so the upscale is not visible; recorded here so nobody expects native resolution | Codex output size is fixed at about 1254 px |
| D43 | The adaptive icon background is a solid `#0F4256` made by `scripts/convert-art.ts`, not generated art | Android adaptive icons need a background layer; a flat colour matching the icon sea is the safest |
| D44 | The code-drawn glyphs, hero and wave backdrop stay as fallbacks (`ArtImage` shows them when a file is missing or fails to load); verified by blocking the files in a browser | Offline-first; a missing asset never breaks a screen |

### Online (workflow milestone G4, 2026-12-13)

| # | Decision | Why |
|---|---|---|
| D45 | `src/online/seam.ts` is gone. `src/online/online.ts` builds one `ArcadeOnline` (`gameId` from the core) from the `VITE_*` variables and puts it in `AppEnv.online`; it is the only app file that calls `fetch`. Settings shows the Account section, and the Daily screen shows the leaderboard, only when `online.configured` is true; otherwise no online element is rendered at all (checked by test on four screens and by a scan for `ao-` classes) | Offline-first: without env config the app is the G3 app, byte for byte in what the player sees |
| D46 | Account entry: a row in Settings opens the shared `AccountSheet` (Apple and Google sign-in or linking, sign out, delete account with two confirmations and an optional "also erase this device"). `AccountEntry` adds Android back handling (the router interceptor closes the sheet first) and returns focus to the row; the cloud-save chip (`SyncBadge`) sits next to the row and on the Daily screen | Same sheet in all five games; the app only adds the platform glue |
| D47 | Start and resume: `boot` loads the local state, then calls `online.start()` without awaiting it; `lifecycle.onResume` calls `online.resume()`; a finished run calls `online.afterGame()`. Every call is wrapped so a failure is swallowed; sync status shows in the chip | Play never waits for the network and a network error never reaches the player as a broken screen |
| D48 | Cloud save merge (`src/online/merge.ts`): best score, best tier, games played and total swipes keep the higher value; banked daily days are united (a day on both sides keeps the higher score; newest 60 days kept); the saved run is the newer one. The merge never asks the player: it answers `local` or `server` when one side already holds everything, else `merged` | Every field only grows, so the max/union result loses nothing; asking would block a player who only changed device |
| D49 | "Newer run": the save with more played games holds the later run (a run belongs to the game after the finished ones, so an older run is already over on the other device); with equal games played the run with more swipes wins; a tie keeps this device. There is no timestamp in the core save, and none was added | Deterministic and testable without changing the core save format |
| D50 | The daily result goes to the server from `session.finish` through `SessionDeps.onRunEnded({date, moves})` with `moves = core.encodeMoves(swipes)`, the same string kept in `meta.dailyRun.moves`; the shared client queues it when offline and retries with backoff and on every start and resume. Classic runs and abandoned runs submit nothing | The server replays the move list with the core, so the submitted string has to be the core's encoding (tested against the fake server's `core.replay`, and against the real arcade dev server in a browser) |
| D51 | Device-only state (`meta`: onboarding flag, palette, show numbers, undos left, the daily run) is not synced. The banked daily score is in the core save, so a board finished on one device closes the day on the other after the next sync | Meta is per-device by design (D29) |
| D52 | Wipe: "also erase my progress on this device" in the delete flow calls `services.resetProgress()`, which keeps the settings and device switches; without the tick the local save stays | Matches the chess account flow |
| D53 | Display name: the leaderboard shows the server's default name for each player; there is no name editor in v1 (`online.setDisplayName` exists in the client) | Out of the G4 scope; chess has a username flow that the arcade games do not share yet |

### G4 evidence

- `.agents/resources/2026-12-13/merge-games/tide-tiles/G4/`: `vitest.log`, `browser-check.mjs` (the Playwright script) and screenshots from a real browser run against `packages/api/scripts/arcade-dev-server.ts` with `VITE_ONLINE_FAKE_AUTH=1`. The log of that run: exchange, profile, save GET/PUT, leaderboard, daily POST (all 200, the server replayed the swipes), save sync again after the run, leaderboard with the player at rank 1. The fake sign-in has no Apple or Google, so the sheet shows the guest state and Delete account (the Apple/Google paths are covered by tests with a scripted linker).
- With the dev server stopped the same run is fully playable: the game banks the daily score locally, the chip reads "Offline, will retry" and the leaderboard card says it needs a connection.


### Browser tests (workflow milestone G5, 2026-12-13)

| # | Decision | Why |
|---|---|---|
| D54 | Playwright suite in `apps-games/tide-tiles/e2e` (config `playwright.config.ts`): Vite on 4031 with `VITE_API_BASE_URL` and `VITE_ONLINE_FAKE_AUTH=1`, the arcade dev server (`packages/api/scripts/arcade-dev-server.ts`) on `ARCADE_API_PORT=4131`, Chromium, one worker. Two projects, `phone-390x844` (touch, scale 2) and `desktop-1280x800`; every spec runs on both. 30 tests: tour, how to play, credits, settings persistence, full game, tide mechanic, undo, resume, daily plus leaderboard, two ranked players, cloud save to a second device and back, account deletion (with and without erasing the device), offline | The acceptance list of the milestone; the same shape as the chess suite |
| D55 | The test player is a deterministic bot (`e2e/bot.ts`): it reads the board from the page, rebuilds a core state and takes the best of a two-move look-ahead over the real rules, then sends a real input event (a mouse drag on the board for the phone project, an arrow key for desktop). A seed in the page (`Math.random` fixed) makes a new run the same board every time (seed 7 is a 140-swipe game that goes through both tide rises and a recede) | Reproducible without a test-only switch in the shipped app |
| D56 | Fake sign-in has no Apple or Google buttons, so "two devices" are two browser contexts that share one fake guest id (`e2e.<uid>`): the cloud save round trip, deletion and the daily leaderboard are tested end to end through the real arcade routes, which replay the daily swipes with the core | The Apple and Google paths stay covered by the unit tests with a scripted linker (G4) |
| D57 | Every screenshot goes through `expectNoSideScroll`: no element may be scrolled sideways and neither the page nor `.tt-outlet` may be wider than the window | Found by the first run: the screen-reader board table (`.tt-sr`) was 847px wide, so focusing the Paused sheet scrolled `.tt-outlet` 16px to the left on a phone. `.tt-sr` is now anchored with `right: 0`, which cannot grow the scroll width |
| D58 | Credits copy now says the sea finds, backdrop and key art are original artwork made with an AI image tool and checked by hand (the old line said all art was drawn in code, which has not been true since the art milestone) | The credits must not misstate how the art was made |

### G5 evidence

- `.agents/resources/2026-12-13/merge-games/tide-tiles/G5/`: `playwright-run.log` (the run summary, 30 passed), `phone-390x844/` and `desktop-1280x800/` with a screenshot of every screen: onboarding (3 steps), home, game start, mid-play, tide one row and two rows under water, game menu, game over, daily before, playing, result, leaderboard (one and two players), statistics (also after a sync), settings (default and changed), how to play (top and bottom), credits, account sheet, delete flow (two steps), and the offline game, settings and daily.
- Observations, not changed in this milestone: after "Delete account" without "also erase this device" the device keeps its progress and the next start uploads it again as a new cloud profile (an `arcade-online` behaviour); the shared leaderboard shows scores without a thousands separator while the game uses one.

### Packaging and release readiness (workflow milestone G6, 2026-12-13)

| # | Decision | Why |
|---|---|---|
| D59 | The native projects were created with `cap add ios` and `cap add android`, then given the chess shape: the iOS project is generated by XcodeGen from `ios/App/project.yml` (`bun run ios:project`), so `project.pbxproj` is never edited by hand. Settings: bundle id `app.w3dev.tidetiles`, team `54GU9HH6YU`, automatic signing, `MARKETING_VERSION` 1.0.0, `CURRENT_PROJECT_VERSION` 1, iOS 15 minimum, SPM through `CapApp-SPM` | Same flow as chess; one place to change signing and version |
| D60 | iPhone only (`TARGETED_DEVICE_FAMILY` 1), portrait only (Info.plist, `UIRequiresFullScreen`, Android `screenOrientation`). Chess targets iPhone and iPad; this game skips iPad to avoid the iPad screenshot sets | Owner asked for portrait on iPhone; reversible (open question Q17) |
| D61 | Sign in with Apple through `App.entitlements`. Google needs a URL scheme: `Info.plist` holds the placeholder `com.googleusercontent.apps.REPLACE_WITH_REVERSED_CLIENT_ID`, filled in TestFlight mode. `GoogleService-Info.plist` is gitignored (repo rule) and `GoogleService-Info.plist.template` is committed with `REPLACE_WITH_*` values only (chess commits real ids in its template; this game does not because no Firebase app exists yet). The build phase copies the plist when present and warns when missing | No Apple or Firebase resource is created in build mode |
| D62 | `PrivacyInfo.xcprivacy` declares only what the online features send: User ID and Gameplay Content (both linked, App Functionality, no tracking) and UserDefaults reason CA92.1. Chess also lists Other User Content (a typed nickname) and Product Interaction; this game has no typed text (D53) and no analytics | The manifest must match the store privacy labels and the code |
| D63 | Icons and splash come from the accepted art in `resources/` through `capacitor-assets generate --android --ios` (`bun run brand:assets`). That tool writes the splash as truecolour PNGs (35 MB at ten Android densities and three iOS scales), so `scripts/shrink-splash.ts` re-encodes them as dithered 256-colour palettes (13 MB, checked by eye). Stale placeholder splash files that `cap add` leaves in `Splash.imageset` were deleted. The launch screen and the Android theme use the brand colour `#0B2A3A`; the adaptive icon background is `#0F4256` | Repo size; no launch flash of white |
| D64 | No alternate app icons (chess has five). One icon, no native plugin code: `SceneDelegate.swift` is the stock Capacitor file | Out of scope for v1 |
| D65 | Versions: iOS 1.0.0 (1), Android `versionName` 1.0.0, `versionCode` 1 | Owner instruction |
| D66 | The Android project could not be compiled here: Capacitor 8 requires JDK 21 and only JDK 11 and 17 exist on this machine (`error: invalid source release: 21`). The project is generated and synced; compile in CI or Android Studio (Q15) | Environment limit, recorded rather than hidden |
| D67 | Store copy, privacy answers and name candidates are in `store-listing.md` and are asserted by `apps-games/tide-tiles/test/release/storeListing.test.ts`; native project identity, version, signing, entitlement, URL scheme placeholder, no committed build output or secrets are asserted by `test/release/nativeProject.test.ts` | Copy and code cannot drift apart silently |
| D68 | Name candidates: Tide Tiles (working), Brinebound, Ebbline. The G1 idea Tidemark Tiles is the spare (Q1) | Owner confirms at the gate |

### G6 evidence

`.agents/resources/2026-12-13/merge-games/tide-tiles/G6/`: `cap-sync.log`, `debug-build.log` (simulator Debug build, succeeded), `release-archive.log` and `archive-info.txt` (unsigned Release archive, succeeded: bundle id, 1.0.0 (1), iOS 15.0), `vitest.log`, `qa-checklist.md` (owner QA checklist). Build products live outside the repo in `/Users/ashutosh/Dev/W3DevMobile/aqf-art-inbox/merge-games/tide-tiles/{DerivedData,build}`. Nothing was uploaded and no Apple, Firebase or store resource was created.
