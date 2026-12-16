# Ludo Vortex: feature inventory (as of 2026-12-16, branch main, read-only audit)

Paths are relative to the repo root. `APP` = `apps-native/games/ludo/lib/src`. `API` = `packages/api/src/games/ludo`.
Docs: `AG` = `.agents/games/ludo-vortex`, `DOC` = `docs-internal/gaming/ludo-economy.md`.
Legend: EXISTS = built and reachable in the client; PARTIAL = built but gated, unwired or incomplete; MISSING = nothing in code.

## 0. Caveats that change how to read "exists"

1. **Online is built but not proven live.** Rooms, matchmaking and coin tables exist in code. Device E2E (2026-12-10) FAILED for phone-created rooms (S2), deep-link join (S3) and the coin table payout (S11). S8 to S10 (background/resume, transport, kill/relaunch) were blocked. Source: `AG/decisions-log.md:44`, `AG/open-questions.md:36-39`. Several fixes (surrender, Apple sign-in, account deletion) are noted as "needs API deploy". The server, Firestore rules and RevenueCat/AdMob consoles were still "human step, not done" per `AG/open-questions.md:10-11`.
2. **Equipped store themes do not change the match.** Dice, token and board themes can be bought and "equipped", but the equip choice is only saved and shown in the store. No match component reads it (`AG/decisions-log.md:24`; `AG/open-questions.md:19`). A grep of `APP/game/` and `APP/screens/game_board_screen*.dart` finds no use of `LudoEquipStore`. Store theme art is code-drawn placeholders (task 26f art skipped, `AG/decisions-log.md:23`).
3. **Vortex Pass is only 1 of 3 perks enforced.** Only the +50% daily reward is enforced server-side (`API/wallet-routes.ts:437,466-474`). `freeThemesPerMonth` and `exclusiveDiceThemeItemId` (`dice_vortex_pass_exclusive`) exist only in config (`API/economy-config.ts:403-404`). Nothing else in `packages/api/src` uses them, and that item id is not in the `themes` catalog. The Pass tab lists all three perks as static text (`APP/screens/store_screen.dart:34-37`).
4. **Coin tables are OFF for v1** (`coinTablesEnabled: false`, `API/economy-config.ts:206`). So there are no stakes and no wagering in the shipped build.
5. **Rewarded ads are Android-only and unprovisioned.** The iOS build has no ad units, and the ad UI is hidden there (`AG/decisions-log.md:57`). The AdMob console and SSV setup are still undone (`AG/open-questions.md:20`).
6. **No localization**: English only (store listing en-US; Hindi is open question #10).

## 1. Modes

| Area | Status | Evidence |
|---|---|---|
| vs Computer (Easy/Medium/Hard bots, 2 or 4 players) | EXISTS | Lobby tile `APP/screens/home_lobby_screen.dart:1346-1348`. Setup sheet with difficulty per bot seat: `APP/screens/mode_setup_sheet.dart:82-84,220-226,238-239`. Bot strategies: `AG/product.md:44-48` |
| Pass N Play (one device) | EXISTS (2 or 4 seats in the sheet; docs say 2-4) | Tile `home_lobby_screen.dart:1367-1369`; `mode_setup_sheet.dart:87-100`; hand-over interstitial `APP/screens/pass_and_play_interstitial.dart` |
| Play with Friends (private room, 6-char code, invite link) | PARTIAL (built; device E2E failed S2/S3) | Tile `home_lobby_screen.dart:1395-1397`; `FriendsSetupSheet` `mode_setup_sheet.dart:667`; server `API/room-service.ts:43-50` (24 h expiry, code length 6, alphabet A-Z0-9); deep link `w3dev-ludo://room/<code>` (`API/contracts.ts:266`). Tile disabled with "Not available yet" when no online client |
| Online random matchmaking (bot-fill) | PARTIAL (built; S5/S6 passed on iPhone, S8-S10 blocked) | Tile `home_lobby_screen.dart:1419-1421`; `API/matchmaking-service.ts:31,40` (bot-fill after 20 s; filled bots default to "medium"); `MatchmakingSearchScreen` `APP/screens/matchmaking_search_screen.dart` |
| Online coin tables (Low 500 / Mid 2,000 / High 10,000) | PARTIAL, switched OFF | Config `economy-config.ts:206-232` (5% rake; 2p winner 95%; 4p 1st 70% / 2nd 25%). Client tier picker `mode_setup_sheet.dart:535,567` only shows when the server flag is true. Settlement code is dormant. Re-answer the Play rating questionnaire before enabling (`AG/decisions-log.md:65`) |
| Variant: Classic | EXISTS | Segmented button in all three sheets (`mode_setup_sheet.dart:222,449,786`); rules `AG/product.md:21-31` (no blockades, 6 to leave yard, 3 sixes forfeit, capture gives a bonus roll) |
| Variant: Quick (Ludo King Quick) | EXISTS | `AG/product.md:33-42`: 2 tokens pre-released; win = 1 home + at least 1 capture, or all 4 home (`AG/decisions-log.md:50`) |
| Other variants: Rush, 1 Kill Win, Mask, Team/2v2, 3-player | MISSING | Rush/1 Kill/Mask are "currently out" (`AG/open-questions.md:8`). Player-count selectors offer only 2 or 4 (`mode_setup_sheet.dart:238-239,465-466,798-799`). Engine supports 3-player colours (`AG/decisions-log.md:46`) but no UI selector exposes it |
| Resume local match after restart | EXISTS | `_ResumeCard` `home_lobby_screen.dart:1681`; single slot, no history (`APP/state/ludo_local_save.dart:136-142`) |
| Resume online match | EXISTS | `_OnlineResumeCard` `home_lobby_screen.dart:1742`; `API/active-matches.ts` |
| Turn timer / AFK handling (online) | EXISTS | 30 s turn (`API/timeout.ts:18`), 15 s first-turn grace (`:34`), forfeit after 3 misses (`:21`), auto-move on timeout; bots fill empty or dropped seats (`API/bot-mover.ts:46`, 1.2 s think time) |
| Quit = forfeit (online) | EXISTS (needs API deploy) | `AG/decisions-log.md:59`; `API/seat-commands.ts`; pause dialog warns |
| Auto-move when only one real choice | EXISTS | `APP/screens/game_board_screen_auto_move.dart`; `AG/decisions-log.md:48` |
| Server-authoritative dice, replay-parity engine | EXISTS | `API/engine.ts`, `API/dice.ts`, `API/parity.test.ts`; `AG/product.md:50-53` |

## 2. Currencies, XP, levels

| Area | Status | Evidence |
|---|---|---|
| Two currencies: coins (soft), diamonds (premium) | EXISTS | `API/economy-config.ts:17`; wallet `API/wallet-routes.ts:70-93`; HUD `APP/widgets/ludo_wallet_hud.dart`. Never cashable (`DOC:16-25`) |
| Starting balance | EXISTS | 5,000 coins + 20 diamonds, one-time grant (`economy-config.ts:181`; route `wallet-routes.ts:335`) |
| Coin sources | EXISTS | Online wins (free play: 50 coins, max 10/day, `economy-config.ts:409-410`), daily login, rewarded ads, level-ups, IAP, starter grant. **No coins offline** (`AG/economy.md:38-39`) |
| XP in every mode | EXISTS | 100 per win, 40 per loss (`economy-config.ts:183-184`). Offline XP capped at 2,000/day (`:185`), enforced at `wallet-routes.ts:270-287`; offline XP queue `APP/state/ludo_offline_xp_queue.dart` |
| Level curve | EXISTS | `xpRequiredForLevel = 100 * level^1.6` rounded to 10 (`economy-config.ts:48-54`); no level cap in code |
| Level-up rewards | EXISTS | `100 * newLevel` coins every level, +10 diamonds every 5th, free theme every 10th from a rotating pool (`API/progression-service.ts:97-117`; `economy-config.ts:186-189`). The pool is only the 10 priced themes, so it repeats (`progression-service.ts:30-48`) |
| Level badge + XP bar, level-up celebration | EXISTS | `APP/widgets/ludo_wallet_hud.dart` (`LudoLevelBadge`, `:63`); `APP/widgets/ludo_level_up_celebration.dart:173-199` ("LEVEL UP!", unlocked-theme line) |
| Level titles / ranks / trophies | MISSING | Only numeric level. `/profile` returns only `{level, xp, xpRequiredForNextLevel}` (`wallet-routes.ts:95-116`) |

## 3. Daily reward, ads, free rewards

| Area | Status | Evidence |
|---|---|---|
| 7-day daily reward calendar | EXISTS | Day 1-7: 200, 250, 300, 350, 400, 500, then 750 coins + 5 diamonds (`economy-config.ts:191-199`). Screen `APP/screens/daily_reward_screen.dart` (claim button, calendar, "Claimed today"). API `wallet-routes.ts:400,448` |
| Streak grace | EXISTS | 1 missed day is forgiven; 2 or more reset to Day 1, UTC dates (`API/economy-daily-reward.ts:21-51`; `AG/decisions-log.md:54`) |
| Auto-open daily reward in lobby, claimable badge | EXISTS | `APP/screens/daily_reward_auto_open.dart` (once per local day); gift button `home_lobby_screen.dart:1620` |
| Daily-reward push reminder | MISSING (deferred) | `AG/decisions-log.md:58`: "deferred to a later build". No push dependency in the app |
| Rewarded ads | PARTIAL (Android code complete; console unprovisioned; iOS none) | 100 coins x5/day, 5 diamonds x2/day (`economy-config.ts:200-205`). AdMob SSV callback `API/rewarded-ads-routes.ts:116-149`, `API/admob-ssv.ts`; client `APP/net/ludo_ads_service.dart`; UI "Free rewards: Watch a short video" `daily_reward_screen.dart:465-472`. No interstitial or banner ads (`AG/economy.md:25`) |
| Level-up gifts / chests / spin wheel / lucky draw / scratch card | MISSING | No code. Grep for spin, wheel, chest, lucky across the Ludo app and API found nothing relevant |
| Missions / daily quests / achievements | MISSING | No code (grep) |
| Sign-in bonus beyond calendar, "free coins every N hours" timer | MISSING | Not in config |

## 4. Store and cosmetics

Store screen `APP/screens/store_screen.dart:39`: tabs **Dice, Tokens, Boards, Currency Packs, Pass**. It has preview sheets (`APP/widgets/ludo_theme_preview_sheet.dart`), a confirm-purchase dialog, "Free coins"/"Daily rewards" shortcut (`:360-376`) and Restore purchases (`:550`). The server purchase endpoint is `wallet-routes.ts:163` (atomic).

| Item type | Count | How unlocked | Status | Evidence |
|---|---|---|---|---|
| Dice skins | 6 (Default free; Classic Wood, Neon Vortex, Marble, Galaxy, Gold) | 1,500 coins or 30 diamonds, or level-up grant | EXISTS in store; PARTIAL: equip is saved but does not re-skin the in-match die | `economy-config.ts:234-275` |
| Token skins | 4 (Default; Gem, Robot, Animal) | 2,500 coins or 50 diamonds | same as above | `economy-config.ts:276-303` |
| Board themes | 3 (Default; Cosmic, Royal) | 80 diamonds only | same as above | `economy-config.ts:304-324` |
| Board layouts (distinct from themes) | 4 (Corner Pods default, Orbit Arena, Vortex Tabletop, Astral Diamond) | Free, chosen in Settings or the pause menu, live mid-match; each has its own board skin, token shapes and pods | EXISTS | `APP/state/ludo_board_layout_setting.dart:12-40`; `APP/screens/board_layouts/*`; `AG/board-layouts-plan.md` |
| Avatars | 8 (4 colours x face/spark), code-drawn | Free, picked in onboarding | EXISTS (tiny set; no unlockable or purchasable avatars; no photo avatar) | `APP/widgets/ludo_avatar.dart:46-86` |
| Avatar frames / profile borders | 0 | | MISSING | none |
| Emote / sticker / chat packs, dice sounds, victory effects | 0 | | MISSING | none |
| Collections / albums / card sets | 0 | | MISSING | none |
| Vortex Pass exclusive dice | designed, not delivered | | PARTIAL (config only, see caveat 3) | `economy-config.ts:404` |
| Currency packs (IAP) | 7 consumables | Starter Pack (3,000 coins + 30 diamonds, ₹49 / $0.99, flagged once-only in docs, not server-enforced, `AG/open-questions.md:22`); Coins S/M/L 5.5k / 30k / 110k (₹99 / 399 / 1,499); Diamonds S/M/L 100 / 600 / 1,600 (₹149 / 699 / 1,699) | EXISTS via RevenueCat; needs prod RevenueCat project and keys | `economy-config.ts:326-389`; `API/iap-catalog.ts`; `API/revenuecat-routes.ts:120,208`; client `APP/state/ludo_iap_state.dart`. iOS shows "Store unavailable" until the key is set (`AG/open-questions.md:44`) |
| Remove Ads IAP | MISSING by design | Decided against (`AG/economy.md` header and `AG/decisions-log.md:20`). Moot, since there are no forced ads | | |

## 5. Subscription / season pass

| Area | Status | Evidence |
|---|---|---|
| Vortex Pass monthly subscription (₹199 / $3.99) | PARTIAL | Product `ludo_vortex_pass_monthly` (`economy-config.ts:391-408`). RevenueCat webhook plus sync grants entitlement (`revenuecat-routes.ts:120,208,253`). Entitlement logic `API/vortex-pass.ts:7-15`. Perks: +50% daily reward is enforced; 1 free theme per month and the exclusive dice are not delivered (caveat 3). Open risk: Play `product_id` may carry a `:base_plan` suffix the webhook rejects with 422 (`AG/open-questions.md:21`) |
| Season pass with tiered free/premium reward track | MISSING | No season, battle-pass or tier code. Vortex Pass is a flat perk subscription, not a track |
| VIP tiers / subscription trial | MISSING | none |

## 6. Social

| Area | Status | Evidence |
|---|---|---|
| Player profile (name, avatar, level) | PARTIAL | Onboarding picks name + avatar (`APP/screens/onboarding_profile_screen.dart`). Lobby header shows them plus the wallet HUD (`home_lobby_screen.dart:1502`). There is no profile screen and no public profile |
| Player stats (games played, win rate, captures, streaks) | MISSING | No stats model; server `/profile` is level and xp only; no match history ("no history of past matches", `ludo_local_save.dart:140-142`) |
| Match history | MISSING | same |
| Leaderboards (global, friends, weekly) | MISSING | Grep: zero hits in the app and API |
| Friends list, add by ID, invite friends | MISSING (room code and invite link only) | The only friend path is a private room code/link: `FriendsSetupSheet`, `matchmaking_search_screen.dart:259` (copy/share code chip), deep link `API/contracts.ts:266` |
| In-match chat, quick chat, emotes, stickers | MISSING (explicit decision) | Play rating submitted with "User interaction: No" (`AG/store-listing.md:56`); `AG/open-questions.md:9`; comment at `APP/screens/board_layouts/vortex_tabletop_layout.dart:10-13`: "Chat, emotes... intentionally absent". Online opponents show as "Player N" |
| Gifting (coins or items to friends) | MISSING | none. Also conflicts with "never transferable" policy (`DOC:16-25`) |
| Clubs / teams / guilds | MISSING | none |
| Tournaments / events / limited-time events | MISSING | none |
| Private-room voice chat | MISSING | none |

## 7. Settings and account

| Area | Status | Evidence |
|---|---|---|
| Sound, Music, Vibration toggles | EXISTS | `APP/screens/settings_screen.dart:187-212` (also in the pause dialog `pause_quit_dialog.dart:159-181`). Audio assets: music loop and 7 SFX, CC0 transcoded to AAC (`APP/../assets/audio`; `AG/decisions-log.md:52`). Haptics `APP/audio/ludo_haptics.dart` |
| Reduce motion | EXISTS | `settings_screen.dart:214-220` |
| Board layout picker (4 layouts) | EXISTS | `APP/widgets/ludo_board_layout_picker.dart`; Settings and pause menu |
| Dice position: Centre (default) / By player | EXISTS | `APP/state/ludo_dice_position_setting.dart:11-22`; `APP/widgets/ludo_dice_position_picker.dart`; `AG/decisions-log.md:53` |
| Portrait/landscape, left-handed layout, colour-blind option | MISSING | none |
| Language selector | MISSING | English only |
| How to play | EXISTS | `APP/screens/how_to_play_screen.dart`; link in Settings `settings_screen.dart:246` |
| Account linking: Google (all) and Sign in with Apple (iOS) | EXISTS | Settings account panel `APP/widgets/ludo_account_panel.dart` (save progress, switch to an existing profile or keep playing as guest, no merge: `AG/decisions-log.md:60-61`). Guest = Firebase anonymous (`AG/product.md:54-55`) |
| Sign out, in-app Delete account (2 confirmations) | EXISTS | `ludo_account_panel.dart:118`; `ludo_account_dialogs.dart:94-125`; server `API/account-routes.ts:37` |
| Notifications (push, local reminders) | MISSING | no FCM or local-notification dependency in `pubspec.yaml` |
| Rate-us prompt, share-app, support link | MISSING in app (support and privacy exist only as web URLs for the store) | `AG/store-listing.md:18-21` |
| Cloud save / restore on new phone | EXISTS (needs a linked account) | wallet, XP and inventory are server-side; panel copy "follows you to a new phone" |

## 8. Onboarding

| Area | Status | Evidence |
|---|---|---|
| Splash, welcome, name and avatar, interactive tutorial (roll, leave yard, capture; scripted dice), skip | EXISTS | `APP/screens/splash_screen.dart`, `onboarding_welcome_screen.dart`, `onboarding_profile_screen.dart`, `onboarding_tutorial_screen.dart:1-60`; replayable from Settings (`AG/product.md:81-82`) |
| Age gate | MISSING by decision | onboarding collects name and avatar only (`AG/decisions-log.md:28`) |

## 9. Look and feel (differentiators vs plain Ludo)

- Flutter + Flame board, with 4 full board-layout skins and mockup-matched yards and token shapes (`APP/game/skins/*`).
- 3D-cube dice throw animation (HUD and centre throw), capture and home-arrival particles, confetti (`APP/widgets/ludo_rolling_die.dart`, `APP/game/ludo_capture_particles.dart`, `ludo_home_arrival_burst.dart`, `ludo_confetti.dart`; `AG/decisions-log.md:51,53`).
- Turn highlight and legal-move highlight (`APP/game/ludo_turn_highlight.dart`, `ludo_legal_move_highlight.dart`); server turn-deadline countdown on the active pod.
- Accessibility: Semantics labels, 48dp targets, reduced motion, not colour-only (`AG/product.md:101-104`).
- Original art only; art slots `store_<itemId>` exist but no bitmaps generated (`AG/decisions-log.md:23`).
- Dev tooling (not player-facing): debug "online preview" mode, admin CLI (`bun run ludo:admin`), automation overlay.

## 10. Owner already decided to skip or defer

| Item | Decision | Source |
|---|---|---|
| Coin-stake tables in v1 | OFF behind `coinTablesEnabled`; Play rating "Simulated gambling: No"; re-answer Yes before ever enabling | `AG/decisions-log.md:65`; `AG/open-questions.md:9,18` |
| Chat / emotes / quick chat | Not built; rating submitted "User interaction: No"; needs moderation, block/report and friends-only work before shipping | `AG/open-questions.md:13`; `AG/store-listing.md:56` |
| Rush / 1 Kill Win / Mask modes | Out of scope for now (open question) | `AG/open-questions.md:12` |
| Daily-reward push reminders | Deferred to a later build | `AG/decisions-log.md:58` |
| Remove Ads IAP | Not offered (no forced ads, so none to remove) | `AG/decisions-log.md:20`; `AG/economy.md` |
| Interstitial / banner ads | Never; rewarded only | `AG/economy.md:25` |
| Art session 26f (economy art) | Skipped; store art is code-drawn placeholders | `AG/decisions-log.md:23` |
| Applying equipped themes in-match | Deferred, needs art plus component theming | `AG/decisions-log.md:24`; `AG/open-questions.md:19` |
| Age gate | Not invented | `AG/decisions-log.md:28` |
| Account merge on sign-in conflict | No merge; switch or stay guest | `AG/decisions-log.md:61` |
| Apple token revocation on delete | Not done; shared Firebase login with other W3 games | `AG/decisions-log.md:63` |
| Localization (Hindi first?) | Open, undecided | `AG/open-questions.md:10` |
| Match-view exposes seat UIDs to co-players | Open privacy item | `AG/open-questions.md:34` |
| Ludo King-style quirks we deliberately differ on | No blockades, no points system in Classic/Quick | `AG/product.md:29,40` |

## 11. One-glance summary

Strong and built: rules (Classic, Quick), bots (3 levels), local modes, 4 board layouts, dice and board polish, wallet/XP/levels, daily calendar with grace, rewarded ads (Android), store with 13 theme items (3 free defaults + 10 priced: 5 dice, 3 token, 2 board), IAP packs, Vortex Pass subscription (partial), guest/Google/Apple account with deletion, tutorial.
Not built: leaderboards, stats/history, friends list, chat/emotes, gifting, clubs, tournaments/events, achievements/missions, spin/chests, collections, season-pass track, notifications, localization, avatar/frame catalogue.
