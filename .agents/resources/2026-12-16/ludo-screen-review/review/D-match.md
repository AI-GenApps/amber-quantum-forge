# D. In-match board, player panels, pause, results, settings

Reviewer notes: Ludo Vortex (ours) vs Ludo Star (competitor). Competitor art, names and exact layout are not to be copied; only patterns. "Inference" marks anything the static screenshots do not prove.
Tags: [code] Flutter with existing assets, [art] new illustration/icons/animation, [server] backend. Effort S/M/L.
Paths: `APP` = `/Users/ashutosh/Dev/W3DevMobile/amber-quantum-forge/apps-native/games/ludo/lib/src`.

Sources viewed: ours `17-board.png`, `20-pause.png`, `21-results.png`, `09-settings.png`, plus build6 `14-game-board.png`, `16-after-quit.png`, `08-settings-delete-visible.png`, `11-after-delete-keep.png`. Competitor `11-game-room/` (board, chat/emoji panel, rules popup, profile card, results) and `03-game-setting/` (3 settings shots).

---------------------------------------------------------------------------
## 1. In-match board and player panels (`17-board.png`, `14-game-board.png`)

### 1.1 What ours does well (keep)
- The board takes the full screen width (about 92% of width, square) and the local seat is rotated to bottom-left, so "my yard, my pod, my roll pad" sit in one corner/column (`game_board_screen_chrome.dart: _viewFor`).
- Strong turn signal in three places at once: gold border + glow on the active pod, a glowing outline around the active yard (red yard in the shot), and a colour notch under the pod pointing at the yard. Hard to miss.
- Pod already carries: avatar with a gold countdown ring, name, status line ("Your turn" / "Computer" / "Thinking"), a last-roll mini die, tokens-home dots, a "has captured" badge for Quick (`corner_pods_pod.dart`).
- The one-line feed pill ("Bot 3 moved 2 · your roll") tells a player what happened while they looked away. Competitor has nothing like it.
- Roll pad is big (72-132 dp, about 38% of screen width in the shot) and in the thumb zone; sits centred under the board, so it works one-handed in either hand.
- Capture burst, home-arrival burst, legal-move highlight, auto-move when only one choice exist (`game/ludo_capture_particles.dart`, `ludo_home_arrival_burst.dart`, `ludo_legal_move_highlight.dart`).

### 1.2 Problems (what I see)
1. **Pods are information-poor and low-contrast.** Each pod is 52 dp high; name 14 sp, status 11 sp in grey-lavender `#AAB4DD` on `#0B1648` (shot: "Computer" under "Bot 1" is hard to read). The "tokens home" row is four unlabelled grey dots (about 8 dp each), identical when 0 are home and when none are in play; no player can tell what they mean without being told. No level, no rank, no coin stake, no win count, nothing that makes the opponent feel like a person.
2. **Static status text wastes the line.** "Computer" / "Waiting" never changes while inactive; the line could show live state (tokens out / in yard / home, 6s rolled, "needs a 6").
3. **Turn timer is only a thin ring around a 34 dp avatar** (plus a seconds chip in the Tabletop layout only). In the Corner Pods shot the ring on "You" is a faint partial arc, easy to miss, and there is no urgency escalation (colour change or pulse at the last 5-10 s of the 30 s online turn; `ludoTurnDuration`, server forfeits after 3 misses). Corner Pods has no seconds number at all.
4. **Top strip is dead.** A 44 dp bar above the top pods holds only the pause button (gold square, top-left). The top-right is empty. Nothing shows match mode, variant (Classic/Quick), ruleset hint, or wallet. The pause button is the furthest control from a right thumb.
5. **No in-match social.** No quick phrases, no emoji, no tap-on-player to see a profile, no report. `grep emoji|quickChat|reaction` over `lib/src` finds nothing. For online play this is the largest gap in the match screen (see the already-proposed feature list in `competitor-study-ludo-star.md`; I only specify the UI slot here).
6. **Bottom dock has one control.** Under the pods there is the feed pill and the roll pad, and the area right of the pad is empty (apart from the iOS AssistiveTouch blob in the capture, which is not ours). No place for a future emoji, undo, or hint button.
7. **Capture/home feedback is board-only.** The burst plays at the token cell but the pods do not react: no "+1 capture" flip on the capturer's pod, no "token sent home" shake on the victim's pod, no scoreboard-style counter. Captures are the emotional core of Ludo; the pod only shows a small "has captured" badge in Quick.
8. **Pod placement is symmetrical but the local pod is not special enough.** "You" differs from bots only by the status text and a gold border that every active pod gets. Whose pod is mine is therefore only clear when it is also active. (In the shot, active pod = mine, so the problem is hidden. Inference: when a bot is active both look the same except the label.)
9. **Dice position inconsistent.** The roll pad is bottom-centre, the result die appears at board centre, and each pod shows its own last-roll die: three dice on one screen. Fine functionally but visually busy (see the centre die at the board centre in `17-board.png` overlapping the home triangle).

### 1.3 Competitor equivalent (pattern, not art)
- **Two separate zones:** a "me" zone bottom-left (avatar with ring + name + rank pill above it, my dice tile next to the avatar, undo with its price below) and one opponent zone top-right (avatar with ornate frame, a rank-number badge to the left of the avatar, rank pill + name below). The player's name plate always carries a **status pill** (crown + number) that makes each person feel ranked. (Inference: the "1K" pill and the number badge are rank/level indicators; the screenshots do not explain them.)
- **Dice tile sits right beside the avatar** of whoever rolls, in a speech-bubble shape pointing at the avatar, so "who rolled what" is read in one glance, and an arrow/highlight points at the dice tile when it is my turn (shot 5).
- **Two always-visible text buttons, EMOJI and CHAT**, under the local avatar: thumb-reachable, labelled, not icon-only. The panel they open is a bottom-anchored sheet: 2 character tabs, an 18-phrase grid (3 columns, 6 rows) and an 8-emoji grid (4x2). Tap = send, panel stays open until X. Button toggles to "X" while open.
- **Top-left utility row** of 4 icon buttons with badges (menu, friends with green "1", leaderboard/prize, spectators with red "0"). Only the menu opens the rules/exit popup.
- **Tapping an opponent opens a profile card** (avatar, country, 7 stats, report, chat, Add Buddy). The 4-slot icon row of the rules popup: exit, settings, report, close.
- Competitor's board still has a large empty band at the bottom (about 20% of screen under EMOJI/CHAT) and a heavy brown top area, so it is not better on density; its win is *people on screen*, not layout efficiency.

### 1.4 Changes for Ludo Vortex
| # | Change | Tag | Effort | Files |
|---|---|---|---|---|
| 1 | **Richer seat panel** (spec in section 5): level badge on the avatar corner (use existing `LudoLevelBadge` at small size), "Lv N" text, 4 labelled home slots drawn as small token-shaped pips that fill with seat colour as tokens finish (with "n/4" text), second pip row for tokens out/in yard optional. Bump status text to 12 sp and contrast to `#C9D2FF`. | [code] | M | `board_layouts/corner_pods_pod.dart` (and the same in `orbit_arena_pod.dart`, `vortex_tabletop_pod.dart`, `astral_diamond_pods.dart`); `board_layout_chrome.dart: LudoSeatPodData` gains `level`, `tokensOut` |
| 2 | **Local pod emphasis:** local pod gets a slightly larger avatar (40 dp), a "YOU" chip (Tabletop already has `_YouChip`; port it to Corner Pods) and a permanent seat-colour underline, even when inactive. | [code] | S | `corner_pods_pod.dart` |
| 3 | **Timer clarity:** add seconds chip to Corner Pods (copy `_SecondsChip` from Tabletop); ring turns amber at 10 s left and red + gentle pulse at 5 s with a soft tick (reduced-motion: no pulse, colour only). Only online/timed matches. | [code] | S | `corner_pods_pod.dart`, `board_layout_chrome.dart`, audio service for tick (existing sfx) |
| 4 | **Capture feedback on pods:** when a capture event arrives, (a) capturer pod does a 400 ms "pop" with a "+1" gold chip floating up; (b) victim pod does a short horizontal shake and its yard-count dots update; (c) feed pill uses the seat colour of the actor. The events already exist (`LudoTokenCapturedEvent` in `_noteEvents`). | [code] | M | `game_board_screen_chrome.dart: _noteEvents`, pod widgets |
| 5 | **Home-token feedback on pods:** when `LudoTokenFinishedEvent` fires, the next empty home pip lights up with a small sparkle (reuse `ludo_home_arrival_burst` palette). | [code] | S | pod widgets |
| 6 | **Top bar earns its 44 dp:** pause stays top-left (muscle memory) but add a centred variant pill ("Classic" / "Quick") and on the right a compact coin chip showing the match prize once coin tables exist, or the XP-this-match preview ("+100 XP on a win") now. Keeps the strip useful without adding clutter. | [code] | S | `corner_pods_layout.dart`, new small widget in `board_layout_chrome.dart` |
| 7 | **Quick-chat slot (online only):** bottom-right of the dock, same row as the roll pad, a round 48 dp "chat" button that opens a bottom sheet of 8-12 preset phrases + 6-8 emoji (presets only, so no moderation system needed). Sent reactions bubble above the sender's pod for 2.5 s. Feature itself is already in the proposal doc; this is the UI placement. Needs a message type on the match channel. | [code] + [art] (emoji set) + [server] (relay preset id) | L | `corner_pods_layout.dart: _Dock`, new `widgets/ludo_quick_chat_sheet.dart`, `net/` match channel, API match room |
| 8 | **Tap a pod to open a mini profile sheet** (avatar, level, wins, win rate, report). Bots show "Computer, Easy/Medium/Hard". Requires profile stats endpoint, which the inventory says does not exist (`/profile` returns only level and xp). Phase 1: sheet with name, level, bot difficulty only. | [code] now, [server] later | M | pod widgets (`onTap`), new `widgets/ludo_player_sheet.dart` |
| 9 | Make the feed pill higher contrast (white 12% fill is faint on the dotted background): use `#0B1648` at 80% with 1 px seat-colour border, text 13 sp white. | [code] | S | `corner_pods_layout.dart: _Dock` |
| 10 | Dim the two empty-seat pods further or hide them in 2-player matches to calm the screen; they currently show "+ Empty seat" dashed outlines which read as an invitation to tap. Hide in offline 2P; show "Invite" only in friends rooms. | [code] | S | `corner_pods_pod.dart: _emptyBody`, `corner_pods_layout.dart` |

---------------------------------------------------------------------------
## 2. Pause dialog (`20-pause.png`)

### 2.1 Keep
- Resume is the dominant gold pill, Quit is a low-emphasis outline: correct hierarchy.
- Scrollable body protects Resume/Quit on short phones; 48 dp targets; forfeit warning exists for online.
- Back/swipe on an online match opens this dialog rather than leaving (`_onBoardPop`).

### 2.2 Problems
1. **It is a settings page, not a pause menu.** Sound, Music, Vibration, a 4-card board-layout picker with art, a "Settings" gold text header that is actually the label for the dice-position picker (in the shot "Settings" looks like a section title/link and is not obviously a button), and Dice position. About 75% of screen height. The user taps pause to stop, not to re-theme the board.
2. **Duplicated with Settings screen.** Same toggles, same board-layout picker, same dice-position control exist on `settings_screen.dart`; two sources to keep in sync.
3. **Mixed typography/consistency.** "Settings" (gold) and "Board layout" (white, bold) are both section headers but styled differently; "Dice position" label is wrapped in two lines against two segmented buttons.
4. **Quit has no confirmation.** For an online match it forfeits immediately (the warning text is above the button, but a mis-tap on the 2nd-from-bottom button ends the match). Local quit: immediate `maybePop`. (Inference: local matches can be resumed from the lobby's resume card; the dialog does not say so.)
5. **No match context.** Nothing about whose turn it is, the variant, how long the match has run, or the rules reminder (Quick: "home + a capture wins"). A returning player cannot check the rules without quitting.
6. No explicit "Pause" semantics: online match timers keep running; the title "Paused" is misleading in online (inference; the server turn clock and bots continue). For online the title should read "Menu".

### 2.3 Competitor equivalent
- A small popover anchored under the menu icon, not a full dialog: a "Rules" chip, two read-only rows (VARIATION: BLITZ, Team Up: NO) and an icon row of 4 buttons (exit, settings gear, report, close). It never exceeds about 25% of screen height. Settings are a gear away, so the menu stays short. (Pattern: short, anchored, rules visible; icon-only row would be a regression for us because the labels are clearer.)

### 2.4 Changes
| # | Change | Tag | Effort | Files |
|---|---|---|---|---|
| 1 | **Slim the dialog to 3 zones:** (a) match info strip (variant chip, "Your turn / Bot 2's turn", elapsed time); (b) a row of 3 compact quick toggles as icon+label chips (Sound, Music, Vibration), not full-width switch rows; (c) a 2-up row "Settings" (opens the full screen) and "How to play" (rules sheet), then Resume and Quit. Move board layout and dice position to Settings only. Result height about 45-50% of screen. | [code] | M | `pause_quit_dialog.dart` |
| 2 | **Quit confirmation (online only):** second step "Leave and forfeit? You will lose this match and not earn the win XP." with Stay (gold) / Forfeit (red outline). Local quit: no extra step, but add the line "You can resume this game from the lobby" if resume is guaranteed. | [code] | S | `pause_quit_dialog.dart`, `game_board_screen.dart: _defaultOnQuit` |
| 3 | **Title by mode:** "Paused" for local/pass-and-play, "Menu" for online with the sub-line "Your turn timer keeps running". | [code] | S | `pause_quit_dialog.dart` (needs `forfeitsOnQuit` already available) |
| 4 | **Rules sheet** (Classic/Quick bullet list, 5 lines) reachable from the pause dialog without leaving the board. Reuse `how_to_play_screen.dart` content in a bottom sheet. | [code] | S-M | `how_to_play_screen.dart`, new sheet |
| 5 | Make the "Settings" entry a real button row (icon + label + chevron, like the "How to play" row on the Settings screen). | [code] | S | `pause_quit_dialog.dart` |

---------------------------------------------------------------------------
## 3. Results (`21-results.png`)

### 3.1 Keep
- Clean ribbon + trophy, rank badges coloured per seat (1st green, 2nd blue, 3rd red, 4th yellow), 1st row has a thicker border, Home (outline) + Rematch (gold) pair pinned at the bottom in the thumb zone. Rematch is the primary action: correct.
- XP line component exists (`_XpRewardLine`: pending / applied / level reached / offline-queued), plus a level-up celebration dialog.

### 3.2 Problems
1. **Dead space.** In the shot the rank list ends at about 71% of height and there is a blank band of about 18% before the buttons (4 rows on a tall phone). No XP/coins/progress shown (xp line absent in the capture, i.e. `xpDelta == null` when no wallet is wired; for a normal signed-in match it appears under the ribbon but is plain gold text).
2. **Banner is about someone else.** "Player 2 wins!" even when the local player came 3rd; the screen does not speak to the viewer. No celebration/commiseration difference between win and loss; no "You finished 3rd".
3. **The local player is not highlighted.** The row labelled "You" looks the same as the bot rows; all rows have a gold border, so the 1st-row emphasis is subtle (3 px vs 2 px).
4. **No stats.** Nothing about the match: captures, tokens home, turns, duration. All of these exist in the engine state/replay events (inference: captures can be counted from `LudoTokenCapturedEvent`s; the screen does not receive them).
5. **No rewards breakdown.** Only an XP line (when wired). Level progress bar is absent, so "100 XP" has no meaning. Coins for online wins (50 coins, 10 per day cap) are not shown at all.
6. **Single next action.** Rematch / Home only. No "Change mode", no "Share", no "Next goal". A losing player gets the same screen as a winning one, minus the banner name.
7. **Confetti only on the board?** `ludo_confetti.dart` exists for the win; the results screen itself is static (inference: no animation on the results screen was visible in the single frame).

### 3.3 Competitor equivalent
- A modal card over the board: ribbon header ("WELL PLAYED!" + sub-line "Good Game", the same wording for winner and loser, so no one feels shamed); **podium focus** (1st place big: crowned avatar, name, coin prize; 2nd smaller below); a **reward-recovery row** (coin amount + an explicit "WATCH" button for a rewarded video); then a **three-button row**: share (icon), REMATCH (wide, green), home (icon). Tip strip "Rematched games will be private games". A promo strip below the card (not ours to copy: ads for bundles).
- What is better: the *winner is shown as a person* (big avatar), the reward is a *number next to a coin icon*, and the next action row has a clear primary with two flanking icon actions. What is worse: three kinds of monetisation compete with the result.

### 3.4 Changes
| # | Change | Tag | Effort | Files |
|---|---|---|---|---|
| 1 | **Personalised header:** "You win!" / "You finished 2nd" / "Good game!" with the ribbon colour or trophy tier changing (gold / silver / bronze / plain). For pass-and-play keep "Player N wins!". | [code] | S | `results_screen.dart: build` |
| 2 | **Podium layout:** replace the 4 identical rows with a visual podium for the top 3 (winner large avatar centre with crown, 2nd/3rd smaller either side), and a compact list for 4th. 2-player: winner big, loser small underneath. Fixes the dead band. | [code] (+ [art] for crown/medal assets, can reuse the code-drawn trophy) | M | `results_screen.dart` |
| 3 | **Highlight "You":** row gets a seat-colour fill at 15% and a "YOU" chip; other rows have the plain 2 px border. | [code] | S | `results_screen.dart: _RankRow` |
| 4 | **Rewards card** under the podium: `+100 XP` chip with an animated level progress bar filling from the old to the new value (and "Level 6!" burst when it crosses), `+50 coins` chip for online wins (show "daily limit reached" when capped), later `+trophies`. Counters tick up over 700 ms. Server already returns level and `levelsGained`; it does not return XP-bar values or coins (the board code diffs the wallet to infer). | [code]; [server] small (return `xp`, `xpRequiredForNextLevel`, `coinsAwarded` in the xp/claim and match-result responses) | M | `results_screen.dart: _XpRewardLine`, `net/ludo_gateway.dart`, `wallet-routes.ts` |
| 5 | **Match stats row** (3 mini tiles): Captures, Tokens home, Turns. Needs the replay events passed in (they are available on the board when the match finishes). | [code] | M | `game_board_screen_results.dart`, `results_screen.dart` |
| 6 | **Action row:** `Home` (icon+label, outline) / `Play again` (gold, wide) / `Change mode` or `Share`. Rename Rematch to "Play again" for bots (rematch implies a human opponent; for online later show "Rematch" only if the opponent is human). Add the hint under it ("Same players, new game"). | [code] | S | `results_screen.dart` |
| 7 | **Optional reward doubling** (the competitor's rewarded video): ad slot is Android-only and unprovisioned, so keep it behind the existing ad flag; a "Double your coins - watch" green button on the rewards card. Do not show on iOS. | [code] + [server] (ad SSV, already planned) | M | `results_screen.dart`, ad service |
| 8 | **Entrance animation:** trophy bounce, ribbon slide-in, podium avatars rise in sequence (staggered 120 ms), confetti burst from the existing `ludo_confetti.dart` for a local win; honour reduced motion. | [code] | M | `results_screen.dart` |
| 9 | **Online results:** do not auto-replace the board instantly; hold the final board for 1.5 s so the winning move is seen (inference: `pushReplacement` fires immediately in `_maybeNavigateToResults`). | [code] | S | `game_board_screen_results.dart` |

---------------------------------------------------------------------------
## 4. Settings (`09-settings.png`, `08-settings-delete-visible.png`, `11-after-delete-keep.png`; competitor `03-game-setting/`)

### 4.1 Keep
- Full screen with a back arrow, consistent gold-bordered panels, 48 dp rows.
- Account panel with Apple / Google sign-in and "Keep your coins, XP and items if you change phones." explains the benefit in plain words.
- Dice position radio cards with icon + one-line explanation are clear.
- Delete account is present (store requirement), visually separated in red.

### 4.2 Problems
1. **Order/grouping is by build history, not by task.** Top to bottom (inferred from the shots and `settings_screen.dart`): Wallet & Level, Sound / Music / Vibration / Reduce motion, Board layout (4 tall rows with art and descriptions), Dice position, How to play, Account, About, footer. Cosmetic/gameplay preferences (board layout, dice position) sit between audio and account with no headings; the user cannot see section structure.
2. **Length is wasted on the wrong things.** Board layout takes about 3 screens' worth of height (each of 4 options is ~280 px tall in the shot at 1170 px width). Meanwhile the About block (app icon, name, "Version 0.1.0") and a footer panel ("Made with dice and dedication") occupy about 30% of the last screen (`11-after-delete-keep.png`: 1870-2380 px of 2532) while carrying no function; the code comment admits they exist only to fill empty space.
3. **Missing settings that are normal for a launch build** (verified by grep: no hits for privacy/terms/support in `lib/src`): Privacy policy, Terms of Service, Contact support, Language (English only so none needed), Notifications toggle, Restore purchases (inference: lives in the Store; settings is where users look), "Hide online status" / privacy controls once online is live. Play and App Store both expect a reachable privacy policy; this is a release-readiness gap, not just polish.
4. **Duplicate control surface** with the pause dialog (see 2.2).
5. **No section-level hierarchy in text**: panel titles ("Account", "Dice position") are the only headings; toggles have no group title, so "Reduce motion" (an accessibility setting) is listed as the 4th audio toggle.
6. **Sign-in prompt is the biggest block but not the first thing.** The competitor puts "Save My Progress" first, as a bright banner with a reward badge ("WIN"), because it is their strongest retention lever. Ours sits at the bottom, after a long scroll, with two large white buttons; a guest never sees it unless they scroll (taps to reach: 1 tap + a 2-screen scroll). The lobby profile card is the only other entry (inference).
7. **Delete account is 1 scroll away from "Sign in with Google"**, adjacent to the sign-in actions; fine for compliance but looks risky next to "Already have a profile? Sign in".

### 4.3 Competitor equivalent
- A single modal with: (1) "Save My Progress" banner with a reward badge on top; (2) a rows list on a scrolling inner panel, each row = label + control on the right (dropdown, button, or square toggle), in this order: Language, Support, then toggles (Sound, Notification, Vibration, Lobby Chat), then social/privacy toggles (Friend online notification, Allow buddy requests, Game Spectators, Hide online status), then READ buttons (Privacy policy, Terms, Audio Chat Policy), then Logout; (3) a fixed footer with social follow icons. The list scrolls inside a fixed frame so the header banner and footer stay on screen: the modal is always one screen tall.
- Better: stable chrome (banner + footer pinned), all rows the same height, all legal links as the same READ button, short labels with no description lines. Worse: checkboxes rather than switches, not grouped by a heading.

### 4.4 Changes
| # | Change | Tag | Effort | Files |
|---|---|---|---|---|
| 1 | **Reorder and group with section headers** (small caps gold `#f5b800` label, 12 sp): **Account** (progress banner, signed-in state, Sign out), **Sound & feel** (Sound, Music, Vibration, Reduce motion), **Game** (Dice position as a 2-option segmented control on one row; Board layout as a single row "Board layout: Corner Pods >" opening a bottom sheet picker), **Help** (How to play, Contact support), **About & legal** (Privacy policy, Terms, Version 0.1.0 as plain text), **Danger zone** (Delete account). | [code] | M | `settings_screen.dart`, `widgets/ludo_board_layout_picker.dart`, `widgets/ludo_dice_position_picker.dart` |
| 2 | **Collapse Board layout into a one-row picker + sheet** with the existing 4 preview thumbnails in a horizontal 2x2 grid. Saves about 70% of the screen's current height. Keep the full panel's descriptions inside the sheet. | [code] | M | `widgets/ludo_board_layout_picker.dart` |
| 3 | **Delete the About panel and the footer panel**; show "Ludo Vortex 0.1.0" as a small caption at the end of the list. Gives the content room, removes the Spacer/IntrinsicHeight hack. | [code] | S | `settings_screen.dart` |
| 4 | **Add Privacy policy, Terms, Support/contact rows** (open in browser). Needs the URLs from the store listing (already in `.agents/games/ludo-vortex/store-listing.md`; inference: check there). | [code] | S | `settings_screen.dart` |
| 5 | **Move the progress-save banner to the top** when the user is a guest: gold-bordered banner "Save your progress", subtitle, a green "Sign in" button revealing Apple/Google (or the two buttons inline). Once signed in, collapse to a one-line "Signed in as <email> / Sign out". Add a one-time bonus (already in the proposal doc as "link account bonus"). | [code] (+ [server] for the bonus) | M | `widgets/ludo_account_panel.dart`, `settings_screen.dart` |
| 6 | **Notifications toggle** (once any push exists) and **Hide online status** (once friends exist). Do not add before the feature. | [code] | S | `settings_screen.dart` |
| 7 | Make "Reduce motion" a separate, clearly accessibility-labelled row with its subtitle kept; add the OS reduce-motion default (inference: check `reduced_motion_setting.dart` already follows `MediaQuery.disableAnimations`). | [code] | S | `settings_screen.dart` |

---------------------------------------------------------------------------
## 5. Mock-up specs (for HTML/CSS drawing)

Canvas: 390 x 844 CSS px (iPhone), safe areas included (top 47, bottom 34). Percentages are of the full 844 height. Palette: background gradient `#0b1a4a` to `#1a2f7a`, gold `#f5b800` (pressed `#c98f00`), white text, pod fill `#0B1648`, pod idle border `#2C3D8F`, green confirm `#22a35a`, red badge `#e5383b`, seat colours red `#e84c3d`, green `#1fa35a`, yellow `#f5c13a`, blue `#2f6fe0`. Font: the existing display face for headings (rounded, heavy), body 600/800 weight. Minimum tap target 48 px.

### 5.1 MOCK-UP A: In-match player panels (must-have)

Design intent: same Corner Pods layout, richer panels, a quick-chat slot, clearer timer. Board stays square at 360 px width (92%).

**BEFORE (current)**: status bar; 44 px bar with gold pause button at top-left; two top pods (52 px high, each 50% width minus gap) = name 14 px + grey status + 4 dots + mini die; notch; board; two bottom pods; feed pill; big gold roll pad (about 38% of width) centred; empty right of the pad.

**AFTER (proposed)**, regions top to bottom:

| Region | Y range | Content |
|---|---|---|
| Status bar | 0-5.5% | system |
| Top utility bar | 5.5-10.5% (about 42 px) | Left: gold pause button 40x40 (radius 12). Centre: variant pill "Classic" (gold text, `#0B1648` fill, 1 px gold border, 12 px/800). Right: XP-preview chip "+100 XP on a win" (white 12 px, small gold star), or coin chip when coin tables exist. |
| Top pods row | 11-18.5% (64 px) | Two pods, each 50% width minus 4 px gap, radius 16. See "pod anatomy" below. Colour notch 12x12 rotated diamond under each pod pointing at its yard. |
| Board | 19.5-62.5% (square 360x360) | Unchanged. Active yard glows in seat colour. |
| Bottom pods row | 63.5-71% (64 px) | Local pod bottom-left, opponent bottom-right; same anatomy. Local pod is taller by 4 px and has a gold underline bar 3 px under the avatar side when idle. |
| Feed pill | 72.5-76.5% (32 px) | Centred, max width 80%, fill `#0B1648` at 85%, 1 px border in the acting seat's colour, text 13 px white weight 700, ellipsis. Example: "Bot 3 captured your token". |
| Dock | 77-97% | Roll pad centre: 140 px circle (36% of width), gold radial gradient `#ffd24a` to `#d39000`, white die 64 px inside, 3 px dark outline ring; when enabled a soft gold pulse ring (scale 1.0 to 1.08, 1.2 s). Under the pad a hint "Tap to roll" (11 px, 70% white) only while enabled. Right of pad at x=82%: round chat button 52 px, `#0B1648` fill, 2 px gold border, speech-bubble icon, small red dot badge when new messages (online only; hidden offline). Left of pad at x=18%: round 52 px "hint/undo" slot left empty for now (reserved). |
| Bottom safe area | 97-100% | 34 px |

**Pod anatomy (width about 183 px, height 64 px, padding 8 px):**
- Left: avatar 44 px circle (seat-colour 3 px ring). Around it a 3 px timer ring (SVG arc) only when active: gold while more than 10 s left, amber `#ffb020` at 10 s, red `#ff5252` and pulsing at 5 s; the seconds number "27" centred in a small chip (16 px high, `#f5b800` fill, `#1E1102` text, 10 px/900) overlapping the ring bottom-right.
- Avatar top-left corner: level badge 18 px gold circle with the number (existing `LudoLevelBadge`). Bottom-right of avatar: bot chip (robot icon, 16 px) for bots; empty for humans.
- Middle column (flex): line 1 name (14 px, weight 800, white, ellipsis, max 11 chars) ; line 2 status 11.5 px weight 800: active mine "Your turn" in `#FFE9A8`, active opponent "Thinking..." / "Playing" in `#FFE9A8`, idle "Waiting" or "Computer, Easy" in `#C9D2FF`; line 3 four home pips: 10x10 px token-shaped pips (outline in seat colour 1.5 px, filled with seat colour when the token is home), followed by "1/4" in 10 px `#C9D2FF`. Capture badge: a small crossed-swords or red "+2" chip next to the name after captures (Quick only, shows capture count).
- Right: last-roll mini die 30 px (white, rounded 7 px, pips black). When a six was rolled: gold border and a tiny "6!" flare.
- Active pod: border 2 px `#f5b800`, glow `0 0 14px rgba(245,184,0,0.45)`, slight scale 1.02.
- Capture reaction (for the spec of motion): victim pod shakes +/-4 px x 3 over 300 ms and the home pips refresh; capturer pod pops (scale 1.06) with "+1" chip rising 16 px and fading.
- Empty seat (2-player): pod hidden (no dashed outline); show "Invite" chip only in friends rooms.

Quick-chat sheet (opens from chat button): bottom sheet 46% of height, `#0B1648` fill, 2 px gold top border, radius 20 top; grid 3 columns of phrase chips (44 px high, `#1a2f7a`, white 13 px): "Good luck", "Nice move", "Well played", "Oops", "Thanks", "Hurry up"; below, one row of 6 emoji tiles 52 px; close X top-right. Presets only, no free text.

### 5.2 MOCK-UP B: Results screen

Design intent: personalised header, podium, rewards that visibly count up, one big next action. No empty band.

**BEFORE (current)**: trophy 72 px at 4-12%; yellow ribbon "Player 2 wins!" at 14-19%; 4 identical rank rows from 21% to 55% (each ~8.5% high); empty 55-70% band; Home (outline) + Rematch (gold) row at 78-86%.

**AFTER (proposed)**, 390 x 844:

| Region | Y range | Content |
|---|---|---|
| Safe top | 0-5.5% | |
| Header | 5.5-17% | Trophy 84 px (gold / silver / bronze tint by finishing place; for 4th a plain small cup) with a bounce-in; below it the ribbon (width 80%, 44 px): "You win!" / "You finished 2nd" / "Good game!"; gold ribbon `#f5b800` with dark `#1E1102` text for a win, blue-grey ribbon for others. Sub-line 13 px 80% white: "Home token + capture" (Quick) or "All four tokens home". |
| Podium | 18-47% (about 245 px) | 3-column podium (2nd left, 1st centre raised, 3rd right). 1st column: avatar 76 px with a code-drawn crown, seat-colour 4 px ring, name 15 px/800, a gold pedestal block 90 px wide x 70 px high with "1". 2nd and 3rd: avatar 56 px, pedestals 60 and 46 px high. 4th place (4-player) listed as a thin pill row under the podium: "4th - Player 3". For 2-player: winner large centre, loser 56 px to the right on a lower step. The local player's avatar gets a "YOU" chip (gold, 10 px/900) and a pulsing gold ring. |
| Rewards card | 48-66% (about 150 px) | Full-width panel (margin 16, fill `#0B1648`, gold 2 px border, radius 18). Row 1: "+100 XP" (gold chip, star icon) and "+50 coins" (coin icon; or "Daily limit reached" in grey) counting up over 700 ms. Row 2: level progress bar 10 px high, track `#2C3D8F`, fill gold, label left "Level 5" right "Level 6" or "340 / 500"; on level-up the bar flashes and a "LEVEL UP!" chip pops. Row 3 (optional, Android only, behind ad flag): green `#22a35a` button "Double coins - watch" with a play icon. |
| Match stats | 67-76% | 3 equal tiles (height 64 px, fill `#13246b`, radius 14): "Captures 3", "Tokens home 2", "Turns 41", number 22 px/900 white, label 11 px `#C9D2FF`. |
| Action row | 80-90% | Left: round icon button 52 px outline, Home icon. Centre: wide gold button "Play again" 56 px high, radius 28, 3D bottom edge `#c98f00`, label 18 px/900 dark; helper text under it 11 px "Same players, new game". Right: round icon button 52 px, Share icon (disabled/hidden until share is built). |
| Safe bottom | 90-100% | 34 px safe area; remaining ~6% is breathing room (never an empty band, because the podium and rewards fill the middle). |

Motion: trophy bounce 400 ms, ribbon slides in from top 250 ms, podium steps rise staggered 120 ms, XP bar fills 700 ms, confetti (existing `ludo_confetti.dart`) for a win only; reduced motion = no animation, final frame.

---------------------------------------------------------------------------
## 6. Priority order for this group (my recommendation)
1. Results screen: personalised header, You highlight, rewards card with XP bar, podium (`results_screen.dart`): removes the empty band and makes the match feel rewarding. [code] M, with a small [server] follow-up for coins/XP values.
2. Player panel upgrade (level badge, home pips, YOU chip, timer urgency, capture reaction) across the 4 layouts. [code] M.
3. Pause dialog slimming + online quit confirmation (stops accidental forfeits). [code] S-M.
4. Settings regroup + collapse board layout + delete About/footer + add Privacy/Terms/Support rows (release-readiness). [code] M.
5. Quick-chat slot and player mini-profile (needs server relay) after online is proven (device E2E for online failed S2/S3/S11 per the inventory). [code]+[art]+[server] L.

Things not recommended from the competitor: chat/ban warning free-text (moderation burden), promo bundle strips on results, three competing monetisation hooks on one screen, gift/undo-for-gems in match (changes game balance; not in Phase 1).
