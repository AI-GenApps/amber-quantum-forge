# Ludo Vortex competitor study

What a leading Ludo game does beyond the board, what Ludo Vortex is missing, and what to add.

_Based on 65 screenshots of the competitor (Ludo Star, Android, captured 14 Dec 2026) and a read-only audit of Ludo Vortex on 16 Dec 2026._

## Summary

Ludo Star is plain Ludo wrapped in a loop: each match pays out coins, XP, trophies, season points and collectible dice faces and token parts, which feed an album, a league ladder, a season track and timed events, backed by social hooks and a shop. Ludo Vortex has the board, the wallet, the daily reward and the store, but nothing that links a finished match to the next reason to play, and cosmetics a player buys do not even show up in matches yet. We recommend a first batch that fixes this on systems we already have.

The study now also includes a screen-by-screen review of our own screens, with a ranked UI fix list (the top five are the first changes to ship) and before and after mock-ups.

**Recommended first batch (Phase 1)**

- Show equipped dice, token and board themes inside matches (prerequisite for selling or rewarding any cosmetic).
- Profile screen with rank titles, a level bar, win rate, streaks, per-mode wins and captures.
- Match summary upgrade: podium, itemised rewards, an opt-in reward video, and Play again.
- Deliver the Vortex Pass perks the Pass tab already promises (1 of 3 works today).
- Lobby notification badges and a one-time bonus for linking an account.

## The competitor's engagement loop

The competitor screens are static, so the loop below is assembled from what each screen shows. Every step lists what was seen and what is our inference. In the diagram, a solid arrow means the connection between two steps is visible in the screenshots; a dashed arrow means we are guessing how the steps connect.

```
Play --> Earn ..> Collect --> Rank ..> Events ..> Social ..> Spend  ..> back to Play

  -->   link between the two steps is visible in the screenshots (seen)
  ..>   link is our inference
```

Step by step. Each step lists what the screenshots show and what we infer.

### Play

Seen:
- Home mode carousel: 2 Player, 4 Player, Team, a live Gold Rush event mode, a streak event, private tables, VIP, Offline.
- Setup screen: five entry tiers with Classic, Arrow and Blitz tabs; an in-match rules panel shows the variation and a team-up flag.

Inference:
- The rules of Arrow, Blitz, Gold Rush and the streak event are not shown. Streak and event modes probably exist to make one match turn into several.

### Earn

Seen:
- Tier cards show a trophy swing per match (+N on a win, -N on a loss), an "up to" coin prize, a chest and star-count bags.
- Results show a first-place coin prize; the avatar carries a progress bar (what it counts is not clear); the season screen carries a Season Points bar (SP).
- Track rewards include gems, coins, keys, dice faces and board skins.

Inference:
- Dice faces and token parts probably drop from matches (the album says "found"), but no screen shows the source. The meaning of the star and disco-ball numbers on tier cards is unknown.

### Collect

Seen:
- Album with six tabs (dice, tokens, boards, avatars, frames, emoji), grey "not found" silhouettes, a search button and an Active slot.
- Dice sets need 6 faces; token and frame sets show n/4 parts; some dice cannot be used until all six faces are found; two sets show a 100-gem bonus for completing the faces.
- Fusion tab: a locked die lists the dice it needs; forging plays a spark animation and a collect ceremony.

Inference:
- The xN counts on dice tiles are probably duplicate copies that feed fusion; this is not confirmed. Cosmetics look purely visual (no gameplay effect seen).

### Rank

Seen:
- Profile: current league, last league, a top-tier slot, a rank title (a word plus a numeral), a level, a trophy count.
- League-locked frames labelled "Win to Unlock".
- Season 61: timer, SP bar, a tier track with a free row and a premium row, and a vault that needs 5 keys.

Inference:
- Leagues probably reset on a schedule (the "last league" field suggests it). Thresholds, cadence and how Season Points are earned are unknown.

### Events

Seen:
- Home tiles with countdowns in days, hours and minutes; a locked tile with minutes left; the right-hand tiles changed between two screenshots, so they rotate.
- A Gold Rush ON/OFF toggle with a timer; a themed event hub; an event shop "Ends in 2d 9h"; EVENT sub-tabs inside the album.

Inference:
- Cadence of rotation, who decides it and whether timers are per player or global are not visible.

### Social

Seen:
- Friends modal (four tabs, online dots, a 25-buddy cap, chat only with online friends).
- In-match quick chat: 18 preset phrases, 8 reaction faces and free text (100 characters) behind a ban warning; spectators panel with Share Invite and Mute All.
- Opponent card with the same stats block and Add Buddy; REMATCH on results (the tip says rematches are private games).

Inference:
- Rematch and Add Buddy are probably there to turn a stranger match into a repeat session. Whether chat or emoji cost anything is not shown.

### Spend

Seen:
- "+" buttons on the currency pills and a SALE tag; the shop has a timed deal (three single items at 800 INR each).
- Event bundles at 550 and 1700 INR, the bigger one adding a cosmetic aura and sound; Gold Pass banners on every season preview sheet.
- Gem cost of 2 for undo; "required to play" footers that sit above the entry cost on the higher tiers.

Inference:
- What gems buy besides undo and the Gold Pass price are not shown. A coin shortfall at a tier probably sends the player to the shop, then back to Play, which closes the loop.

### Always-on feeders

Seen:
- Rewarded video slots: Free! tiles on home and a "Recover GOLD" watch button on the results screen.
- Notification counts on Shop, Friends, Clubs, album tabs and event tiles; a checklist icon with a count of 2 on the season hub.

Inference:
- The checklist is probably daily or season tasks (its contents were not opened).

A typical session (inference): open the app, clear the free and timed tiles, play two to four matches that each pay in several currencies, check the album and season track for something that just completed, glance at a limited deal, and leave with a timer or a badge pulling the player back. Our guess is that the pull comes from many small unfinished goals at once rather than from any single feature.

## Feature gap table

Ludo Vortex status is Exists, Partial or Missing. Recommendation is Adopt (copy the idea), Adapt (change it to fit our rules and style) or Skip.

| Feature | Competitor (seen) | Ludo Vortex today | Recommendation |
|---|---|---|---|
| Currencies and top-up | Three top-bar pills (coins, gems, a time value in hours), each with a "+" shortcut; a SALE tag on the store shortcut; a Shop tab with a badge. | **Partial.** Coins and diamonds with a wallet HUD, 7 currency packs and the Pass in the store. The audit did not record tap-to-top-up on the pills, a sale tag or a third resource. | **Adapt.** Make the pills open the matching store tab. Skip the timed third resource: it gates play and we have no waiting. |
| Level and rank titles | Numeric level plus a rank title (a word and a numeral) on the profile; a progress bar on the avatar (what it counts is not clear); a separate trophy count. | **Partial.** Level, XP bar and a level-up celebration with rewards; no titles. | **Adopt.** Cheap and visible: title bands by level in the lobby header and on the profile. |
| Leagues and trophies per match | Profile shows current league, last league and a top-tier slot; tier cards show a trophy swing per match; frames are locked behind league wins. | **Missing.** Nothing. | **Adapt.** Trophies for matches with at least two humans only, our own league names, no coin stakes behind them. |
| Stake tier ladder with mode tabs | 2-player setup with five entry tiers (rising entry fee and "up to" prize), trophy swing, chest icon, "required to play" footers, Classic/Arrow/Blitz tabs, an upsell banner to higher bets. | **Partial.** Classic/Quick toggle exists. Coin tiers (Low, Mid, High) are built but switched off; the Play rating says no simulated gambling. | **Adapt.** A tier carousel gated by league or level that rewards trophies and season stars. Skip entry fees and balance gates. |
| Collections album (dice, tokens, boards, avatars, frames, emoji) | Six tabs. Dice show 30+ named sets with grey "not found" silhouettes, a 6-face detail view, an Active slot and search; tokens and frames show n/4 parts; boards; 8 emoji in an in-use panel. | **Missing.** The store sells 10 priced themes (5 dice, 3 tokens, 2 boards) plus 8 free code-drawn avatars. No album, frames or reactions. | **Adapt.** The strongest engagement lever and the biggest art cost. Make drops deterministic (a chosen focus set), not random. |
| Rarity tiers and set completion | A rarity name on each detail popup; faces found or not found; full sets pay a gem bonus on two sets seen; some dice stay locked until all six faces are found. | **Missing.** Nothing. | **Adopt.** Set completion is the finish line that keeps people collecting. Use four generic tiers (Common, Rare, Epic, Legendary). |
| Fusion of duplicates | A Fusion tab where a locked die lists the dice it needs; a FUSE button, spark animation and a collect ceremony. | **Missing.** Nothing. | **Adapt.** A "Stardust Forge" that turns surplus parts into currency for forge-only sets. Build after the album. |
| Season pass, free plus premium track | Season 61 with a timer, an SP bar, a tier track (free row and premium row with padlocks and "Exclusive" ribbons) and Gold Pass banners on every preview. | **Missing.** Vortex Pass is a flat monthly subscription (₹199 / $3.99) with 1 of 3 perks enforced. No track, no season. | **Adapt.** Fold a premium row into the existing Vortex Pass instead of adding a second pass. |
| Timed events and event shops | Home tiles with countdowns, a Gold Rush toggle, a themed event hub, an event shop that ends in days, EVENT sub-tabs in the album. | **Missing.** Nothing; no push reminders either (deferred by the owner). | **Adopt.** Phase 3. Needs push, server-side event config and art every cycle. |
| Limited-time bundles and deals | A shop deal with a 9h countdown (three single items at one price); event bundles at 550 and 1700 INR, the larger with a cosmetic extra. | **Missing.** Permanent packs only: Starter pack, Coins and Diamonds in three sizes each. | **Adapt.** Real, shared deadlines only. No timers that reset per player. |
| Chests and vault keys | A Chest tab; chests on every tier card; a vault on the season track that opens with 5 keys. | **Missing.** Nothing. The economy rule is "no random paid items". | **Adapt.** A free-earned vault: keys from the track, pick 1 of 3 visible rewards. Never sell keys. |
| Profile stats | Profile sheet with rank, trophies, league, level, lifetime earnings, games won, win rate, streak, wins per mode and a capture count; the same block on the opponent card. | **Missing.** No profile screen, no stats, no match history. | **Adopt.** Phase 1. Include captures and streaks; keep local and server counters clearly labelled. |
| Friends and buddies | Friends modal: social-network friends, game buddies, requests inbox, friend chat; search by name; share buttons; online dots and last-seen; a 25-buddy cap. | **Missing.** Room code and invite link only. | **Adapt.** Friend code and invite link, a requests inbox, a cap. No social-network import. |
| Clubs | A Clubs tab with a badge, a Join tile on home, an audio-chat policy page. Contents were not opened. | **Missing.** Nothing. | **Skip.** Moderation and voice cost too much for now. Revisit once friends work. |
| Quick chat and emoji reactions in match | EMOJI and CHAT buttons: 18 preset phrases, 8 reactions, free text up to 100 characters with a ban warning, a Players/All switch. | **Missing.** Absent by decision: the Play rating says user interaction No; opponents show as "Player N". | **Adapt.** Preset phrases and reactions only, no free text, after the rating decision. |
| Spectators | Eye badge, a spectators panel (toggle, Share Invite, Mute All), a settings toggle. | **Missing.** Nothing. | **Skip.** Needs realtime fan-out and has privacy cost. Not for the next two phases. |
| Rematch and add buddy after a match | REMATCH on results (rematches become private games); Add Buddy on the opponent card; Share. | **Missing.** No rematch or add-friend on results. | **Adopt.** Phase 1 gives local Play again; online rematch and add friend arrive with friends (Phase 3). |
| Undo (paid) | An undo button costing 2 gems beside the dice; "First Undo Free" and "Undo Limit" sold in an event bundle. | **Missing.** Nothing. | **Skip.** Pay-to-win, and it fights the server-authoritative dice. |
| Rewarded ad on results | "Recover GOLD" with a WATCH button on results; Free! tiles on home. | **Partial.** Rewarded ads on the Daily Rewards page only (Android; ad console not set up; none on iOS). | **Adopt.** Add an opt-in button on results using the same grant and the same daily cap. |
| Results podium | "Well played" banner, crowned first place with the coin prize, second place, Share, Rematch and Home, plus an event-bundle strip. | **Partial.** A results screen with an XP line and a level-up celebration; no podium, no reward breakdown, no rematch. | **Adopt.** Phase 1. Skip the promo strip. |
| Settings extras (online status, buddy requests, spectators) | Language picker, Support, toggles for notifications, lobby chat, friend-online alerts, buddy requests, spectators and hiding online status; policy links. | **Partial.** Sound, music, vibration, reduce motion, board layout, dice position, how to play, account panel. No language picker, no in-app support or rate link. | **Adapt.** Add the privacy toggles only when friends ship; add Support and Rate links now if cheap. |
| Account-link reward nudge | A "Save My Progress" banner at the top of Settings with a coin-and-gem picture tagged WIN (a reward is implied, not confirmed). | **Partial.** Link panel in Settings (Google, Apple on iOS); no reward and no lobby prompt. | **Adopt.** One-time reward, shown to guests in the lobby. Must be idempotent. |
| Notification badges | Counts on Shop, Friends, Clubs, album tabs and event tiles. | **Partial.** A claimable badge on the daily gift button only. | **Adopt.** Phase 1: badges for daily reward, new store items and unclaimed level-up gifts. |
| Daily reward and free-reward tiles | Free! and New! tiles, a mystery card; a checklist icon with a count. No daily login calendar was captured. | **Exists.** 7-day calendar with a 1-day grace, auto-open once a day, rewarded-ad rows on Android. | **Adopt.** Keep. Missions in Phase 2 give it a companion. |
| Missions | A checklist icon with a red 2 on the season hub; contents not opened. | **Missing.** Nothing. | **Adopt.** Phase 2: the daily feeder for season stars. |
| Mode variants (Arrow, Blitz, Team Up, VIP) | Tabs and tiles are visible; the rules are not. | **Partial.** Classic and Quick exist; Rush, 1 Kill Win and Mask are out of scope; vs Computer and Pass N Play work offline. | **Skip.** Rules unknown, so nothing to copy. The owner's open question on extra modes stays open. |

## Roadmap

Effort is a rough size: Small is days, Medium is one to two weeks, Large is several weeks including art. Items are listed in the order we would build them.

### Phase 1: quick wins on existing systems

Built on systems that already exist. Mostly client work, small server changes, no new art pipeline.

#### Equipped cosmetics shown in matches (effort Medium)

- **What:** Render the equipped dice, token and board theme in vs Computer, Pass N Play and online matches for the local player (the 10 priced themes plus defaults). Uses the existing code-drawn art.
- **Why it matters:** Players already pay coins or diamonds for items that never appear. Every later reward (album, season track, Pass exclusive) is worthless until this works. Direct revenue protection.
- **Needs:** Client only at first. Later a small server field so opponents' equipped items can show online. No new art required for the first pass.
- **Risks:** Four board layouts times three themes means a lot of combinations to test; frame-rate cost in Flame; placeholder art may look dated beside the new screens.

#### Rank titles and a profile screen with stats (effort Medium)

- **What:** A profile opened from the lobby avatar: level bar, a rank title by level band (for example Newcomer, Roller, Chaser, Striker, Master, Legend with sub-levels), games, wins, win rate, current and best streak, wins per mode (vs Computer, Pass N Play, online 2 and 4 player, Classic and Quick), captures, and the last 20 matches.
- **Why it matters:** Gives past play a visible record and a reason to protect a streak. It is also the home for the league badge in Phase 2. The competitor's profile is built exactly like this.
- **Needs:** Local stats store in the client; optional server counters so online stats survive a new phone. Badge art can be code-drawn.
- **Risks:** Offline stats live on one device unless synced, so label them "this device". Do not show other players' profiles until the open issue of seat UIDs being visible to co-players is fixed.

#### Match summary upgrade (effort Medium)

- **What:** Podium with places, an itemised reward list (XP, coins, level progress), an opt-in "watch a short video for +100 coins" button on the existing ad grant, and Play again (same setup) for local modes. Online Rematch (private room with the same players) follows once rooms are fixed.
- **Why it matters:** The results screen is the moment players decide to quit or continue, and today it shows little beyond XP and the level-up. Play again shortens the path to the next match; the opt-in video adds a revenue moment on Android.
- **Needs:** Client work. Online rematch needs a server endpoint that opens a room from a finished match. The ad button needs the AdMob console steps still open. No new art.
- **Risks:** Online rooms failed device tests S2 and S3, so do not promise online rematch yet. Ads are Android-only; iOS gets the summary without the video button. Keep the video opt-in and capped at the existing 5 a day.

#### Deliver the Vortex Pass perks (effort Small)

- **What:** Grant the monthly free theme and add the exclusive Pass dice to the catalog and equip list; make the Pass tab read the real entitlement instead of static text.
- **Why it matters:** Only the +50% daily reward is enforced today. A subscription that under-delivers invites refunds and bad reviews, and the Pass is the vehicle for the season track later.
- **Needs:** Server (monthly grant with an idempotency key, new catalog entry), one code-drawn dice design. Check the Play product id for a base-plan suffix that the webhook would reject.
- **Risks:** The webhook may return 422 for a Play product id with a suffix and grant nothing; test with a sandbox purchase before touching the copy.

#### Lobby badges and the link-account bonus (effort Small)

- **What:** Red counts on the daily gift, store and profile buttons. A one-time small bonus (amount to be set) for guests who link Google or Apple, shown as a lobby banner and in Settings.
- **Why it matters:** Badges pull people into screens they would not open; linking turns anonymous players into recoverable ones, which protects the wallet and later the friends graph.
- **Needs:** Client, plus a one-time idempotent server grant tied to the account, not the device.
- **Risks:** Nag fatigue if badges never clear. The grant must not be farmable through the "switch to existing profile" path, since there is no account merge.

### Phase 2: core loops

This is where matches start feeding something collectible and a ladder. Needs server state and real art.

#### Missions and season stars (effort Medium)

- **What:** Three daily and three weekly missions (win an online game, capture 3 tokens, finish 2 Quick games) that pay season stars and small coin amounts. Stars also come from every match.
- **Why it matters:** A daily reason to return that is not the calendar, and the feed for the season track. The competitor shows a checklist icon with a count on its season hub (contents not seen).
- **Needs:** Server (mission rotation at a fixed UTC time, progress, claim ledger) and a client screen. Text copy only.
- **Risks:** Offline farming: cap stars from vs Computer and Pass N Play the way offline XP is already capped at 2,000 a day.

#### Season track with a Vortex Pass row (effort Large)

- **What:** A 4-week season with about 30 tiers. Free row: coins, diamonds, album parts, one season board or dice. Vortex Pass row: more of the same plus a season exclusive. Optional Vortex Vault: 5 keys from the track, then pick 1 of 3 visible rewards.
- **Why it matters:** The clearest revenue and retention structure in the competitor: a visible gap between rows, a deadline, and a finite goal. Here it also gives the existing subscription a reason to renew.
- **Needs:** Server (season config, progress, claims, auto-grant of unclaimed rewards at season end), RevenueCat entitlement reuse, one fresh themed set of art each season.
- **Risks:** The subscription now has to justify itself every month. A season treadmill needs steady art. The Pass tab must not promise a track before it exists.

#### Vortex Album (effort Large)

- **What:** Dice sets (6 faces), token sets (4 parts), boards, avatars and frames with four rarity tiers. Pick a focus set: each match adds the next part to it, so there is no luck. Completing a set pays diamonds. The 10 priced themes become the first sets; missing parts can be bought at a fixed, visible price.
- **Why it matters:** The long-lived goal that makes every match progress toward something. The competitor's album is the centre of its loop.
- **Needs:** Server (part inventory, set progress, migration of owned items), the album UI, and art: a hero image per set at minimum; faces can be drawn in code from the set colour and emblem.
- **Risks:** Biggest art cost in the plan. Owned items must migrate cleanly. Do not sell random parts for money (see conflicts).

#### Stardust Forge (effort Medium)

- **What:** Surplus parts, level-ups and season rewards give Stardust, which crafts forge-only sets. A forge animation and collect screen, like the competitor's fusion.
- **Why it matters:** Gives duplicates a use and adds a second crafting goal without randomness.
- **Needs:** Server (Stardust ledger, forge recipes), client screen, a few forge-only sets.
- **Risks:** Stardust must not become transferable or purchasable in bulk, or it becomes a currency with cash-out pressure.

#### Trophies and leagues (effort Large)

- **What:** Trophies change after online matches with at least two humans: gain on a win, loss on a loss, a quit counts as a loss. Leagues named Dust, Comet, Nova, Quasar and Vortex Crown, a badge on the profile, a monthly soft reset with a reward, and league-gated frames.
- **Why it matters:** A status ladder with a visible next rung, tied to the play we most want (online). The competitor shows leagues on the profile and uses them to gate frames.
- **Needs:** Server (trophy ledger, league config, monthly reset), online play proven on device, badge art (code-drawn is fine).
- **Risks:** Bot-filled matches (after about 20 seconds) must not farm trophies. With a small player pool, skill matching and wait time pull against each other.

#### Arena tiers without stakes (effort Medium)

- **What:** The setup sheet gets a tier carousel (Low to High) unlocked by league or level, with Classic and Quick tabs. Each tier pays trophies, season stars and a larger coin reward, with no entry fee.
- **Why it matters:** Gives the same sense of climbing as the competitor's stake ladder without wagering coins, which keeps the Play rating answer unchanged.
- **Needs:** Client, plus tier config on the server. Depends on leagues.
- **Risks:** Players may read tiers as stakes; the copy must say "no entry fee". Do not reuse the dormant coin-table code paths.

### Phase 3: social and live-ops

Needs online proven on device, store-rating decisions and an operating rhythm for events.

#### Push and local notifications (effort Medium)

- **What:** Opt-in reminders: daily reward ready, season ends soon, event ends soon, friend invite.
- **Why it matters:** Timers only pull people back if something reaches them. The owner deferred daily-reward reminders to a later build; live-ops makes them worth building.
- **Needs:** FCM and APNs setup, an Android 13 permission prompt, a Settings toggle, updated Data Safety and privacy answers.
- **Risks:** Permission timing. Do not ask on first launch.

#### Timed events and an event stall (effort Large)

- **What:** A weekly or fortnightly themed event with a short track, a few limited sets, a lobby tile with a real countdown and an event stall that spends event tokens (earned, not bought).
- **Why it matters:** Gives a reason to open the app on a schedule and a place for limited cosmetics. The competitor runs several at once.
- **Needs:** Server event config plus an admin tool to schedule it, art per event, localised copy, notifications.
- **Risks:** Needs an operating rhythm and art every cycle. Timers must follow server time so a device clock cannot extend them.

#### Limited-time deals (effort Medium)

- **What:** Two or three fixed-window offers (coins, diamonds and a cosmetic) at local prices through RevenueCat.
- **Why it matters:** Revenue from players who already follow events. The competitor shows a deal strip and event bundles at two price points.
- **Needs:** Server offer schedule, RevenueCat offerings, store setup for each product, art for bundle cards.
- **Risks:** Urgency must be real: one shared deadline, no per-player resets. Check Apple and Google pricing rules. Our audience is 13+, so keep spend prompts modest.

#### Friends, rematch and add friend (effort Large)

- **What:** Add by friend code or invite link, a requests inbox with a cap, online status, invite to a private room, and Rematch and Add friend on the results screen.
- **Why it matters:** The competitor turns every stranger match into a possible friend and every friend into a reason to return.
- **Needs:** Server (friend graph, presence through Firestore), privacy fix for seat UIDs, Play content-rating re-answer, block and report.
- **Risks:** Changes the content rating answer. Names need moderation. Depends on rooms working on device.

#### Quick phrases and reactions (effort Medium)

- **What:** About 12 preset phrases and 8 reactions, no free text. Default on in friends rooms; in public matches opt-in with Mute all.
- **Why it matters:** Gives matches personality and a social signal at almost no moderation cost, unlike typed chat.
- **Needs:** Server or Firestore event relay, phrase translations, a block and mute control, Play rating re-answer, rate limiting.
- **Risks:** Presets between strangers may still count as user interaction for the store questionnaires. Emoji spam needs a rate limit.

### Not recommended now

- **Paid undo:** Pay-to-win, and it breaks the server-authoritative dice.
- **Clubs and voice chat:** Moderation and policy load is high; revisit after friends.
- **Spectators:** Realtime fan-out and privacy cost; low value before friends exist.
- **Gifting coins or items:** Conflicts with the "never transferable" currency rule.
- **Stake tiers with coin entry fees:** Switched off on purpose; the Play rating says no simulated gambling.
- **Timed energy resource:** Gates play with a wait; we sell no waiting.

## Concept mock-ups

The HTML version of this study contains four phone concept mock-ups in the Ludo Vortex style (not reproduced here):

- Vortex Album with set progress and a focus set
- Season track with a free row and a Vortex Pass row
- Match summary with podium, rewards, rematch, add friend and quick reactions
- Profile with rank title, league badge and stats

## Screen-by-screen review

This section reviews the screens a player meets most: the lobby, onboarding welcome and profile entry; the store (dice, tokens, boards, coin packs and Pass) and the daily reward; match setup for vs Computer, Pass N Play, Online and the friends room; and the in-match board with its player panels, the pause menu, results and settings.

The Ludo Vortex screenshots are device captures from 12 to 14 December 2026 (iPhone), except the store, which is from a September 2026 Android capture with the same visual style. Findings come from those screenshots plus a read of the Flutter source and the competitor screenshots. Nothing was run new for this section, so anything about motion or timing that a still image cannot show is marked as inferred. Competitor screens are used for patterns only: no competitor art, names or layouts are reproduced, and every mock-up below is an original design.

Tags: code means Flutter UI work with assets we already have, art means new illustration or animation assets, server means backend work. Effort: S is under a day, M is one to two days, L is three days or more. File paths are relative to apps-native/games/ludo/lib/src/.

### Fix first

Ranked by player impact against effort. The first five are the top five; items 6 to 8 follow.

1. **One-tap Play now hero with remembered setup** [code] effort M. The lobby has no primary action and every match costs two taps; the setup sheet also resets to Classic, 4 players, medium bots each time. A hero card starts the last-used setup in one tap and becomes Continue match when a game is in progress. (Details: Lobby and onboarding.)
2. **Results screen with podium, rewards card and Play again** [code, server] effort M. Results is where players decide to stay or leave. Today it names someone else, leaves an empty band of about 18% and shows no reward breakdown. Add a personal header, a podium, an XP bar that fills, coins for online wins and a Play again button. The server only has to return the XP bar values and coins awarded. (Details: In-match, pause, results and settings.)
3. **Store header collapse and one primary price button, with owned, equipped and afford states** [code] effort S. Chrome eats about 27% of the store screen and the Free coins bar outranks every product. Move the wallet into the app bar, shrink Free coins to a badge pill, and show one gold price button per card. Six dice fit on screen instead of four, and a player can see what they can afford before tapping. (Details: Store and daily reward.)
4. **Richer player pods with timer urgency** [code] effort M. Pods are 52 dp of low-contrast grey text with four unlabelled dots, and the turn timer is a faint ring. Add a level badge, a You chip, labelled home pips, a seconds chip and a ring that turns amber then red, and let captures and home arrivals react on the pods. (Details: In-match, pause, results and settings.)
5. **Full-screen match setup with rule cards and reward strip** [code] effort M. Replace the 72% bottom sheet (stacked under the lobby header) with a page: Classic and Quick as cards with one-line rules, player tiles, Easy, Medium and Hard chips instead of underline dropdowns, a strip that says what a win pays, and a pinned Start button. (Details: Match setup and friends room.)
6. **Lobby top bar with + on currencies and a labelled bottom dock** [code] effort M. One 7% row replaces the 13% header: avatar with a level chip, coin and diamond pills with a + that opens the store, and a gear. Shop, Rewards (with a count badge) and Profile move to a labelled dock in the thumb zone. (Details: Lobby and onboarding.)
7. **Daily reward claim animation** [code] effort M. Claiming is the flattest moment in the app: a line of text. Pop the Today tile, fly coins to the wallet pill, count the number up, flip the tile to a check, and give Day 7 a jackpot tile with a burst. A stronger Today tile and a pinned Claim button come with it. (Details: Store and daily reward.)
8. **Settings regroup with Privacy, Terms and Support rows** [code] effort M. Group by task (Account, Sound and feel, Game, Help, About and legal), collapse the tall board-layout picker to one row, drop the filler About and footer panels, and add the privacy, terms and support links both stores expect. The three link rows alone are an S. (Details: In-match, pause, results and settings.)

Also now: **Pass N Play seat label bug** [code] effort S. In Pass N Play every seat row reads Red - You, Green - You, Yellow - You, Blue - You, because the label is only Bot or You. Show Player 1 to 4. Found in code, not seen on a screenshot.

### Lobby and onboarding

**Keep**

- The vortex art, logo scale and the four hero illustrations. The lobby is the best-looking screen and needs no art rework.
- Navy panels with gold borders and Lilita titles stay legible; tiles are big targets in the thumb zone.
- The red dot on the gift button and the once-a-day auto-open of the daily reward.
- Offline modes are never disabled, so there are always two working tiles.

**Problems**

- No primary action: four equal tiles, no Play button. Every match is two taps (tile, then Start) and the sheet resets each time.
- The header takes 13% of the height for three unlabelled icon buttons in the far thumb zone. The name truncates to Player1..., the level badge floats away from the avatar and the XP bar is a bare sliver.
- Currency chips are inert: no +, no thousands separator (16450), width shifts with the digits.
- Tiles are about 45% empty inside, titles do not share a baseline across a row, and press feedback is probably invisible (inferred from code).
- A fresh profile can read 0 coins and 0 diamonds even though a starter grant exists (inferred). The welcome screen is flat and Skip is small text in the far corner.

**What the competitor does better (pattern only)**

- One top row at about 8% of the height: avatar with level and XP shown as x / y, currency pills each with a + on the pill, and a gear.
- A labelled bottom navigation in the thumb zone with a count badge per destination.
- Profile is one tap from the avatar. The competitor also needs more than one tap to start, so a one-tap Play hero beats it.
- Avoid its edge rails and 13 entries above the fold: we have no events or free content to fill them.

| Change | Tag | Effort | Flutter file |
|---|---|---|---|
| Play now hero card that starts the last-used setup; becomes Continue match when a game is in progress | code | M | `screens/home_lobby_screen.dart, screens/mode_setup_sheet.dart, new state/ludo_last_match_config.dart` |
| Remember the last ruleset, player count and bot level in every mode sheet | code | S | `screens/mode_setup_sheet.dart` |
| Single-row top bar: avatar with level chip and XP ring, coin and diamond pills with + that open the matching store tab, gear | code | M | `screens/home_lobby_screen.dart (_ProfileHeader), widgets/ludo_wallet_hud.dart, screens/store_launcher.dart` |
| Labelled bottom dock: Shop, Rewards with a count badge and a gentle wiggle, Profile | code | M | `screens/home_lobby_screen.dart, widgets/ludo_badge.dart` |
| Slim daily reward strip with Claim and a next-reward countdown | code | M | `screens/home_lobby_screen.dart, state/ludo_daily_reward_state.dart` |
| Compact 2x2 tiles with fixed art box so titles align, press scale and a staggered entrance | code | M | `screens/home_lobby_screen.dart (_LobbyCard), widgets/ludo_3d_button.dart` |
| Currency count-up and a shimmer instead of 0 while loading | code | S | `widgets/ludo_wallet_hud.dart` |
| Tile badges (Your turn, Resume) and a toast on disabled online tiles | code | S | `screens/home_lobby_screen.dart (_LobbyCard)` |
| Player card sheet from the avatar: level bar, wallet, local stats | code | M | `new screens/player_card_sheet.dart, new state/ludo_local_stats.dart` |
| Onboarding: vortex background, Skip under the button, three value rows, welcome gift moment | code | M | `screens/onboarding_welcome_screen.dart, screens/onboarding_tutorial_screen.dart` |

### Store and daily reward

**Keep**

- One visual system: gold-outlined panels, chunky 3D price buttons, 48 dp targets.
- The currency colour code: gold button is coins, blue is diamonds, green is equip. Keep this exact mapping.
- Thorough store states (loading, failed with retry, unavailable) and a preview sheet with a real roll animation.
- The daily reward structure: seven tiles, a clear Today tile, a bonus day, and one big CTA that names the day (Claim day 2 reward).

**Problems**

- Chrome takes about 27% of the height, and the Free coins bar is the brightest element, outranking every product.
- Only four items fit on screen. Each unowned card stacks two equal full-width bars (coins, diamonds), and nothing shows whether you can afford them.
- No rarity, no featured slot. Not owned is grey caption text; the equipped item is only readable at the bottom of its card. The preview opens only from small art with no hint.
- The Pass tab is one small row that lists three perks while only one is delivered; Packs render as plain rows. No unlock moment after a purchase.
- Daily claim is a text message. The Today tile reads as dull grey while Day 7 pulls the eye; tiles have no reward art, and about 29% of the screen is empty.

**What the competitor does better (pattern only)**

- A dense three-column grid with colour-coded tiles, a one-line Active item strip with a one-tap reset, and sub-tabs with new-item counts.
- A detail popup with chevrons to page through neighbouring items, and a locked state that shows a completion reward.
- Deal pages with one price button per item and a larger, framed hero offer that anchors the choice; a premium upsell banner at the moment of desire.
- Avoid its ambiguous counts and its price-only (no free path) deals; our explicit coin and diamond buttons are clearer.

| Change | Tag | Effort | Flutter file |
|---|---|---|---|
| Collapse the header: wallet chips with + in the app bar, Free coins becomes a badge pill | code | S | `screens/store_screen.dart, widgets/ludo_wallet_hud.dart` |
| Evenly spaced tabs with owned counts (Dice 1/5) and new-item dots; Currency Packs becomes Coins | code | S | `screens/store_screen.dart` |
| Denser cards (aspect 0.62 to 0.82) so about six dice fit on one screen | code | S | `screens/store_screen.dart, widgets/ludo_store_cards.dart` |
| One primary price button plus a small secondary; dim price with a Need 600 more hint when short | code | S | `widgets/ludo_store_cards.dart (LudoThemeActions, LudoPriceButton)` |
| Owned and equipped on the card face: green frame, check badge, slim Equipped label; Equipped strip above the grid | code | S | `widgets/ludo_store_cards.dart, screens/store_screen.dart` |
| Rarity chip and card tint, driven by price tier now and a rarity field later | code, server | M | `widgets/ludo_store_cards.dart, economy-config.ts` |
| Detail sheet: six-face strip, chevron paging, preview discoverable from the whole card | code | M | `widgets/ludo_theme_preview_sheet.dart` |
| Unlocked overlay and an Equip now chip after a purchase | code | M | `screens/store_screen.dart (_confirmAndBuy)` |
| Pass hero card and Packs tiers; list only perks that are actually delivered | code, art | M | `widgets/ludo_store_cards.dart (LudoOfferCard)` |
| Daily claim animation: tile pop, coins fly to the wallet, count-up, check flip, Day 7 burst | code | M | `screens/daily_reward_screen.dart, widgets/ludo_daily_reward_widgets.dart` |
| Dominant Today tile, Day 7 jackpot tile, coin-stack art that grows per day | code, art | M | `widgets/ludo_daily_reward_widgets.dart` |
| Streak strip, pinned Claim button, next-reward countdown, Spend in store after claiming | code | S | `screens/daily_reward_screen.dart` |
| Featured slot with a real countdown deal banner, only once the server has a deal field | code, server, art | M | `screens/store_screen.dart, economy-config.ts` |

### Match setup and friends room

**Keep**

- One sheet pattern across Computer, Pass N Play, Online and Friends: same panel, same gold CTA, same title.
- Gold-on-navy selected state is high contrast and the CTA is in the lower third.
- The room-code field (uppercase, six characters, deep-link pre-fill) and the waiting screen's big code, copy-to-check button, rolling die and Cancel.
- Coin tiers stay hidden while the server flag is off, with unaffordable tiers disabled.

**Problems**

- Dead hierarchy: section labels and controls are the same weight, the segmented controls fill 54% and 33% of the width, and Classic versus Quick is never explained.
- Seats look like a web form: bare lowercase medium dropdowns with a thin underline, one per bot.
- No line says what a win pays before you press Start, and the lobby header stays stacked above the sheet (double chrome).
- Selected states differ across one sheet (gold fill with check, flat grey chips). The online sheet does not say that bots join after 20 seconds.
- The room waiting screen shows only a code, a die and one line. Share is two tiny icons inside the code box while the big gold CTA is Cancel (inverted hierarchy).

**What the competitor does better (pattern only)**

- One card per choice in a carousel with neighbours peeking; the card states what you win, then one big button.
- A full-screen page with one close button, not a sheet under another header.
- A compact Rules popup with key and value rows, and a named Share Invite button with an honest empty state.
- Friends rows with a status line and a cap footer: useful once friends exist, deferred for us.

| Change | Tag | Effort | Flutter file |
|---|---|---|---|
| Full-screen Match Setup page replacing the 72% sheet, shared by Computer, Online, Friends and Pass N Play | code | M | `screens/mode_setup_sheet.dart, screens/home_lobby_screen.dart` |
| Classic and Quick as rule cards with one-line rules | code | S | `screens/mode_setup_sheet.dart` |
| Player-count tiles with a mini-board glyph and a caption (You vs 3 bots) | code | S | `screens/mode_setup_sheet.dart` |
| Opponents card: All bots chips plus Easy, Medium, Hard chips per bot instead of dropdowns | code | M | `screens/mode_setup_sheet.dart (_SeatRow)` |
| Rewards strip from real config: Win +100 XP, loss +40 XP; online adds coins and the daily count | code, server | M | `screens/mode_setup_sheet.dart, state/ludo_wallet_state.dart` |
| Pinned CTA with a meaningful label and the bots-join-after-20-s hint | code | S | `screens/mode_setup_sheet.dart, screens/matchmaking_search_screen.dart` |
| Fix Pass N Play seat labels to Player 1 to 4 | code | S | `screens/mode_setup_sheet.dart (_SeatRow)` |
| One selected-state style everywhere and remembered last choices per mode | code | S | `screens/mode_setup_sheet.dart` |
| Room lobby: Share Invite as the primary button, seat slots that fill, quiet Cancel | code | M | `screens/matchmaking_search_screen.dart` |
| Join flow: Paste code, auto-submit on the sixth character, inline errors, a fixed-height sheet | code | M | `screens/mode_setup_sheet.dart (FriendsSetupSheet), screens/home_lobby_screen.dart` |
| Start with bots from the room lobby, only if private-room bot fill is confirmed | server, code | M | `packages/api bot-mover, screens/matchmaking_search_screen.dart` |
| Arena tier carousel with trophy chips and a No entry fee tag, once trophies exist | code, art, server | L | `screens/mode_setup_sheet.dart` |

### In-match, pause, results and settings

**Keep**

- The board is full width with the local seat bottom-left; the triple turn signal (pod, yard glow, notch) is hard to miss.
- The one-line feed pill (Bot 3 moved 2 - your roll), the big thumb-zone roll pad and the capture and home bursts.
- Pause: Resume is the dominant gold pill and Quit is low emphasis. Results: coloured rank badges and Rematch as the primary action.
- Settings: the account panel that explains why to link, dice-position cards, and delete account kept apart in red.

**Problems**

- Pods carry little: status text is grey on navy at 11 sp, the four home dots are unlabelled, and the timer is a thin ring with no urgency. The top strip holds only the pause button.
- Capture feedback is board-only. The local pod differs from bots only when it is active. There is no slot for quick phrases (the feature itself is gated by the content rating).
- Pause is a settings page (about 75% of the screen) duplicating Settings, and an online Quit forfeits with no confirmation.
- Results: a dead band, a banner about someone else, no highlight on You, no rewards or XP bar and a single next action.
- Settings is ordered by build history: board layout is about three screens tall, About and footer panels are filler, and there are no Privacy, Terms or Support rows. Sign-in sits at the bottom.

**What the competitor does better (pattern only)**

- People on screen: a dice tile beside the avatar of whoever rolled, a rank pill on each name plate, labelled always-visible buttons.
- A short anchored menu with a Rules chip and read-only key and value rows, about 25% of the height.
- Results use the same Well played wording for winner and loser, a podium, a reward row and a three-button row. Avoid its promo strips and three competing monetisation hooks.
- Settings with the save-progress banner first, uniform rows, legal links as the same button, and the banner and footer pinned. Avoid free-text chat.

| Change | Tag | Effort | Flutter file |
|---|---|---|---|
| Richer seat pod: level badge, You chip, labelled home pips (n/4), status at 13 sp with better contrast | code | M | `board_layouts/corner_pods_pod.dart (and the three other pod files), board_layout_chrome.dart` |
| Timer urgency: seconds chip in Corner Pods, amber ring at 10 s, red pulse at 5 s, reduced-motion safe | code | S | `board_layouts/corner_pods_pod.dart` |
| Capture and home feedback on pods: +1 pop, victim shake, home pip sparkle | code | M | `screens/game_board_screen_chrome.dart (_noteEvents), pod widgets` |
| Top bar earns its space: variant pill and XP-on-a-win chip; feed pill contrast; hide empty seats offline | code | S | `board_layouts/corner_pods_layout.dart` |
| Quick-chat slot and tap-a-pod mini profile, after the content-rating decision | code, art, server | L | `board_layouts/corner_pods_layout.dart, new widgets/ludo_quick_chat_sheet.dart` |
| Pause slimmed to match info, three toggles, Settings and How to play; online Quit confirmation; title Menu online | code | M | `screens/pause_quit_dialog.dart` |
| Results: personal header, podium, You highlight, Play again action row | code | M | `screens/results_screen.dart` |
| Results: rewards card with an XP bar and coins, plus a match stats row | code, server | M | `screens/results_screen.dart, net/ludo_gateway.dart, wallet-routes.ts` |
| Results: entrance animation and a 1.5 s hold on the final board online; optional double-coins video on Android | code, server | M | `screens/results_screen.dart, screens/game_board_screen_results.dart` |
| Settings regroup into sections, board layout as a one-row picker with a sheet, remove About and footer panels | code | M | `screens/settings_screen.dart, widgets/ludo_board_layout_picker.dart` |
| Privacy policy, Terms and Support rows | code | S | `screens/settings_screen.dart` |
| Save-progress banner first for guests, one-line signed-in state, one-time bonus | code, server | M | `widgets/ludo_account_panel.dart, screens/settings_screen.dart` |

### Before and after mock-ups

The HTML version of this study draws each pair side by side (Today and Proposed) as concept mock-ups in HTML and CSS. Summary of each pair:

- **Lobby.** Today: four equal tiles under a header of three unlabelled icon buttons, an inert currency row and a floating level badge. Proposed: single top bar (avatar with level chip, coin and diamond pills with +, gear), a daily reward strip with Claim, a Play now hero with a green Play button and a Change chip, four compact mode tiles, and a labelled dock (Shop, Rewards with a count badge, Profile).
  - Play now hero starts the remembered setup in one tap; Change opens the setup page.
  - Top bar drops from 13% to about 7% of the height; + on each currency opens the store.
  - Daily reward strip gives the lobby its one honest timer.
  - Labelled dock puts Shop, Rewards and Profile in the thumb zone.
- **Store, Dice tab.** Today: header takes about 27% of the screen (app bar, wallet row, a full-width Free coins bar, tabs), cards with two equal price bars and a grey Not owned label. Proposed: wallet chips with + and a gift badge in the app bar, five even tabs with owned counts, an Equipped strip, six rarity-tinted cards with one primary price button and a small diamond pill, Need 600 more when short, an Equip outline button, a green frame with a check for the equipped item, and a locked Coming soon card.
  - Header collapse: chips in the app bar, Free coins becomes a badge on the gift button.
  - Equipped strip, rarity chips and tints, a magnifier on each card.
  - One gold price button per card, a small diamond pill, and Need 600 more when short.
  - Six cards fit; a locked card shows the next goal.
- **Match setup, vs Computer.** Today: a sheet stacked under the lobby header with Ruleset and Players segmented controls and underline dropdowns for each bot. Proposed: a full-screen page with a back button and an info button, Classic and Quick rule cards with one-line rules, 4 and 2 player tiles with mini-board glyphs, an Opponents card with All bots Easy, Medium, Hard chips, a rewards strip (Win +100 XP, loss +40 XP) and a pinned Start Game button.
  - Full-screen page with one back button; no lobby header behind it.
  - Rule cards explain Classic and Quick; player tiles show who plays.
  - Chips replace dropdowns; All bots sets every seat at once.
  - Reward strip and a pinned Start button; common change is three taps.
- **In-match player panels.** Today: a top strip with only the pause button, pods with grey status text and four unlabelled dots, and a lone roll pad. Proposed: a top bar with a variant pill and an XP chip, pods with a level badge, status at 13 px, labelled home pips (1/4), a You chip and underline for the local pod, a seconds chip and a ring that is gold, then amber, then red; a seat-colour feed pill; a chat slot right of the roll pad (online only) and a reserved slot on the left.
  - Pods carry level, home pips (1/4), a You chip and a seconds chip.
  - Timer ring: gold above 10 s, amber at 10 s, red and pulsing at 5 s.
  - Top bar shows the variant and the XP on a win; feed pill gets seat-colour contrast.
  - Chat slot sits right of the roll pad and appears for online matches only; the left slot is reserved.
- **Results.** Today: a trophy, a ribbon naming Player 2, four equal rank rows, a blank band and Home and Rematch. Proposed: a personal ribbon (You win!), a podium with the local avatar marked, a 4th-place pill, a rewards card (XP and coins, level bar), an Android-only double-coins button, three stat tiles, and Home beside a wide Play again with a Same players, new game hint.
  - Personal header and ribbon (You win!, You finished 2nd, Good game!).
  - Podium with the local avatar marked You; a 4th-place pill row.
  - Rewards card: XP and coins count up, the level bar fills; Android-only double-coins button.
  - Three stat tiles and Play again as the wide primary action, Home beside it.

All mock-ups use original layouts, our own names and sample numbers only.

### Art needed

**Pure code, no new art**

- Lobby: Play hero, top bar, dock, reward strip, tile badges and count-up. The hero reuses the robot and globe illustrations we already have.
- Store: header collapse, price and owned/equipped states, rarity tint from price tier, Equipped strip, six-face strip (LudoStoreThemeArt exists), Unlocked overlay.
- Daily reward: tile pop, coin sprites drawn from the existing coin icon, count-up, check flip, Today tile styling.
- Match setup: rule cards, mini-board glyphs (four rounded squares in seat colours), chips and the rewards strip.
- In-match: richer pods, timer ring colours, home pips, You chip, capture pop and shake.
- Results: podium with a code-drawn crown and trophy (silver and bronze by tint), XP bar, stat tiles, confetti (ludo_confetti.dart exists).
- Pause slimming, Settings regroup, Privacy, Terms and Support rows, and the Pass N Play label fix.

**Needs new illustration or animation assets**

- Pass hero card: crown or ribbon art and the exclusive dice art (S; code-drawn stand-ins work first).
- Daily reward Day 7: a finished chest and diamond burst, and coin-stack steps for Days 1 to 6 (S; code-drawn stacks first).
- Featured and deal banner frame in the store (S, later, needs the server deal field).
- Tier crests for arena tiers (M, later, needs leagues and trophies).
- Reaction and emoji set for quick chat (M, later, after the content-rating decision).
- Optional: a welcome-gift illustration and a medal or crown set (S). No Lottie or Rive files are needed; every animation above is code-driven.

## Conflicts with existing decisions

These need an owner decision before the related work starts.

### 1. Play content rating says user interaction: No

Quick phrases, reactions, friends and even preset-only messages may count as user interaction under the store questionnaires. Open question 9 already says the rating must be re-answered (with block, report and moderation follow-ups) before any build ships with chat, emotes or quick chat.

**Proposed handling:** Keep Phase 1 and 2 free of any player-to-player messaging. Settle the rating before Phase 3.

### 2. Coin tables are off, and the rating says no simulated gambling

The coin-stake ladder is a headline feature of the competitor but is switched off here (coinTablesEnabled false) and the rating was answered No for v1.

**Proposed handling:** Use trophy and league tiers with no entry fee. Do not turn the flag on for this work; re-answer the rating Yes first if that ever changes.

### 3. Equipped cosmetics do not render in matches

Dice, token and board themes are bought and equipped but no match component reads the choice (decisions log, 2026-10-16; open questions).

**Proposed handling:** Phase 1 item 1. Do not add albums, season exclusives or new store items before it ships.

### 4. Vortex Pass delivers 1 of 3 perks

Only the +50% daily reward is enforced. The monthly free theme and the exclusive dice exist in config only, and the Pass tab lists all three as static text.

**Proposed handling:** Deliver them in Phase 1. Do not put a season premium row behind the Pass until then.

### 5. Art budget: every cosmetic is a code-drawn placeholder

The economy art session (26f) was skipped. An album, season sets and event sets all need real art, and the largest cost sits in Phase 2.

**Proposed handling:** Decide the art route and a per-set budget first. Cut cost by drawing faces and pips in code from a set colour and one hero illustration per set.

### 6. Paid undo would be pay-to-win

The competitor sells undo for gems. Here it would let paying players reverse a bad roll outcome, and the dice are server-authoritative with replay parity.

**Proposed handling:** Skip it. If the owner wants any undo, make it a free, limited, local-only convenience in vs Computer.

### 7. Chests and vault keys can read as loot boxes

The economy rule says no random paid items. Both stores require odds disclosure when a purchase can yield random items, and random mechanics near paid currency draw rating and policy attention.

**Proposed handling:** Make every chest or vault free-earned and choose-one-of-three with visible contents. Never sell keys or random parts. If randomness is ever paid, publish odds first.

### 8. Online play is not proven on device

Device tests S2 (phone-created room), S3 (deep link) and S11 (coin table payout) failed; S8 to S10 were blocked. Rematch, friends and leagues all depend on rooms and matchmaking working. Firestore rules are not deployed.

**Proposed handling:** Sequence Phase 2 leagues and Phase 3 friends after the online fixes pass on device.

### 9. Seat UIDs are visible to co-players

The match view lists every seat's Firebase UID, an open privacy item. Profiles, friend adds and rematch would surface identity.

**Proposed handling:** Replace UIDs with a client-facing seat id before any profile or friend feature shows other players.

### 10. Currencies are never transferable

The competitor shows a gift icon whose use was not confirmed. Gifting coins or items between players breaks the stated policy.

**Proposed handling:** Do not build gifting.

### 11. Daily reminders were deferred by the owner

Live-ops without notifications is much weaker, but the owner chose to defer them.

**Proposed handling:** Treat notifications as a Phase 3 prerequisite and confirm the earlier deferral still stands.

## Open questions for the owner

1. **Social and the content rating.** Are you willing to re-answer the Play content rating (user interaction Yes) to get friends and quick phrases? Our recommendation is to ship Phase 1 and 2 first and decide after the first production release.
2. **One pass or two.** Should the season premium row live inside the existing Vortex Pass subscription (recommended), or be sold as a separate season pass?
3. **Art route and budget.** Do we un-skip the economy art session and use the AI-art-with-approval route for album and season sets? What per-set budget is acceptable, and is a code-drawn face system with one hero image per set good enough for launch?
4. **How collectible parts drop.** Deterministic focus set (recommended) or random drops? Random drops free of charge are allowed but add odds copy; random paid items are ruled out.
5. **What must pass on device before Phase 2 and 3.** Which of the failed online tests (S2 rooms, S3 deep link, S11 coin table payout) must pass before we build rematch, leagues and friends on top? Is online in the first store release?
6. **Who earns trophies and stars.** Do offline matches earn season stars (capped) and do bot-filled online matches earn trophies? We recommend capped stars offline and no trophies for bot-filled matches.

## Method and limits

- 65 screenshots in 13 folders from one Android phone on 14 Dec 2026. Folder 12 is the Friends modal (not a community tab); folder 13 is a timed event shop with no ads.
- Screens were read, not tapped. Anything about what a tap does, what a number counts, or how often something resets is marked as inference.
- Prices quoted are the competitor's rupee prices as shown. Nothing here estimates its revenue, retention or player counts, and no player names or IDs are reproduced.
- Ludo Vortex status comes from a read-only code and docs audit on 16 Dec 2026 (branch main), the decisions log and the open-questions file.
- All names in the proposal (Vortex Album, Stardust Forge, season stars, league names, rank titles) are our own. No competitor item names or art are used. Sample numbers in the mock-ups are placeholders.
