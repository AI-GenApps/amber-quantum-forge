# Ludo Vortex competitor study

What a leading Ludo game does beyond the board, what Ludo Vortex is missing, and what to add.

_Based on 65 screenshots of the competitor (Ludo Star, Android, captured 14 Dec 2026) and a read-only audit of Ludo Vortex on 16 Dec 2026._

## Summary

Ludo Star is plain Ludo wrapped in a loop: each match pays out coins, XP, trophies, season points and collectible dice faces and token parts, which feed an album, a league ladder, a season track and timed events, backed by social hooks and a shop. Ludo Vortex has the board, the wallet, the daily reward and the store, but nothing that links a finished match to the next reason to play, and cosmetics a player buys do not even show up in matches yet. We recommend a first batch that fixes this on systems we already have.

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
