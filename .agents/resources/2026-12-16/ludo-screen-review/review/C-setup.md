# Review C: Match setup, Online, Friends room

Group: MATCH SETUP + ONLINE + FRIENDS ROOM.
Ours: `ours/13-setup-computer.png`, `14-pass-and-play.png`, `15-setup-online.png`, `16-friends-room.png`.
Competitor: folder 10 (tier carousel), 11 (rules panel, spectator invite), 12 (friends modal).
Flutter: `apps-native/games/ludo/lib/src/screens/mode_setup_sheet.dart` (all three sheets), `matchmaking_search_screen.dart` (waiting screen + room-code chip), `home_lobby_screen.dart` (`startLudoOnlineFriendsFlow` ~l.300-430, progress and error dialogs ~l.436-510).

Capture notes (read before trusting the screenshots):
- `14-pass-and-play.png` is the BOARD at the start of a Pass N Play match, not the setup sheet. The Pass N Play sheet is the same widget as 13 with `isComputerMatch: false` (no difficulty dropdowns). It was not captured.
- `15-setup-online.png` shows the Table (coin tier) row, but `coinTablesEnabled` is false for v1 (decision 2026-12-14), so the shipping sheet has no Table row, no "Entry fee... pot" caption. I inferred the shipped sheet is just Ruleset, Players, Find Match.
- `16-friends-room.png` is the "Waiting for a friend..." screen. The Create/Join sheet (`FriendsSetupSheet`) was not captured; I read it from code.

---

## 1. What ours does well (keep)

- One consistent sheet pattern across Computer, Pass N Play, Online and Friends: same panel, same gold 3D CTA at the bottom, same title style. Players learn it once.
- Gold-on-navy selected state on the segmented buttons is high contrast and readable (13, 15). The CTA sits in the lower third, so it is thumb-reachable (13: Start at about 87% of screen height).
- The Create/Join code field is carefully built (uppercase, 6 chars, no predictive text, big letter-spaced input, deep-link pre-fill). Keep all that behaviour.
- The waiting screen already has the right primitives (16): big spaced room code, copy button that flips to a check ("Copied"), share button, the animated die on a rotating gold ring, and a Cancel. The room code is the hero. Keep the code-first layout.
- Coin-tier code correctly hides when the server flag is off and disables unaffordable tiers (`_canAfford`). Good defensive design for later.
- 48 dp minimum tap targets are enforced in code (`_minTapTarget`).

## 2. Problems (with evidence)

### Setup sheets (13, 15)

1. **Dead hierarchy, everything is the same weight.** Four stacked section labels ("Ruleset", "Players", "Seats", plus title) at the same size/weight; the controls are small and left-aligned. In 13 the Ruleset control fills only about 54% of the width and Players about 33%, leaving a ragged empty right edge, while the sheet runs ~72% of screen height. Lots of space, little content.
2. **Choices are not explained.** "Classic" vs "Quick" shows no rule hint, so a new player cannot tell what Quick does (2 tokens pre-released, win = 1 home + 1 capture; `.agents/games/ludo-vortex/product.md`). The competitor's setup and in-match panel both name the variation; ours never says what it means.
3. **Seats section is the weakest part.** 13: "Red · You / Green · Bot / Yellow · Bot / Blue · Bot", each bot row with a bare lowercase `medium ▾` underline dropdown. It looks like a web form, the affordance is tiny (the tap target is 48 dp, but the visible control is a thin underline), difficulty has no description, and with 3 bots you must open 3 dropdowns to change all. The seat dots are 20 px, flat colour, no avatar or token art.
4. **Pass N Play label bug (from code, inferred, not seen on screen).** `_SeatRow` sets `roleLabel = seat.isBot ? 'Bot' : 'You'`. In Pass N Play no seat is a bot, so every row reads "Red · You", "Green · You", "Yellow · You", "Blue · You". Fix to "Player 1..4" (the board in 14 already says "Player 2/3/4" and "You").
5. **No "what do I get" line.** Nothing says what a win pays before pressing Start. The data exists: XP 100 win / 40 loss in every mode, offline XP cap 2,000/day, coins only online (50 per win in free play, max 10 wins/day; `economy-config.ts`). The competitor shows the prize before you commit; ours is silent, so offline play looks pointless.
6. **Double chrome.** In 13 and 15 the lobby profile header (avatar, name, gift, settings, shop) stays visible above the sheet, then the sheet draws its own top edge and title. Two headers stacked, the sheet's top 24% is occupied by chrome and logo that cannot be used. The wallet chips (coins, diamonds) are visible in 15 but hidden behind the sheet in 13. The sheet is neither a clean modal nor a full page.
7. **Inconsistent selected states (15).** Segmented buttons select as gold-filled with a check; the Table chips select as a flat grey fill ("Low · 500" is grey with a check). Three different weights of "selected" on one sheet. The chips also wrap onto two rows (Free, Low | Mid, High) with uneven widths.
8. **Dev-time default of 4 players but the sheet gives no preview of what 2 vs 4 looks like.** Number-only segmented control "2 | 4" with no label such as "players" on the control itself.
9. **Player-count choice cannot express 3 players or teams** (engine supports 3 colours, no UI; Team/2v2 missing). Not a bug, but the control looks complete when it is not. No need to fix for v1; leave room.
10. **Online sheet has no expectation setting.** "Find Match" gives no hint of wait time or bot-fill ("Bots join after 20 s if no one is found", `matchmaking-service.ts:31`), so the first wait looks like a hang. Tell the player up front (or on the search screen).

### Friends flow (16 and code)

11. **Waiting state is empty of information.** 16 shows only the code, the die and "Waiting for a friend...". Missing: which ruleset and how many seats the room has, how many are filled (1/2), who has joined, how long the room lives (24 h server expiry; not shown), and what to do ("Send this code or link").
12. **Share is two tiny icons inside the code box** (copy and share glyphs at right, roughly 26 px visible). Sharing is the one action the player must do here, yet it is the smallest control on screen; the huge gold CTA is **Cancel**, a destructive action painted as the primary button. Hierarchy is inverted.
13. **Panel floats in the middle with a lot of dead space** (16: panel spans about 30-72% of height, everything else is background dice pattern). No ruleset, no player count, no way to change room settings, no "start with bots" option after a wait.
14. **No Join-room moment (not captured).** Join needs the user to type a 6-char code with a keyboard up; the only helper is deep link. No "paste code" button or clipboard detection (inferred from code: none present in `_joinForm`).
15. **Create/Join sheet repeats the whole Ruleset + Players form under a Create/Join segmented control**, so the sheet changes height when switching tabs (Join is short, Create is tall) and the CTA jumps.
16. **No presence, no friend list, no recent players.** Fine for now (Play rating says User interaction No, so friends and chat are out), but note the waiting screen has no empty-state copy that sets the expectation either.

## 3. What the competitor does better (pattern, not art)

Folder 10 (tier setup):
- **One focused card per choice, carousel with peeking neighbours.** You see the current tier large with the next one partly visible at both edges plus arrows. Discovery of "there is more above" is built in. Mode tabs (3 icon+label tabs) sit above, so a mode switch does not reset the tier.
- **The card answers "what do I win" before the CTA:** tier name on a crest, a win/loss trophy chip (+50 / -40), a "WIN!" reward shelf (coin pile "Upto ...", chest, bag), then one big green CTA that carries the price. One decision (swipe), one action (press).
- **Header strip is outside the card:** balances top-left, close top-right, event card top-right. The whole thing is a full-screen page with one X, not a sheet stacked under another header.
- Upsell banner at the bottom edge ("Play on higher bets") pulls the player to climb. (We should do a trophy version, no fees.)
- Info (i) buttons on each reward and on the tab bar: the rules are one tap away instead of crowding the card.

Folder 11 (in-match rules and invite):
- A "Rules" popup with two key/value rows (VARIATION = BLITZ, Team Up = NO) is a compact way to state the rule set at any time. We have no equivalent; the pause menu could add one row ("Rules: Quick").
- A spectator modal with a "Share Invite" button as a clear blue action, "No Spectators" empty state, and a toggle. A named, full-width Share Invite button is exactly what our waiting screen lacks.
- Opponent profile card: name, country, stats, one primary action (Add Buddy) and two small secondary icons (report, chat). Primary/secondary hierarchy is clear. (Out of scope for us now, rating.)

Folder 12 (friends):
- Tabs with icons (4) plus a selected tab that grows, a row list (avatar, name, status line "Offline / 28m ago / Lobby"), per-row CHAT action, a footer line stating the cap ("You can add maximum 25 buddies"), and meaningful empty states. For us the transferable ideas are the status line and the cap footer, once friends exist. The "chat only when online" empty state is a good, honest pattern.

## 4. Proposed changes for Ludo Vortex

Tags: [code] Flutter with existing assets, [art] new illustration/icon/animation, [server] backend. Effort S/M/L. Files under `apps-native/games/ludo/lib/src/`.

### A. The redesigned "Play vs Computer / Online" setup (the must-have; full spec in section 5)

1. **Replace the 72% bottom sheet with a full-screen "Match Setup" page** (slide-up route, back chevron top-left), used by Computer, Online, Friends-create; Pass N Play uses the same page with fewer sections. Removes the double chrome (problem 6). [code] M. `screens/mode_setup_sheet.dart` (extract a shared `MatchSetupScaffold`; keep the return types `LudoLocalMatchConfig`, `LudoOnlineSetupChoice`, `LudoFriendsChoice` and the widget Keys so tests and the device CLI keep working), `screens/home_lobby_screen.dart` (call sites switch from `showModalBottomSheet` to a route).
2. **Rule cards instead of a segmented button.** Two side-by-side cards (Classic, Quick), each with a one-line description from `product.md`. Selected = gold border + check, unselected dimmed. [code] S (icons can be Material icons or code-drawn; [art] optional later for a custom pair of icons).
3. **Player-count tiles with a mini-board glyph** (2 = opposite corners lit, 4 = all four lit), labelled "2 Players" / "4 Players". Code-drawn with four rounded squares in seat colours. [code] S. Leave a third tile slot hidden so 3 players or Teams can be added without a redesign.
4. **Opponents card**: seat rows with a token glyph and an inline 3-way Easy | Medium | Hard chip group (44 dp targets, gold when selected), plus a "All bots" row at the top that sets all three at once (collapsed per-bot override under "Customise" when 4 players). One-line caption under the chips for the selected level ("Medium: finishes and captures when it can"; from `product.md` bot priorities). Replaces the dropdowns. [code] M. Keep the semantics label `'<Color> bot difficulty: <level>'` and add keys per chip.
5. **"Rewards" strip above the CTA** stating what a win and a loss pay, from real config: Computer / Pass N Play: "Win +100 XP, loss +40 XP. Offline play earns XP only (daily cap 2,000)". Online: "Win +100 XP and 50 coins (n/10 today)". Pull numbers from the wallet/economy state, never hard-code; if the value is not available hide the strip. This is the pattern-level answer to the competitor's prize shelf, with no entry fee. [code] S-M (read `LudoWalletState`; check whether the 10/day counter is on the client, if not show the XP line only). [server] only if a "wins left today" counter has to be added to the wallet response (inferred, not verified).
6. **Pin the CTA** in a bottom bar (safe-area aware), full width, 56 dp, label carries meaning: "Start Game" (computer), "Find Match" (online), with a small second line on online: "Bots join after 20 s if no one is found". [code] S.
7. **Fix Pass N Play seat labels** to "Player 1..4" and let the player type short names (optional, local only, no moderation need). [code] S. `_SeatRow` in `mode_setup_sheet.dart`.
8. **Unify selected states** (gold fill + check everywhere, same radius, same height). [code] S. If/when the coin-tier selector is reused, restyle `LudoCoinTierSelector._tierChip` the same way.
9. **Remember the last used choices** (ruleset, player count, difficulty) per mode in local prefs so the repeat player taps one button. [code] S. (Quick win; the competitor's carousel also reopens on your tier, inferred.)

### B. Arena tiers without stakes (already proposed; this is the layout)

The study (`competitor-study-ludo-star.md`, "Arena tiers without stakes") covers the feature. Layout when it ships: replace the two rule cards in section 5 with the carousel card (current tier large, neighbours peeking, mode tabs above), each tier card showing a trophy chip (+N / -N), the XP/coin reward shelf, and a "No entry fee" tag so it is never read as a stake. CTA stays "Find Match". Unlocked by league or level (lock overlay shows "Reach level N"). [code] M, [art] M (tier crests), [server] M (league/trophy config). Do not reuse `LudoCoinTierSelector`. Until trophies exist, ship section A only.

### C. Friends room

10. **Rework the waiting screen into a "Room lobby"**: full-screen, not a floating panel. Top: back (with a confirm that leaves/cancels the room). Middle: the code (kept as hero, tap to copy), then a **primary Share Invite button** (gold, full width, share-sheet with a ready message "Join my Ludo Vortex room: CODE <link>") and a secondary "Copy code". Below: a row of seat slots (2 or 4 avatars; empty slots pulsing "Waiting", filled slot shows "Player joined" with a pop-in) and a room summary chip row ("Classic", "4 players", "Expires in 24 h"). Bottom: **Cancel as a quiet outline/red text button**, and, for rooms with empty seats after N seconds, "Start with bots" (see below). [code] M. `screens/matchmaking_search_screen.dart` (`_RoomCodeChip`, `_searchingContent`). Needs the controller to expose per-seat joins (probably available from the room snapshot; not verified), so seat slots are [code] if present, [server] if the waiting stream only reports "filled".
11. **Make waiting visibly alive**: seat count "1 of 2" updating live, a soft die-roll loop (already exists in `LudoSearchingIndicator`, keep it small), a short tip rotation ("Friends can join with the code or the link"). [code] S.
12. **Start with bots** after room creation (host taps, bots fill the empty seats). Server already supports bot-fill for empty seats (`bot-mover.ts`), but a host-triggered start in a private room is not confirmed. [server] M, [code] S. Optional; skip if it risks the already failing room flows (device E2E S2/S3 failed).
13. **Join flow**: a "Paste code" button that reads the clipboard and fills the field when it matches `[A-Z0-9]{6}`; auto-submit on the 6th character; error text under the field, not a separate dialog, for "not found / expired / full". Fixed-height sheet shared by Create and Join so the CTA does not jump (render Create as the default step 1, "Have a code? Join" as a text link). [code] S-M. `FriendsSetupSheet`, `_showRoomJoinError` in `home_lobby_screen.dart`.
14. **"Recent rooms" list (local only)**: last 3 room codes with ruleset and "Rejoin" while still valid (`activeMatches` already exists for resume). [code] S-M, partly overlaps `_OnlineResumeCard`.
15. **Friends list, presence, buddy requests, chat**: defer (Phase 3 in the study). The Play rating says User interaction No (`open-questions.md` #9). When it ships use the competitor's pattern: tabs with icons (Friends | Requests), row = avatar + name + status line (Online / Offline / "in a room"), one action per row (Invite), cap footer ("up to N friends"), honest empty states. No Facebook import; friend code and link only. [server] L, [code] L, [art] S. Needs the rating re-answer first.
16. **Searching (online matchmaking) screen**: add a seat strip that fills with silhouettes, an elapsed timer ("0:12") and the bot-fill hint at 20 s ("No one yet. A bot will join soon."). [code] S. Same file as above.

### D. Cross-cutting

17. **Info (i) on Ruleset** opening a 3-line rules dialog (reuse `how_to_play_screen.dart` content). Add a "Rules: Classic / Quick" row to the pause dialog (competitor's in-match Rules panel pattern) so a player can check what is on mid-match. [code] S. `screens/pause_quit_dialog.dart`.
18. **Empty/failure states**: the failed branch in `matchmaking_search_screen.dart` has an icon + message + Back. Add a "Try again" primary and keep Back secondary. [code] S.

Priority order for the owner: 1-9 (setup redesign), 10-11-13 (room lobby), 17, then B when trophies exist, then 15 when the rating allows.

## 5. Mock-up specs (for another agent to draw in HTML/CSS)

Reference frame: 390 x 844 pt phone (iPhone 14 class; ours were captured at 1170 x 2532 px = 3x). Percentages are of screen height (844). Palette: background deep blue `#0b1a4a` top to `#1a2f7a` bottom (the app uses `#0B1E4A`/`#14306E`), gold `#f5b800` (app gold `#FFC93C`, deep `#C9860B`), text white / cream `#FFF8E7`, green confirm `#2bb673` (use only for confirm/online-ready states), red `#E23B3B` for badges. Seat colours: red `#E23B3B`, green `#1FA35B`, yellow `#F6C445`, blue `#2E6FE0`. Fonts: Lilita One for titles/CTA, Nunito for body. Panels: radius 24, 2 px gold border, soft shadow (`0 6px 12px #00000066`).

### Mock 1: Match Setup page, "Play vs Computer" (and Online, differences listed)

BEFORE (what exists, 13): lobby profile header still visible (6-27%), sheet from 24% to 94% with title (27%), "Ruleset" label + 54%-wide segmented control (30-40%), "Players" + 33%-wide control (42-51%), "Seats" + 4 rows with underline dropdowns (53-82%), Start button (87%).

AFTER (full-screen page, no lobby header behind it):

| # | Region | Height | Content |
|---|---|---|---|
| 1 | Safe area / status bar | 0-5% | transparent over the animated vortex background (same `LudoBackground`, darker scrim 35% so text stays readable) |
| 2 | Header bar | 5-12% (60 pt) | Left: round gold back button 44 pt (chevron). Centre: title "Play vs Computer" (Lilita 26, cream, dark outline). Right: info "i" round button 44 pt (opens rules). For Online: also coin and diamond chips left under the title row? No: put them right of the title in a second line to avoid crowding; keep only on Online. |
| 3 | Rules section | 12-34% | Small section label "Rules" (Nunito 700, 14, 70% cream, letter-spaced) then two cards side by side, each 47% width x 16% height (about 135 pt), gap 12. Card: icon top-left 36 pt (Classic = star ring; Quick = lightning), title (Lilita 22), one description line (Nunito 13, 2 lines max). Classic text: "Full game. Roll a 6 to leave the yard." Quick text: "2 tokens start out. Win with 1 home + 1 capture." Selected card: navy `#14306E` fill, gold 3 px border, gold check badge 22 pt top-right, scale 1.0; unselected: `#0b1a4a` fill 85% opacity, 1 px cream-30% border, scale 0.97. |
| 4 | Players section | 34-48% | Label "Players". Two tiles 47% width x 11% height (about 93 pt). Each tile: mini-board glyph left (44 pt square, four rounded corner squares; lit ones in seat colours, unlit at 25% opacity: 2 = red + yellow lit on opposite corners, 4 = all four), text right "2 Players" / "4 Players" (Lilita 20) with caption "You vs 1 bot" / "You vs 3 bots" (Nunito 12). Same selected/unselected styling as the Rules cards. (Pass N Play captions: "2 people" / "4 people".) |
| 5 | Opponents card | 48-76% | Panel (navy `#0b1a4a`, 1 px gold-30% border, radius 20) headed "Opponents" with a right-aligned "All bots" 3-chip group (Easy / Medium / Hard, each chip 64 x 36 pt, gold when selected). Rows (4 players: 4 rows; 2 players: 2 rows), each 52 pt: token glyph in the seat colour (28 pt) + label ("You" cream bold; "Bot" for bots) + right-aligned 3-chip group Easy / Medium / Hard (each chip 64 x 44 pt target; selected gold fill + dark text, unselected outlined). Per-bot rows start collapsed behind "Customise bots" for 4 players (one tap expands, 150 ms ease), always open for 2 players. A one-line caption under the group in cream 70%: "Medium: finishes and captures when it can." |
| 6 | Rewards strip | 76-83% | Slim pill, full width, navy, 1 px gold border. Left: small trophy/XP star icon. Text (Nunito 14): Computer: "Win +100 XP . Loss +40 XP"; second line smaller 12, 60%: "Offline play earns XP only." Online: "Win +100 XP . +50 coins" with "n/10 coin wins today". Hide the strip entirely if values are unavailable (never invent numbers). Pass N Play: hide ("Just for fun, no rewards." if XP is not given for pass-and-play; verify in `economy-config` before showing). |
| 7 | CTA bar | 85-95% | Pinned: gold 3D button full width minus 24 pt margins, 56 pt high, label "Start Game" (Lilita 24, dark `#1A1030`), above it nothing else. Online variant: green is NOT needed; keep gold, label "Find Match", sub-line under the button (Nunito 12, cream 70%): "Bots join after 20 seconds if no one is found." Debug build only: small "All bots demo" text button below, 8 pt gap. |
| 8 | Bottom safe area | 95-100% | spacer |

Differences by mode:
- **Online:** region 5 (Opponents) is replaced by a "Match with" card: "Players you meet are random. Bots fill empty seats after 20 s." with a small globe icon; coin and diamond chips appear in the header. If `coinTablesEnabled` is ever true, a "Tables" row would go between 4 and 6 (Free default, chips in the same selected style); do NOT show it for v1.
- **Pass N Play:** region 5 becomes "Players" with 2 or 4 rows "Player 1..4" (editable name field, token glyph), no difficulty chips.
- **Friends, Create:** same as Online, CTA "Create Room", plus the segmented switch "Create | Join" turned into a small text link under the CTA ("Have a code? Join a room") so the page does not change height.

Motion and feedback (all [code]): rule and player cards scale 0.97 to 1.0 with a 120 ms ease and a soft gold glow on selection; check badge pops in (scale 0.6 to 1.0, 150 ms); changing player count cross-fades the Opponents rows (180 ms); CTA has the existing 3D press depth; page enters with a 220 ms slide-up. Honour reduce-motion.

Taps to start a default game: 1 (Start Game). Taps for the common change "Quick, 2 players, Hard": 3 taps (Quick, 2, Hard). Today: 4-5 taps including opening a dropdown.

### Mock 2: Room lobby (create room, waiting for friends)

BEFORE (16): floating panel 30-72%: "Room code" label, boxed code with two small icon buttons, die ring, "Waiting for a friend...", gold Cancel button.

AFTER (full-screen, same background):
| # | Region | Height | Content |
|---|---|---|---|
| 1 | Header | 5-12% | Back chevron (confirm "Close this room?"), title "Your Room" |
| 2 | Summary chips | 13-17% | Three pills centred: "Classic", "4 players", "Open 24 h" (Nunito 13, navy pill, gold-30% border) |
| 3 | Code card | 18-38% | Panel; label "Room code" (cream 70%); code `7M8LOW` in Lilita 44 with 10 px letter-spacing, centred; tap anywhere on the card copies it, a toast chip "Copied" slides up for 1.5 s; underneath a row of two buttons: primary gold full-width-ish "Share Invite" (56 pt, share icon), secondary outlined "Copy code" (44 pt). |
| 4 | Seat strip | 40-60% | Label "Players 1 of 4". A row (2 or 4 slots, 60 pt avatars, gap 12): slot 1 = you (avatar with your seat colour ring, "You"), other slots = dashed circles with a faint pulsing seat-colour ring and "Waiting". When someone joins the slot fills with a pop-in and "Joined" for 1 s. Small die loop (`LudoSearchingIndicator`, 40 pt) between label and strip is optional. |
| 5 | Tip line | 62-66% | cream 60%: "Friends can join with the code or the link." |
| 6 | Footer | 85-95% | Left-weighted: "Cancel room" as a text/outline button (cream, 44 pt), NOT gold; right: "Start with bots" (gold, only after the room has been open 20+ s, hidden if the server cannot do it). When all seats fill, the page flips to a 3-2-1 "Starting..." in the same position and launches the board. |

Taps to share: 1 (today: finding the 26 px icon inside the code box).

### Rationale summary for the reviewer

The competitor wins on three things: a card that states the prize before the button, one clearly dominant action per screen, and information on every state (presence, caps, empty states). The mock-ups copy none of its art or layout; they take the same three principles and fit them to our no-fee economy: show what a win pays in XP and coins that already exist, make Share the hero of the room screen, and explain what each rule choice means.

## 6. Notes, assumptions and not verified

- The shipped online sheet (no Table row) was not captured; inferred from code and decision log (coin tables off).
- Whether the room waiting stream exposes joined seats, and whether the client holds a "coin wins today" counter, was not verified; marked in the items above.
- I did not run the app; all layout percentages are measured from the 1170 x 2532 screenshots.
- Competitor numbers (star and disco-ball counts, "required to play" footers) are not understood by the original notes, so nothing here depends on them.
- Competitor "Add Buddy", chat and Facebook/WhatsApp connect are out of scope (Play rating: User interaction No; study says no social-network import).
