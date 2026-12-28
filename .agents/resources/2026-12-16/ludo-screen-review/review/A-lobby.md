# Review A: Lobby, onboarding welcome, profile entry

Group: LOBBY + ONBOARDING + PROFILE ENTRY. Read-only review, 2026-12-16.

Looked at:
- Ours: `ours/01-lobby.png` (iPhone, 1170x2532 px = 390x844 pt at 3x), `ours/00-onboarding-welcome.png`, and `.agents/resources/2026-12-12/build6-phone-check/01-lobby.png` (same layout, fresh profile: 0 coins, 0 diamonds, level 1).
- Competitor (Ludo Star, Android, 1080x2400): `01-game-menu/*` (3 shots), `02-player-profile/*` (3 shots), `03-game-setting/*` (Home dimmed behind the modal).
- Code: `apps-native/games/ludo/lib/src/screens/home_lobby_screen.dart` (`_ProfileHeader` L1502, `_LobbyCard` L1844, column build L1301-1446), `widgets/ludo_wallet_hud.dart`, `screens/onboarding_welcome_screen.dart`, `screens/mode_setup_sheet.dart`, `screens/store_launcher.dart`.

All percentages below are share of full screen height unless stated. Measurements come from pixel positions in the screenshots (rounded). Anything marked (inference) was not verified on a device.

---

## 1. Lobby (`ours/01-lobby.png`)

### 1.1 What ours does well (keep)

- The vortex galaxy background and the logo make a strong first frame. The lobby is the best looking screen in the app. Keep the art, keep the logo scale (about 80% width, 8-17% height).
- The four hero illustrations (robot, hand with phone, hearts pins, globe) are clear, on-brand and read as four distinct modes at a glance. Keep them; the art needs no rework.
- Navy panel plus gold border is consistent with the rest of the app, and white titles in the Lilita display font are very legible against the navy panel.
- The four tiles sit in the lower 60% of the screen, which is the natural thumb zone. Big targets (about 165 x 250 pt each) make it hard to mis-tap.
- The red dot on the gift button is the right idea (a reason to open Rewards), and the daily reward auto-opens once per day (`daily_reward_auto_open.dart`).
- Offline modes are never disabled, so a player with no network always has two working tiles.

### 1.2 Concrete problems

Hierarchy and the main action
1. **No primary action.** All four tiles are the same size, colour and weight (each about 30% of height). The two modes most players want (a quick match vs computer, or online) have no more weight than "Pass N Play". There is no "Play" button on the screen.
2. **Two taps minimum to start any game.** The tile opens `ModeSetupSheet` (a bottom sheet) and then you press Start in the sheet. The sheet resets to Classic / 4 players / medium bots every time (`_ruleset = classic`, `_playerCount = 4` in `_ModeSetupSheetState`, no persistence found by grep). A returning player who always plays "Quick, 2 players, Hard" re-enters this every session.
3. **Resume card pushes the grid.** `_ResumeCard` / `_OnlineResumeCard` are inserted into the same column above the tiles (L1319-1331), so the tiles shrink when a match is in progress and the "continue" action (the most important one for that player) is a thin banner, not the hero.

Density and empty space
4. **Tiles are about 45% empty inside.** Each tile is 750 px tall with content (art, title, subtitle) spanning about 380 px, so roughly 7% of screen height of dead panel sits above the art and 7% below the subtitle in every tile. The grid takes 61% of the screen but carries four words of information. Meanwhile there is nowhere to put reward, resume or status information.
5. **Title baselines do not line up across a row.** "Computer" sits at y=1315 and "Pass N Play" at y=1305 (about 3 pt); "Play with Friends" at 2108 vs "Online" at 2105. Cause: `FittedBox` scales each column to its own natural height, and the two-line subtitle on Pass N Play ("Share this device, take turns") changes the stack height. Small but visible in a row of equal tiles.
6. **Subtitles are small** (`LudoTextStyles.caption`, 12 sp) inside a 165 pt wide tile, next to a 20 sp title. On a 390 pt screen the 12 sp white-on-navy line is the weakest text on the screen.

Header, currency and navigation
7. **Header is 13% of the screen and carries mostly buttons.** Three identical gold icon-only squares (gift, settings, store, each 48 pt) with no labels. The store is a gold shop-awning icon, which is not an obvious "shop" glyph to everyone. Gift/settings/store sit at 17-24% of screen height, the hardest part of a tall phone for a thumb. The most-used button (store, for a monetised game) is the farthest from the thumb.
8. **Name truncates even though there is room.** "Player1..." is cut to 8 characters (`overflow: ellipsis` in `_ProfileHeader`) because three 48 pt buttons share the row; the row has to give the name about 110 pt. The comment in code says this was the reason the wallet chips were moved to row 2.
9. **The wallet row is right-aligned and orphaned.** The chips (16450 coins, 10 diamonds) and the level badge "5" are pushed to the right on a second row, leaving the area under the avatar empty. The level badge (32 pt circle) is detached from the avatar it belongs to. The XP sliver is 5 pt high with no numbers, so progress ("how close to level 6?") cannot be read.
10. **Currency chips are small and inert.** 14 sp text, 18 pt icon, no thousands separator ("16450"), and no "+" button, so running low on coins gives no path to the store from where the number is shown. Chip width changes with the digits, shifting the neighbouring chip.
11. **Avatar and name are not tappable.** There is no profile screen to open (confirmed in the inventory: profile is only name + avatar picked at onboarding). Level, XP and stats are not reachable from anywhere.
12. **Fresh-profile state shows 0 / 0 / Level 1** (build6 shot) even though a new player is granted 5,000 coins + 20 diamonds (`economy-config.ts:181`). Either the wallet had not synced when the shot was taken or the grant is delayed; either way the first lobby frame misses the "free gift" moment (inference: the grant is claimed on first sync; the exact timing was not verified).

Feedback and juice
13. **No motion on the lobby (inference from code).** No animation controllers or implicit animations exist in the lobby build (I grepped for AnimationController / TweenAnimationBuilder / AnimatedScale in `home_lobby_screen.dart`: none). Tiles use a bare `InkWell` inside a `Material(color: transparent)` with an opaque `LudoPanel` child (L1877-1883). An ink splash paints on the Material *under* the opaque panel, so press feedback is probably invisible (inference: not verified on device). `Ludo3dButton` (already in the repo) has a press scale, but the tiles do not use it.
14. **The gift badge is a static 16 pt red dot** with no count and no motion. Nothing signals "this is worth tapping" apart from a tiny dot at the screen's far corner.
15. **No timers, no counts, no states.** Nothing on the lobby says anything time-based: no "next daily reward in 9h", no "match in progress", no new-item markers on the store. (Event timers need event features that do not exist yet; see the study. The only timer we can honestly show today is the daily reward reset.)

Consistency
16. The online tiles go to 50% opacity with a "Coming soon" pill when unavailable (`_LobbyCard`, `enabled`), but tapping does nothing and says nothing, so a player cannot tell if it is broken or temporarily offline.

### 1.3 What the competitor's equivalent does better (pattern, not art)

Competitor Home (`01-game-menu`, 1080x2400):
- **Top bar is one row at 2.5-11% of height:** avatar with the level/XP badge overlapping its lower edge (the number is shown as "x / y", so progress is readable), then three currency pills, then a gear. Each currency pill has a "+" button on the pill itself (the plus is part of the pill, overlapping its left icon). Level, XP and two currencies in about 8.5% of screen height. Ours uses 13% for fewer data and no "+".
- **Persistent bottom navigation, 92-100% of height** (5 labelled destinations: Shop, Friends, Home, Clubs, Chest). The current tab is raised and larger. Each non-active tab carries its own badge count (red or green, numeric). Navigation lives in the thumb zone and every destination has a label under its icon. Ours puts store, rewards and settings top right, unlabelled.
- **Modes are a horizontal carousel at 73-88%** (about 15% tall tiles, sitting directly above the nav). A small segmented control (Public / Private) at 67-70% switches between sets. Play modes are in the strongest thumb position, but each tile is small and carries a name only.
- **Rails of timed/free entries at the edges** (a top row of 5 square tiles at 11-19%, plus left and right rails at 20-51%) each with a label strip ("Free!", "New!", a countdown) or a numeric red badge. Honest caveat: this is 13 tappable entries above the fold, the centre of the screen (about 51-67%) is empty apart from a faint watermark, and several of the entries are paid offers. Strong for re-engagement, but it is dense and we have no events/free/collection content to fill it. **We should copy the pattern (badges, labelled bottom nav, + on currency, progress numbers) and not the rails.**
- **Profile is one tap from the avatar** (`02-player-profile`): a modal sheet with name + edit, rank, trophies, equipped dice, status, stats, player ID with copy. Ours has no equivalent.
- The competitor needs more than one tap to start a match too (mode tile, then a setup screen). So a "one tap to Play" hero is something we can do better than they do, not a copy.

### 1.4 Changes for Ludo Vortex

Tags: [code] = Flutter UI with existing assets; [art] = new illustration/icon/animation assets; [server] = backend. Effort S/M/L.

| # | Change | Tag | Effort | Files |
|---|---|---|---|---|
| L1 | **Hero "Play" card** at the top of the mode area: one tap starts the last-used match config. Subtitle shows the config ("Classic, 4 players, vs Computer"); a small "Change" chip opens the existing setup sheet. Falls back to vs Computer when online is unavailable. When a resumable match exists the hero becomes "Continue match" with the current resume text (turns the thin banner into the main action). | code | M | `home_lobby_screen.dart` (new `_PlayHero`, replaces `_ResumeCard` / `_OnlineResumeCard` placement); `mode_setup_sheet.dart` (accept initial config, return it); new small store `state/ludo_last_match_config.dart` (SharedPreferences, like `ludo_profile_settings.dart`) |
| L2 | **Remember the last setup** in the sheet (ruleset, player count, bot difficulty, friends/online choice). Cuts repeat taps for every mode, not just the hero. | code | S | `mode_setup_sheet.dart` (`_ruleset`, `_playerCount`, `_seats` initial values), same store as L1 |
| L3 | **Shrink the 4 tiles to a 2x2 compact grid** (about 16% each instead of 30%), art left or top, title 16-18 sp, subtitle 13 sp. Frees about 28% of screen height for the hero, rewards strip and dock. | code | M | `home_lobby_screen.dart` `_LobbyCard` (landscape-ish layout: art 56 pt + text column) |
| L4 | **Single-row top bar**: avatar (tappable, with level chip overlapping its lower-left edge and a thin XP ring) | coin pill with "+" | diamond pill with "+" | gear. Name moves into the profile sheet (or shown as a one-line greeting under the logo). Removes the 3 header buttons and the second HUD row. | code | M | `_ProfileHeader` in `home_lobby_screen.dart`; `widgets/ludo_wallet_hud.dart` (`LudoCurrencyChip` gains `onAdd`, thousands separator, fixed min width; `LudoLevelBadge` moves to avatar overlay) |
| L5 | **"+" on currency pills opens the Store on the matching tab** (Coins pill -> Currency Packs, Diamonds pill -> Currency Packs scrolled to diamonds). | code | S | `store_launcher.dart` `openLudoStore` and `store_screen.dart` need a new `initialTab` parameter (none today; verified by grep) |
| L6 | **Bottom dock** (labelled): Shop, Rewards, (Profile once it exists). Icons 28 pt + 12 sp label, 56 pt bar, sits in the bottom 7%. Rewards carries a red count badge ("1") and a gentle wiggle every ~6 s while claimable (skip when reduced motion is on). Settings stays top-right as a small gear. A persistent cross-screen tab bar is a larger refactor and only worth it once Profile, Friends, Events exist; this is a lobby-only dock first. | code | M | `home_lobby_screen.dart` (new `_LobbyDock`, remove `_DailyRewardsButton` + store button from header); `widgets/ludo_badge.dart` exists and can be reused for the count |
| L7 | **Daily reward strip** (slim, 7%): "Day 3 reward ready" + gold CLAIM button; after claiming, "Next reward in 9h 14m" countdown (computed to the next UTC day boundary the server already uses, `economy-daily-reward.ts`). Gives the lobby its only honest timer and puts the claim one tap away without opening the full screen. | code | M | `home_lobby_screen.dart` (new `_RewardStrip`), `state/ludo_daily_reward_state.dart` (expose next-claim time; verify what it exposes today), `daily_reward_launcher.dart` |
| L8 | **Fix tile baseline alignment**: give the art a fixed-height box and reserve two subtitle lines so titles share a baseline across a row. | code | S | `_LobbyCard` |
| L9 | **Tile press feedback**: wrap tiles in `Ludo3dButton` (or `AnimatedScale` to 0.96 on press) so the press is visible; add a 250 ms staggered slide-up/fade on first lobby build (honour `ReducedMotionSetting`). | code | S | `_LobbyCard`; `ludo_3d_button.dart` already has `AnimatedScale` |
| L10 | **Currency count-up**: when a coin/diamond value rises (win, claim, purchase), tick up over about 600 ms and give the pill a gold flash. When wallet is not yet loaded show a skeleton shimmer instead of "0". | code | S | `LudoCurrencyChip` (needs a stateful `TweenAnimationBuilder<int>`); `ludo_wallet_hud.dart` |
| L11 | **Disabled online tiles explain themselves**: tap shows a toast ("Online play needs a connection / sign-in"). Keep the pill. | code | S | `_LobbyCard`, `ludo_notice_pill.dart` exists |
| L12 | **Tile state badges**: "Your turn" (green) on Online when `_activeOnlineMatch.yourTurn`; "Resume" count on Computer / Pass N Play when `_summary` exists. Uses the red/green badge pattern from the competitor, with real data we already hold. | code | S | `_LobbyCard` (new optional `badge`), `home_lobby_screen.dart` |
| L13 | **Make the first wallet frame honest**: show the starter grant (5,000 coins + 20 diamonds) as a one-time count-up with a short "Welcome gift" toast on first lobby arrival. Confirm the timing of the grant first (inference). | code | S-M | `home_lobby_screen.dart`, `ludo_wallet_state.dart` |
| L14 | **Event / limited-offer rail slot** (reserved, not built): leave a 9-10% high horizontal strip under the daily reward strip that can later host timed tiles from the study (events, season, Gold-Rush-style). Do not build it until there is content. | art + server | L | see `competitor-study-ludo-star.md`; do not repeat here |

Do not do: copy the edge rails, the Team Up / VIP / Offline tile carousel, or the five-tab nav with Friends/Clubs tabs. We have no content for them; empty tabs would be worse than none.

### 1.5 Mock-up spec: redesigned lobby (before / after)

Reference device: 390 x 844 pt (1170x2532 px at 3x). Percentages are of 844 pt. Side margin 16 pt (4%). All text Lilita One for display and Nunito for body, as in `LudoTextStyles`.

Palette (from `ludo_theme_tokens.dart` and the brief): deep blue #0B1E4A, mid blue #14306E (panel gradient to #1A2F7A), gold #FFC93C (borders, primary), gold deep #C9860B, cream text #FFF8E7, outline ink #1A1030, green #1FA35B (confirm / Play), red #E23B3B (badges), seat blue #2E6FE0 (diamond icon). Background: the existing vortex galaxy art, full-bleed, unchanged.

#### BEFORE (current, as measured)

| Region | y range | Notes |
|---|---|---|
| Status bar / safe area | 0-5% | iOS status |
| Logo (80% width) | 5-17% | |
| Header panel | 17.6-30.8% | row 1: avatar 48 + name (truncated) + gift + gear + store (48 pt gold squares); row 2: coin chip, diamond chip, level badge "5" at right |
| 2x2 tiles | 32.8-94% | 4 equal tiles, each 165 x 250 pt, 30% tall; about 45% of each is empty panel |
| Bottom margin | 94-100% | |

#### AFTER

| # | Region | y range (height) | Contents |
|---|---|---|---|
| 1 | Safe area | 0-5.5% | status bar |
| 2 | **Top bar** | 5.5-12.5% (7% = 59 pt) | Single row, no panel box, transparent over art with a 55% deep-blue scrim gradient behind it for legibility. Left: avatar 52 pt circle, gold 2.5 pt ring, **level chip** overlapping its lower-left (gold circle 24 pt, number in outline ink) and a thin gold XP ring around the avatar (progress arc). Next, **coin pill** (flex 5, height 38 pt, radius 999, mid-blue fill, 2 pt gold border): coin icon 22 pt, amount "16,450" 16 sp Lilita cream, and a gold "+" circle (24 pt) overlapping the pill's right edge. **Diamond pill** (flex 4): same shape, diamond icon in seat blue, "10", gold "+". Right: gear in a 44 pt round dark-blue button with gold border. Gaps 8 pt. |
| 3 | **Logo** | 12.5-21.5% (9%) | Existing wordmark, centred, 72% width (down from 80% to give the hero room). Unchanged art. |
| 4 | **Daily reward strip** | 22.5-29.5% (7% = 59 pt) | Slim panel, full width, 2 pt gold border, radius 16. Left: gift icon 32 pt (gold). Middle: two lines: "Daily reward" 16 sp bold cream and "Day 3 ready - 300 coins" 13 sp cream 80%. Right: gold button "CLAIM" 88 x 40 pt, gold gradient, outline-ink label. Claimed state: strip greys to mid-blue, middle text "Next reward in 9h 14m" with a clock icon, button replaced by a check. Hidden if rewards are unavailable (`_showRewards` false). |
| 5 | **Play hero card** | 30.5-49.5% (19% = 160 pt) | Full width, radius 24, 3 pt gold border, fill gradient #1A2F7A (top) to #0B1E4A (bottom), soft inner glow. Left 40%: hero art (the existing robot, or the globe when the target is Online) at 120 pt, slightly overhanging the top edge (-12 pt) for depth. Right 60%: eyebrow "QUICK PLAY" 12 sp gold, letter-spaced; title "Play now" 28 sp Lilita cream; subtitle "Classic - 4 players - vs Computer" 14 sp cream 85% (one line, ellipsis); then a **green PLAY button** 150 x 52 pt, radius 999, gradient #29C26E to #1FA35B, 3D bottom edge in #14783F, label "PLAY" 22 sp Lilita white with outline ink; a small gold text chip "Change" (12 sp, 36 pt tall hit area) at the card's top-right corner opens the existing setup sheet. State "Continue match": eyebrow "IN PROGRESS", title "Continue", subtitle uses `summary.description`, button label "RESUME", plus a red "Your turn!" badge (online) top-left. Idle pulse: PLAY button scales 1.0 to 1.03 over 1.4 s (off when reduced motion). |
| 6 | **Mode grid row 1** | 51-67.5% (16.5% = 139 pt) | Two tiles, 12 pt gap, each (390-32-12)/2 = 173 pt wide. Panel as today (navy fill, 2 pt gold border, radius 16). Art 64 pt, top-centre; title 17 sp Lilita cream; subtitle 12.5 sp, max 2 lines, centred. Tiles: **Computer** ("Play vs the bot"), **Pass N Play** ("Share this device"). Art box fixed so titles share a baseline. |
| 7 | **Mode grid row 2** | 68.7-85.2% (16.5%) | **Play with Friends** ("Room code or link") and **Online** ("Random match"). When `_onlineAvailable` is false: 50% opacity plus "Soon" gold pill top-right; tap shows a toast. Badge slot top-right: red/green pill ("Your turn!" green). |
| 8 | Free breathing space | 85.2-89.5% | 36 pt, no content |
| 9 | **Bottom dock** | 89.5-100% (10.5% = 89 pt, of which about 34 pt is the home-indicator inset) | Full-bleed bar, deep-blue #0B1E4A at 92% opacity with a 2 pt gold top edge, 55 pt tall above the inset. Three equal slots: **Shop** (storefront icon 28 pt, label "Shop"), **Rewards** (gift icon, label "Rewards", **red 18 pt badge with count "1"** when claimable and a 6 s wiggle), **Profile** (avatar thumbnail 28 pt, label "Profile"; opens the player card). Labels 12 sp cream; slot tap area at least 64 x 55 pt. Home is implicit (we are on it), so no fourth tab. |

Why this is better (numbers): first-tap-to-playing goes from 2 taps (tile + Start in sheet) to 1 tap (PLAY on hero). The play-related area is 19% + 33% = 52% (was 61%) but now holds a primary action, four modes, and a status line. Header drops from 13.2% to 7% and loses two button rows. Reward, store and profile move into the bottom 11% (thumb zone), from the top 17-24% (far zone).

Implementation hint for the HTML mock: three-layer stack (background image, scrim, content); the content is a flex column with the percentages above as `flex-basis` / `height: X vh`. The two tile rows are `display: grid; grid-template-columns: 1fr 1fr; gap: 12px`.

---

## 2. Player card (optional; competitor `02-player-profile`)

### 2.1 What it is today
Nothing. The only identity UI is the lobby header chip (avatar + name + level badge) and the avatar/name picker in onboarding (`onboarding_profile_screen.dart`). The server `/profile` returns only `{level, xp, xpRequiredForNextLevel}` (inventory section 6). No stats, no match history, no rank titles.

### 2.2 What the competitor does better (pattern)
A modal sheet (opened by tapping the avatar on Home, closed by a red X) with: large avatar centred and overlapping the name plate; name with a pencil edit button; a rank card (title + trophy number); an equipped-item card with an edit pencil; a "Status" grid of three icon+label+value cells; a "Game Stats" grid by mode (wins, win rate, streak, per-mode wins, kills); an ID row with copy. Strengths: one scrollable page, repeated grid-cell pattern, each cell has icon + label + one value, pencils sit exactly where the thing is editable.

### 2.3 Changes for Ludo Vortex

| # | Change | Tag | Effort | Files |
|---|---|---|---|---|
| P1 | **Player card sheet v0 from data we already have**: avatar, name with edit (reuses the onboarding profile picker), level + XP bar with "340 / 500 XP", coin and diamond totals. Open from the avatar in the top bar and from the dock. | code | M | new `screens/player_card_sheet.dart`; reuse `LudoAvatarView`, `LudoLevelBadge`, `onboarding_profile_screen.dart` pickers; `ludo_profile_settings.dart` to save |
| P2 | **Local stats v1**: games played, wins, win rate, current win streak, captures, per mode (vs Computer, Pass N Play, Online). Counted on the device from finished matches (no server needed for the offline modes); store alongside the existing local save. Mark online stats [server] later. | code | M | new `state/ludo_local_stats.dart`, hook in `game_board_screen_results.dart` |
| P3 | **Rank title + trophies** shown as a rank card (title word + numeral, e.g. derived from level bands). Keep purely cosmetic at first; competitive leagues are in the study. | code (titles) / server (trophies, leagues) | M / L | player card; `packages/api/src/games/ludo` for anything persistent |
| P4 | **Equipped items card** (dice / token / board) with "Change" opening the store. Depends on equipped themes showing in matches (the study's batch 1 item); until then show the card but label it "Applies in matches soon" or leave it out. | code + art | M | player card, `LudoEquipStore`; do not ship before the in-match theming |
| P5 | **Account nudge**: a "Save my progress" banner at the top of the sheet for guests (link Google/Apple), using the existing `ludo_account_panel.dart`. Competitor puts the same nudge at the top of its Settings. | code | S | player card, `ludo_account_panel.dart` |

### 2.4 Mock-up spec: player card (bottom sheet, 88% of screen height)

Container: radius 24 on top corners, mid-blue gradient #1A2F7A to #0B1E4A, 3 pt gold top border, grab handle 40x4 pt cream 40%. Dim scrim 60% over the lobby.

| Region | y range inside sheet | Contents |
|---|---|---|
| Close | 0-5% | round dark button top-right, 40 pt, gold border, white X |
| Identity | 5-27% | avatar 96 pt with a 4 pt gold ring, centred, overlapping the top of a name plate; name plate: 260 x 48 pt navy plate, 2 pt gold border, name 22 sp Lilita cream, gold pencil circle (32 pt) at its right |
| Level card | 29-42% | panel; left gold level circle 56 pt "5"; right: "Level 5" 18 sp, XP bar 12 pt high (gold fill on dark track, animated fill 400 ms) with "340 / 500 XP" 13 sp under it |
| Wallet row | 44-52% | two cells side by side (coin / diamond), icon + amount, no "+" here (the top bar has it) |
| Stats grid | 54-84% | title "Game stats" 18 sp with gold rule lines either side; 2 columns x 3 rows of cells (icon 28 pt, value 22 sp Lilita, label 12 sp): Games, Wins, Win rate, Win streak, Captures, Best mode. Empty state for new players: values "0" and a caption "Play a match to fill these in" |
| Guest nudge | 86-96% | only for guests: green banner "Save your progress" with Google / Apple icons; hidden once linked |

---

## 3. Onboarding welcome (`ours/00-onboarding-welcome.png`)

### 3.1 What ours does well (keep)
- One message, one big button. "Get Started" (gold, 72 x ~176 px, bottom at 83-90%) is in the thumb zone and unmistakable.
- Logo is large and centred; the headline "Welcome to Ludo Vortex" is legible and well outlined.
- No purchase prompts or ads, which was a deliberate decision (task 07).
- Skip exists, and the flow replays from Settings.

### 3.2 Problems
1. **Weaker first impression than the lobby.** The welcome uses a flat dark-navy tile pattern (outlined dice, very low contrast), while the lobby uses the rich vortex art. The first screen is the least exciting one in the app. 
2. **Empty bands.** Above the logo there are 13-31% of empty navy (only "Skip" sits in it); between the body copy (66%) and the button (83%) there are 17% of empty space. The content is a vertical stack with `Spacer`s above and below, so it floats.
3. **Static (inference from code).** `onboarding_welcome_screen.dart` has no animation: the logo, title and button simply appear. No dice roll, no token hop, no sound.
4. **No reason to continue.** The copy describes the rules in the abstract ("Roll the dice, race your tokens home...") but says nothing about what the app offers (offline vs bots, pass and play, rooms, online) or about what is coming next (name, avatar, quick tutorial). No step indication either (there are 3 screens: welcome, profile, tutorial).
5. **"Skip" is small text in the far top-right** (y=11%, no button chrome), which is the hardest place to reach with a thumb and easy to miss. (It is white text on a dark pattern, readable but light.) Skip drops the player straight into the lobby with a generated name; nothing tells them that.
6. **No welcome gift moment.** New players receive 5,000 coins + 20 diamonds, but the flow never shows it (and the first lobby frame can read 0/0, see 1.2 item 12).

I did not review the competitor's onboarding; it is not in my three folders, so no competitor comparison here.

### 3.3 Changes

| # | Change | Tag | Effort | Files |
|---|---|---|---|---|
| O1 | Use the vortex background art on the onboarding screens (the lobby background bitmap slot is already approved art). Extract the private `_LobbyBackground` into a shared widget. | code | S | `home_lobby_screen.dart` (`_LobbyBackground` L1470, make public / move to `widgets/`), `onboarding_welcome_screen.dart`, `onboarding_profile_screen.dart` (they use `LudoBackground` from `theme/ludo_background_painter.dart`) |
| O2 | Three small value rows under the headline (icon + 14 sp text): "Play offline vs the computer", "Pass and play on one phone", "Invite friends with a room code". (Online matchmaking left out because it is partial; add it when it is proven.) | code | S | `onboarding_welcome_screen.dart` |
| O3 | Logo entrance: scale 0.85 to 1.0 with a 5-6 frame dice-tumble on the logo's die, then title fades up, then button slides up (staggered, 700 ms total; static when reduced motion). | code | S | `onboarding_welcome_screen.dart`; reuse `ludo_rolling_die.dart` |
| O4 | Move **Skip** under the primary button as a text button (14 sp, 48 pt hit area), keep the top-right slot empty. Add three progress dots above the button (1 of 3). | code | S | `onboarding_welcome_screen.dart`, `widgets/ludo_onboarding_controls.dart` (`LudoSkipButton`, `LudoPrimaryButton`) |
| O5 | After the tutorial (or on Skip) show the **welcome gift** (coins and diamonds count up, one claim button) before landing in the lobby. This is a free gift, not a purchase prompt, so it fits the task 07 rule. Owner to confirm. | code (+ check grant timing) | M | `onboarding_tutorial_screen.dart`, `ludo_wallet_state.dart` |
| O6 | Tighten vertical rhythm: move the logo up so the stack (logo, title, copy, 3 value rows) is centred about 40% height, button at 84%. | code | S | `onboarding_welcome_screen.dart` |

### 3.4 Mock-up spec (small): welcome, after

Regions (% of height): 0-5.5 safe area; 6-9 three progress dots (active dot gold 10 pt, others cream 30%); 11-34 logo (240 x 180 pt) on the vortex art; 35-41 title "Welcome to Ludo Vortex" 28 sp outlined; 42-47 one line of copy 16 sp; 49-66 three value rows (icon 28 pt in a gold-outlined circle, text 15 sp, 56 pt rows); 82-89 **Get Started** (gold, 56 pt tall, full width minus 48 pt, as today); 90-95 "Skip for now" text button; 95-100 inset.

---

## 4. Priority order for this group

1. **L1 + L2 (Play hero + remembered setup)**: biggest improvement to "how fast is Play" and to hierarchy. M.
2. **L4 + L5 + L6 (single-row top bar, "+" on currencies, labelled bottom dock)**: fixes thumb reach, name truncation, orphaned level badge, no path from a low balance to the store. M.
3. **L3 + L8 + L9 (compact tiles, aligned baselines, press feedback)**: the layout that makes 1 and 2 fit. M.
4. **O1 + O4 (shared background, Skip under the button)**: quick first-impression wins. S.
5. **P1 + P2 (player card v0 + local stats)**: needed for the study's profile item and for the dock's Profile slot. M.
6. L7 + L10 + L12 + O3 (reward strip, count-up, tile badges, entrance animation): juice and re-engagement. S-M each.

Open items to verify before building (not checked here): what `LudoDailyRewardState` exposes for a next-claim time (L7); when the starter grant is actually claimed (L13/O5); whether tile press feedback is really invisible on a device (1.2 item 13 is an inference from code).
