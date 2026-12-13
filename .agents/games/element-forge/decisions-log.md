# Element Forge — decisions log

Dated owner and design decisions with rationale. Newest section last. A change to any number or rule
in the other files is a new entry here, in the same commit as the code.

## 2026-12-13 — owner decisions (final, do not reopen)

See the table in [`product.md`](product.md) (O1 to O8).

## 2026-12-13 — milestone B1

| # | Decision | Rationale |
|---|---|---|
| D1 | Working name "Element Forge", slug `element-forge`, registry id `element_forge`, appId `app.w3dev.elementforge`, dev port 4035 | Fixed by the epic brief; the name is read only from `apps-games/element-forge/src/brand.ts` |
| D2 | The core is a stub implementing the full `GameCore` contract so the server, app and tests can be wired in parallel | Later milestones replace the stub without changing the surface |
| D3 | The `GAME_ID` is the slug `element-forge` (also the API path segment and the daily seed namespace) | One id everywhere |

## 2026-12-13 — milestone G1 (headless core)

| # | Decision | Rationale |
|---|---|---|
| D4 | The chain is Pebble, Sand, Glass, Lens, Prism, Crystal, Geode, Sapphire, Starglass, Moonstone, Sunstone, Forge Heart (12 tiers, slugs in `product.md`), stored as data in `src/elements.ts` | Continues the pitch's pebble to crystal run with a plain-stone-to-gem arc that is easy to draw as small illustrated objects; no number is shown on a tile and no name or order is borrowed from an existing game |
| D5 | Cell encoding: 0 empty, 1..12 material (tier + 1), 13 catalyst; moves are directions 0 up, 1 right, 2 down, 3 left | Plain JSON states, one character per move in `encodeMoves`; the catalyst needs no extra state |
| D6 | Pairs merge starting at the edge tiles slide to, once per tile per swipe; two Forge Hearts do not merge | Standard predictable merge order; a capped chain keeps tiers inside the 12 element bits of the book |
| D7 | Points to forge tier `t` are `5 * t * (t + 1)` (10, 30, 60 ... 660); a pebble is worth 0 because it is never forged | Rises faster than the tier count so deep merges matter, but stays small enough for a leaderboard; a table in data, not a formula in code |
| D8 | Spawn: one per legal move, a Sand 1 time in 10 (`SAND_ONE_IN`) else a Pebble; the cell is drawn first, then the material | Classic pace, seeded and fully replayable |
| D9 | Catalyst cadence: the spawn after moves 25, 50, 75 ... is the catalyst and replaces that move's material spawn (still exactly one spawn per move) | Matches "appears every 25 moves" without a second spawn that could overfill the board |
| D10 | Catalyst rule: it merges with any material (upgrade one tier, catalyst consumed, points of the new tier), counts as that tile's merge of the swipe, never merges with another catalyst; against a Forge Heart it is consumed for a flat 50 points and the tile stays | Upgrade capped at the last material as the epic brief says; consuming it keeps a stuck catalyst from clogging the endgame |
| D11 | Full board and catalyst: a legal swipe always frees a cell, so the spawn always has room; no special case is needed. A full board with a merge available is not game over | Proved by the property tests (one spawn per move over 480+ games) |
| D12 | Win = forging the Forge Heart (once, `win` event); play continues. `best` of the contract is the highest tier reached | The endless mode keeps scoring; tier is the second leaderboard number |
| D13 | Collection book: `State.discovered` (per game) and `Save.book` (profile) are 12-bit masks; `recordGame` ORs them, `newDiscoveries` tells the UI which are new | Masks merge trivially for cloud sync and cost nothing in JSON |
| D14 | `SAVE_VERSION` is 2: `{ best, bestTier, games, book, catalysts }`; v1 (B1 stub, `{ best }`) migrates through `SAVE_MIGRATIONS[1]`; `mergeSaves` takes the max of counters and ORs the book | Satisfies the contract's migration hook; conflict resolution never loses progress |
| D15 | Undo is a client-side `Run` (`startRun`, `playMove`, `undoMove`), 3 per game, past states kept in memory; `Run.moves` only holds standing moves | The contract has no undo; replays must never contain undone moves. Undo cannot re-roll a spawn: the same state always yields the same spawn |
| D16 | Daily board: `dailySeed(date)` = FNV of `element-forge:daily:<date>`, no options; the leaderboard ranks the replayed score, `dailyRequiresFinish` stays true (a game is finished when no swipe is left) | Fixed by the arcade API; a finished game is long enough that it cannot be faked by stopping early |
| D17 | Difficulty probe (corner-bot, 30 seeds): games last 115 to 447 moves and reach Geode to Starglass (tier 5 to 8) with about 10 catalysts per game; reaching the Forge Heart needs deliberate play and catalysts | Tuning stays open for G3 if play-testing says the win is out of reach; the lever is `CATALYST_EVERY` in `elements.ts` |

Store names: three original proposals are in [`open-questions.md`](open-questions.md) (Q1).

## 2026-12-13 — milestone G2 (offline client)

| # | Decision | Rationale |
|---|---|---|
| D18 | The daily board is keyed by the **UTC** date (`utcToday`), not the device date | The core's `dailySeed(utcDate)` and the leaderboard window are UTC; one key everywhere means the board a player sees is the board the server will replay |
| D19 | The daily board has no undo (classic keeps 3) and "End this game" uses the day up | "One attempt per day": undo plus a reload would let a player retry a move. Undo is not part of a replay, so the leaderboard is unaffected either way |
| D20 | A run is stored as `{ seed, moves, undosLeft }` and resumed by replaying the moves with the core | The core is deterministic, one character per move keeps the save tiny, and a corrupt run is detected because it must replay validly |
| D21 | The collection book (`profile.book`) is updated after every move, the rest of the profile (best, games, catalysts) when a game ends or is abandoned | A found element should never be lost to a closed tab; `recordGame` ORs the same mask later, so nothing counts twice |
| D22 | "New game" while a run exists asks first and counts the old run as played; the home screen never holds two classic runs | Abandoned games stay visible in statistics, and one stored run keeps resume simple |
| D23 | Colour-blind friendly tiles are a separate switch from high contrast (kit has only `highContrast`); it is stored in `element-forge.prefs` | The kit settings schema is fixed; the two switches combine (high-contrast interface with colour-blind tiles) |
| D24 | Colour-blind mode prints the element name on each tile and uses an Okabe-Ito based palette; the normal palette relies on the drawn objects, never on colour alone | Tier must be readable without hue; no numbers are used (a number on a tile would make the chain read like a number game) |
| D25 | Sounds are synthesised with Web Audio (`feedback/sfx.ts`), no audio files; haptics use the kit driver (light on a merge, medium for tier 5 and up, success on a discovery, error at the end) | No licences to track; G3 can add music or samples later through the same `Feedback` |
| D26 | Fonts: system stacks only in G2 (`ui-rounded`, Avenir Next, Trebuchet, system-ui) | Bundled OFL fonts and their `OFL.txt` are a G5 (brand) decision; every text colour pair is already contrast-tested |
| D27 | The first-launch introduction is a modal sheet over home, not a route | The home screen (and its single `h1`) is always there, back handling and focus come from the kit sheet |
| D28 | The "Account" card in settings renders only when `AppEnv.AccountEntry` is set; G2 never sets it | A clean seam for G4; offline builds show nothing |
| D29 | Tile art slots (`src/art/slots.ts`, `TILE_ART_FILES`) are empty; every tile is drawn in code | G5 drops files into `public/art/tiles/` and lists them; a broken image falls back to the drawing |
| D30 | The result sheet shows "elements found this game" (popcount of `State.discovered`) instead of a list of new book entries | It is exact after a resume; the "new in your book" moment is the toast during play |

## 2026-12-13 — milestone G3 (generated art)

| # | Decision | Rationale |
|---|---|---|
| D31 | Art direction "ember workshop" ([`art-bible.md`](art-bible.md)): glossy ember-orange rounded tile with a faceted crystal gem as the brand mark, dark forge-charcoal surroundings, sculpted enamel objects with an ember-ink contour | Matches the existing palette (`#1E1B1A`, `#FF7A45`) and the game theme; original, no resemblance to a known tile-merge look |
| D32 | Tile art is the material object only (transparent, 256 px WebP), drawn on the game's own coloured tile; `TileArt` keeps the code drawing as fallback | The three palettes (normal, high contrast, colour-blind) keep working because the fill stays in CSS; the ink contour and mid-value interiors read on pale and dark fills |
| D33 | The 13 objects were generated as three transparent sprite rows and split by `scripts/split-sheet.ts` (largest shapes kept, specks removed by a morphological opening) | Three generations instead of 13 keep the set stylistically consistent and avoid the slow single-object transparent runs seen in the dry run |
| D34 | The app icon and key art were re-briefed once (round 2); sheets B and C once (round 2); everything else was accepted in round 1; OpenArt was not used | Rubric rejections: icon facet looked like a peeling corner; key art round 1 was photoreal; sheet B and C round 1 had facet flecks and embers glued to the objects |
| D35 | The adaptive icon foreground is scaled to 91% of the generated frame and the adaptive background is a flat `#1E1B1A` written by the script (recorded as not generated) | Keeps the tile inside the 66% safe zone; a flat colour needs no generator |
| D36 | Shipped scene art: key art 1600x1000, backdrop 1290x2796, medallion 512 (WebP q82, all under 75 KB); the feature graphic is a WebP outside the bundle plus a JPEG for store upload | Well under the 400 KB cap; the Play feature graphic accepts JPEG |

## 2026-12-13 — milestone G4 (online)

| # | Decision | Rationale |
|---|---|---|
| D37 | `AppEnv.online` (an `ArcadeOnline` for `gameId "element-forge"`) replaces the G2 `AccountEntry` seam. It is set only when `readOnlineConfig` finds a backend and a way to sign in; otherwise it is undefined and no online UI renders | One check (`env.online`) hides the account card, the sync badge, the leaderboard and the online credits line; with no config nothing touches the network or the storage |
| D38 | The cloud save is the core `Save` (`profile`: best, bestTier, games, book, catalysts), not the whole app save. The local app save stays the source of truth: sync reads `store.get().profile` and replaces it only through `store.update` | The server validates uploads with the core's `validateSave`, so the payload must be the core save; the in-progress run, streak and settings are device state |
| D39 | Merge (`src/online/merge.ts`) is the core's `mergeSaves` (max of every counter, union of the collection book) wrapped to return `local`, `server` or `merged`, never `ask` | A profile only ever grows, so two devices always have a lossless merge and the player is never asked. There is no in-progress game in the cloud save, so "newer in-progress game" does not apply: a run stays on the device that is playing it |
| D40 | The daily result is sent when a daily board ends (game over or "End this game") as `core.encodeMoves(moves)` of the stored run; `daily.submit` queues it when offline and retries on start, resume and after a game. The server replays the moves and computes the score, the app never sends one | One attempt per day; a lost network must never lose a result. Duplicates are harmless: the server keeps the better result of the player and day |
| D41 | `afterGame()` (cloud sync plus queue flush) runs after every ended game, classic or daily; start and app resume run `start()` and `resume()`. None of it is awaited by play | Offline-first: a slow or failing network is invisible during play |
| D42 | Account sheet, sync badge and leaderboard are the shared `@web-games/arcade-online` components; the app only adds the settings card and the daily-screen placement | Same UI and the same sign-in, linking and deletion behaviour in all five games |
| D43 | Account deletion keeps the local progress unless the player ticks "also erase on this device"; the wipe resets the app save but keeps the "onboarded" flag | Deleting an online account must not silently destroy offline progress |
| D44 | The credits privacy line switches to a version that mentions optional sign-in when online is configured | "Your progress stays on this device" would be untrue once a cloud save exists |
| D45 | Tests inject a fake `fetch`, a fake Firebase identity and a fake linker (`test/helpers/fakeApi.ts`) and default `onlineEnv` to `{}`; no real Firebase project is used and a developer's `.env.local` cannot change test results | Deterministic, offline, no secrets |

## 2026-12-13 — milestone G5 (Playwright web tests)

| # | Decision | Rationale |
|---|---|---|
| D46 | The browser suite (`apps-games/element-forge/e2e`, 33 tests in two projects: phone 390x844 and desktop 1280x800) runs against Vite on 4035 and the arcade dev server on 4135 with fake auth; nothing remote is touched | Same shape as chess and the other merge games; ports follow the `40xx`/`41xx` pairing |
| D47 | The bot (`e2e/bot.ts`) rebuilds a core `State` from the DOM (`data-tile`, `data-cell`, `data-tier`) and picks moves with a two-move look-ahead over the real core; policies `lookahead`, `naive`, `weak`. Input is a real key press (desktop) or a mouse drag across the board (phone) | The page and the rules are checked against each other on every move; the same seed gives the same game |
| D48 | Test hooks added to `src`: `data-tile`/`data-cell` on tiles, `data-stat` on the HUD and the statistics rows, `data-entry` on home entries, `data-daily-*` on the daily screen, `data-result-score` on the result sheet | Stable selectors that do not depend on copy |
| D49 | The home screen shows the key art banner and the daily screen shows the medallion (`ArtImage`, with the plain surface as fallback); wide screens (600 px and up) centre bottom sheets at 480 px | The G3 art was generated but not placed on any screen (open question Q2); full-width sheets looked broken on desktop |
| D50 | Tagline is now "Twelve materials, one Forge Heart" (was "Forge twelve materials from pebble to prism", but the chain ends at the Forge Heart, not at the prism); `text-wrap: balance` on the tagline | Copy bug found in the first screenshot review |
| D51 | A daily board that is ended early ("End this game") uses the day's attempt but is not ranked: the server only accepts finished boards (`dailyRequiresFinish`) and the client drops the rejected result. The suite asserts this | Documents the behaviour; the "End this game" confirmation already says the board counts as played |
| D52 | Keys pressed in the first frames after a screen opens can be ignored (Preact runs effects after the next paint), so the bot lets two frames and 120 ms pass before its first move | A harness timing detail, not reachable by a person |
| D53 | G6 native projects: `cap add ios` and `cap add android` in `apps-games/element-forge`, then the iOS project is generated by XcodeGen from `ios/App/project.yml` (copy of the chess approach; `project.pbxproj` is committed but never hand-edited: edit `project.yml`, run `xcodegen generate`). Bundle id `app.w3dev.elementforge`, team `54GU9HH6YU`, automatic signing, `MARKETING_VERSION` 1.0.0, `CURRENT_PROJECT_VERSION` 1, portrait only, Sign in with Apple entitlement, Info.plist Google URL scheme placeholder `com.googleusercontent.apps.REPLACE_WITH_REVERSED_CLIENT_ID`, `GoogleService-Info.plist` gitignored with a committed `.template` of placeholders | Same shape as chess so a TestFlight build needs only the Firebase plist and the URL scheme value (open question Q11) |
| D54 | Differences from chess on purpose: no alternate app icons (single AppIcon, no custom Swift plugin, `SceneDelegate` stays the Capacitor default), the privacy manifest `PrivacyInfo.xcprivacy` is listed in `project.yml` so it is bundled (chess's is not), and it declares only User ID and Gameplay Content (the app has no display-name field, Q8, Q13) | The listing and the manifest must match what the app really collects |
| D55 | Brand colour of the native shells is `#1E1B1A` (`GAME_BACKGROUND`): launch storyboard, Android theme and adaptive icon background, Capacitor `backgroundColor` and StatusBar (the skeleton had `#2A1410`, which matched no web surface) | One colour on web and native, no flash at launch |
| D56 | Icons and splash come from the accepted G3 art (`resources/*.png`) through `capacitor-assets generate --android --ios`; `scripts/optimize-native-art.ts` then shrinks the splash images (iOS 1366 px palette PNG, Android palette PNG, about 9.7 MB for all 32 instead of 55 MB and 29 MB) and writes the adaptive icon background colour; the 1024 px App Store icon is untouched. `bun run brand:assets` runs both | Keeps the repo and the app small, no manual steps |
| D57 | Android: `versionCode 1`, `versionName "1.0.0"`, portrait lock in the manifest, `INTERNET` the only permission; only a debug build is configured, no release signing (Q12) | Matches the store listing "Permissions" row |
| D58 | Store listing finalised: name candidates Element Forge (working), Glimmerforge, Cinderglass (spare Kiln & Crystal), subtitle "Merge pebbles into gems", category Games > Puzzle, 4+ / Everyone, privacy labels User ID and Gameplay Content only, privacy and support URL paths `/arcade/element-forge/privacy` and `/arcade/element-forge/support`; `test/release/storeListing.test.ts` asserts lengths, claims and the match with code, `test/release/nativeProject.test.ts` asserts the native project settings | Release readiness is tested, not just written |
| D59 | Local builds only: Debug simulator build and an unsigned Release archive (`CODE_SIGNING_ALLOWED=NO`) with derived data under the art inbox (`aqf-art-inbox/merge-games/element-forge/`); nothing is uploaded and no Apple or Firebase resource is created | Owner decision O8 |
