# Review B: Store, Daily Reward, collection-style browsing

Scope: ours/02-daily-reward.png, ours/03-store-sep-* (Dice, Tokens, Boards, Pass; Android, Sep 2026) vs Ludo Star folders 04, 06, 07, 08, 09, 13.
Flutter: apps-native/games/ludo/lib/src/{screens/store_screen.dart, widgets/ludo_store_cards.dart, widgets/ludo_theme_preview_sheet.dart, screens/daily_reward_screen.dart, widgets/ludo_daily_reward_widgets.dart}.
Inferences are marked (inferred). Already-proposed features (season track, chests, fusion, collections tab) are only referenced, see competitor-study-ludo-star.md.

## 1. What ours does well (keep)

- Consistent visual system: deep-blue field, gold-outlined panels, one font family, every price button is a chunky 3D button with 48dp+ targets (`_minTapTarget`).
- Currency colour code is already clear and consistent everywhere: gold button = coins, blue button = diamonds, green = equip/confirm (`currencyColor`, `LudoPriceButton`). Keep this exact mapping.
- Store state handling is thorough: loading, failed+retry, "Store unavailable", message banner that clears on tab change (`_onTabChanged`).
- Daily reward screen has the right structure: 7 tiles, clear "Today" tile with gold border, claimed check, bonus day with a gift icon, Vortex Pass +50% note, one huge gold CTA ("Claim day 2 reward"). The label states the exact day, which is good copy.
- Preview sheet exists with a real roll animation (700 ms) and reduced-motion support.

## 2. Problems (what I see in the screenshots)

### Store (all tabs)
1. **Chrome eats the screen.** Top of the Dice tab: app bar + wallet HUD row + full-width "Free coins" gold bar + tab row consume about 27% of the height (y 0-630 of 2400 in the Android capture) before the first card. The "Free coins" bar is the largest, brightest element on the page and is not a purchase; it outranks every product. It also competes with the price buttons in the same gold.
2. **Only 4 items visible per screen.** Cards are `childAspectRatio 0.62` in 2 columns, each about 790 px tall in a 2400 px screen: 2 rows visible, i.e. 4 of 6 dice. The art is only 96dp inside a card that is mostly empty vertical space (see Default card: big blank gap between "Owned" and "Equipped", same on Boards where the card has one button, the blank is ~35% of the card).
3. **Price buttons stack two full-width bars.** Each unowned card has a gold 1,500 bar over a blue 30 bar, identical size. Two equal-weight CTAs make the choice heavy, and 6 dice x 2 bars = a wall of saturated buttons. Nothing says which is the "right" way to pay (coin = soft/default, diamond = fast-track). There is no "can I afford this" state: with 900 coins the 1,500 button looks identical to an affordable one (screenshots show 900 coins and 1,500/2,500 prices), so a tap leads to a failure banner instead of a pre-emptive disabled/"need 600 more" hint.
4. **No rarity, no tier, no "new", no discount, no featured slot.** All dice cost 1,500/30, all tokens 2,500/50, boards 80 diamonds. Cards differ only by art, so nothing draws the eye to a hero item, and a player cannot tell the Gold dice from Marble. Premium Gold/Galaxy dice are not distinguished. (Catalog: 5 dice, 3 tokens, 2 boards, so a grid is also thin; see 4d.)
5. **State text is weak.** "Not owned" is grey caption text, a negative label that says nothing useful. Owned items show a plain "Owned" caption plus a big green box "Equipped". There is no checkmark badge on the art, no highlighted frame for the equipped item (all cards have the same gold frame, equipped or not), so equipped state is only readable at the bottom of the card.
6. **Preview is hidden.** The only way to open the preview sheet is to tap the small art; nothing on the card says it is tappable (no magnifier/"Preview" affordance). The sheet itself (title, art, one roll button, then the same stacked price buttons) shows no description, no rarity, no "what it changes", and no before/after in context (dice shows only the final face; token art shows one token set; no live dice-on-board preview). Note the known gap: equipped themes do not re-skin the match yet, so the sheet should not promise that.
7. **Tabs.** 5 tab labels in a scrollable row, "Currency Packs" is a long label, the underline indicator is thin, and the tab row sits below the Free coins button (thumb reach: tabs at about y 25% of screen, hardest area for a one-handed thumb; the CTAs at the very bottom are easy). Tab icons or counts (e.g. "Dice 1/6 owned") would add information; there is no new-item dot.
8. **Pass tab is a single small row.** Vortex Pass is one text box with three perk lines (plain caption text, no icons) and a gold "Rs 199.00" button crammed to the right, then "Restore purchases", then 65% empty screen. The most valuable recurring-revenue item looks like a footnote. Perks are listed in the same size as body text; no hero art, no "current bonus" illustration, no active-state treatment other than the word "Active". Note the inventory caveat: only +50% daily is enforced today (caveat 3), so claims must match what is delivered or be marked "coming soon".
9. **Currency Packs tab** (`LudoOfferCard`, not in my screenshots; read from source): plain list rows, grants as caption text ("+5,500 coins"), no value badge ("Best value", "+20%"), no pack art, no tiering of size. The Starter Pack (3,000 coins + 30 diamonds for 0.99) is an obvious first-purchase offer but renders like any other row.
10. **No feedback on purchase success.** After buy the item just flips to "Equip"; there is no "unlocked" moment (sheet, sparkle, auto-equip prompt). The message banner is plain text.

### Daily reward
1. **Claim moment is flat.** Tapping Claim updates state and shows a text message (`_say(_claimSummary)`); there is no coin-fly to the wallet HUD, no tile "pop", no confetti. Source confirms: no animation controller in `daily_reward_screen.dart` or the tile widget. This is the single most "juice-starved" moment in my group.
2. **Today tile is visually weak.** In the capture, the Today tile has a grey-ish fill with a thin gold border and an empty radio circle, while the Day 7 tile (not today) has an equal-strength gold border and a gift icon. At a glance the eye is pulled to Day 7 as much as to Today. The "today" fill is gold at 25% over deep blue, which reads as dull grey. The radio circles on every future tile look like selectable options, not "locked/upcoming".
3. **Tiles have no rewards art.** Every tile is text: "Day 3 / coin 300 / circle". Compare Ludo Star's track: every node shows reward art (gems, key, die face), with a big number. Day 7 shows coin+diamond+gift icon, small.
4. **Layout is 4 + 3 with Day 7 not special.** Day 7 is a normal-size tile in the second row, left-aligned under 3 tiles (row 2 is centred but only 3 wide). The jackpot reward gets no hero treatment.
5. **Half the screen is empty.** The panel ends at ~71% height and the bottom 29% is the pattern background. On Android the "Free rewards: Watch a short video" panel presumably fills it (inventory: `LudoWatchAdRow`), but on iOS (no ads) it is dead space. (Panel is top-anchored; the CTA is at about 65% height, fine for thumb, but the claim button is inside a card, not pinned to the bottom.)
6. **Missing streak/upcoming context.** No "Day 2 of 7" progress bar, no next-day timer ("next reward in 14h 20m") after claiming, no streak-grace explanation (1 missed day forgiven). No Vortex Pass bonus shown on tiles for pass owners beyond a text note (tile has `bonusPercent` semantics only).
7. **Header HUD is cramped and mis-aligned:** the wallet row (coins, diamonds, level badge "5") is right-aligned with a level badge and a loose progress underline that reads like a stray line.

## 3. What the competitor does better (patterns, not art)

- **Collections grid (04/06/07):** 3 columns, tiles are about 1:1.3, a large item image fills 60% of the tile, name above, a small "plate" below with a count or progress ("x229", "4/4", "NOT FOUND"+lock). Tile background colour encodes rarity/series (salmon, blue, yellow, green), so a full screen of 30 items is scannable and still shows variety. Density: 5-6 rows per screen vs our 2.
- **Strip with "Active item" + one-tap reset (04/06):** a persistent bar "Active dice: NAME [USE BASIC] [search]" above the grid tells you what is equipped without scrolling. Ours shows equipped only inside a card.
- **Sub-tabs as filter chips (BASIC / FUSION / EVENT / SPECIAL) + red/green count badges** on tabs for new things.
- **Detail popup (04, 08, 09):** centred modal with the item's big image, a rarity label in brackets under the name, a clear instruction line, six face previews, two coloured buttons (green primary, blue secondary), left/right chevrons to page through neighbouring items without closing. Chevron paging is a strong pattern for browsing a catalogue.
- **Locked state is rich, not empty:** greyed art, lock icon, "NOT FOUND", and a reward banner ("Get free gems on finding all 6 faces"). Completion rewards motivate.
- **Shop deal pages (09 shop, 13 event):** a time-limited page with a title, a "Deal ends in" pill, and 2-3 items on pedestals with a single green price button each (one CTA per item!). In 13, two bundles are shown side by side; the right one is larger, framed in gold, lists the extra cosmetic ("Aura + Sound") and has a glowing button; the left one is smaller and plain. The size/frame difference makes the choice for the player (anchoring). Both show currency amounts as icon+number pairs ("coin 6K, gem 200"), no sentence text.
- **Premium vs free split (08):** two-column track, premium column in a different colour with a lock above every premium node and a pink "Exclusive" ribbon on cosmetics. A "Buy GOLD PASS for more exclusive rewards" banner sits on every preview sheet (including the board preview), so the upsell appears at the moment of desire.
- **Daily/season progress is shown as a bar with a number in a hexagon** (5/5 -> 15), a countdown pill, and a sticky bottom panel ("Collect keys to open Prime Vault" with 3 of 5 keys filled) giving a clear next goal.
- Currency amounts everywhere are icon + short number (6K, 30K, 1K) — compact and scannable.

(Ludo Star weaknesses to avoid, from the same screens: the Collections "x229" counts are ambiguous without explanation, and the shop deals show only INR prices with no free-currency path. Ours is cleaner on money; keep our explicit coin/diamond buttons.)

## 4. Recommended changes (tagged)

Legend: [code] Flutter with existing assets, [art] new art, [server] backend. S <= 0.5 day, M 1-2 days, L 3+ days.

### 4a. Store layout and chrome
1. **Collapse the header.** Move the wallet HUD into the app bar row (title left, coin and diamond chips right, level badge removed from the store), delete the standalone "Free coins" gold bar and replace it with a compact 40dp "Free" pill with a red dot badge in the app bar (the dot appears when a daily reward is claimable or an ad is available). Gains about 14% screen height. [code] S. Files: `store_screen.dart` (`_freeCoinsButton`, HUD block), `ludo_wallet_hud.dart`. The `Free coins` label is the single biggest competitor to price buttons; demoting it is the highest-value structural change.
2. **Tab bar to segmented tabs with icons and owned counters** ("Dice 1/6", "Tokens 1/4", "Boards 1/3", Packs, Pass), pinned directly under the app bar; label "Currency Packs" -> "Coins". Add a gold dot on a tab when it has an unseen item. [code] S. File: `store_screen.dart` (TabBar).
3. **Denser 2-column card, aspect about 0.82** (from 0.62): art 40% of card height (about 128dp, from 96), name, a one-line state/rarity chip, one price row. Roughly 3 rows visible instead of 2 (6 dice on one screen at 1080x2400). [code] S. Files: `store_screen.dart` (`childAspectRatio`), `ludo_store_cards.dart` (`LudoThemeCard`).
4. **Single primary price button + small secondary.** Show the coin price as the primary full-width gold button, and the diamond price as a half-height blue pill below ("or 30 diamond") or side by side 60/40 in a row. Keeps our colour code, halves button weight. [code] S. File: `ludo_store_cards.dart` (`LudoThemeActions`, `LudoPriceButton`).
5. **Affordability states.** If balance < price, render the price button dim (not disabled: tapping opens "Need 600 more coins, watch an ad / open packs" sheet); if the player can afford exactly one currency, that one is the primary. [code] S/M. Files: `ludo_store_cards.dart`, `store_screen.dart`.
6. **Owned/equipped states on the card face.** Equipped: green frame (2px, #2ecc71-ish seatGreen) + a corner check badge on the art + "EQUIPPED" as a slim label (not a full button). Owned: "Equip" outline button. Not owned: lock-free, price button. Remove "Not owned" text. [code] S. File: `ludo_store_cards.dart` (replace the "Owned/Not owned" caption and the equipped box).
7. **Rarity chip + card tint** (Common / Rare / Epic, driven by price or an `item.rarity` field; (inferred) catalog has none today). Tint the card top gradient per tier: common #1a2f7a, rare blue #2b6bd6, epic purple #6a3dd8, legendary gold. [code] M for client tint from price tiers; [server] S to add a `rarity` field to the catalog; [art] none.
8. **"Active item" strip** above the grid ("Equipped: Neon Vortex [Use default]") like the competitor's Active bar, replaces the need to scan cards. [code] S. File: `store_screen.dart` (`_themeTab`).
9. **Featured slot + deal banner at the top of Dice/Tokens/Boards** (one wide hero card: big art, name, "30% off for 23h 10m", one price button, a countdown pill). Needs a discount/rotation field. [server] M (`economy-config.ts`, catalog endpoint), [code] M, [art] S (banner frame). Ties to the already-proposed events/season features; keep it optional until the server supports `featuredUntil`.
10. **Purchase success moment:** after a successful buy show a 1.2 s "Unlocked!" overlay on the card (sparkle, scale bounce, tint pulse) and a toast chip "Equip now" with one tap; fly the price amount out of the wallet chip. [code] M. Files: `store_screen.dart` (`_confirmAndBuy`), `ludo_store_cards.dart`.
11. **Make the preview discoverable:** add a small magnifier/eye icon in the top-right corner of each card art, and make the whole card (not just art) open the sheet. Keep the price buttons inside the card for quick buying. [code] S.

### 4b. Item detail sheet (see mock 2)
12. Rework `LudoThemePreviewSheet`: hero art 40% of sheet height on a spotlight gradient, name + rarity chip, one-line description, a live "try it" area (dice: roll button + tap the die to roll, show all six faces strip; token: four tokens on the equipped board; board: full-bleed board with yard colours), chevrons to page prev/next item in the same category without closing, one primary CTA and a secondary price pill, and a pass upsell strip for pass-locked items. [code] M. Files: `ludo_theme_preview_sheet.dart`, `ludo_store_cards.dart`.
13. Add a six-face strip for dice (1-6 small tiles) so the player sees pips on every face; reuses `LudoStoreThemeArt(diceFace: n)` which already exists. [code] S.
14. Disclaimer line in sheet if the equip is not applied in-match yet: "Appears on your profile and in the preview; match skins coming" (or ship the in-match theming before launching these changes; see inventory problem 2). [code] S.

### 4c. Pass and packs
15. **Pass hero card:** full-width panel, crown/ribbon art, title, price button at the bottom (full width, not right-aligned), perks as 3 icon rows (coin +50%, gift 1 free theme/month, dice exclusive theme) with the exclusive dice art shown, a "Current bonus: +50% on every daily reward" line, and "Restore purchases" demoted to a text link at the very bottom. Active state: green "Active until <date>" band with the next free-theme claim. [code] M, [art] S (crown/ribbon + exclusive dice art, or reuse code-drawn). Only list perks that are actually delivered (caveat 3); mark others "coming soon" or finish them first ([server] M).
16. **Packs tab:** two-section list: "Starter offer" hero (one-time badge, strikethrough coin value) then Coins S/M/L as cards with the coin stack growing per tier, a "Best value" ribbon on L, and "+N%" bonus chips; diamonds the same. The per-tier art can be code-drawn coin stacks. [code] M, [art] S. File: `ludo_store_cards.dart` (`LudoOfferCard`). Enforce Starter Pack once-only on the server first (open-questions 22) [server] S.
17. **Pass upsell strip on previews:** in the preview sheet for any pass-gated item, show "Included in Vortex Pass" with a gold pass button, like the competitor's banner on every preview. [code] S, needs the exclusive dice in the catalog [server] S.

### 4d. Catalog depth
18. With 5+3+2 priced items the grid will look sparse; do not pad. Instead show locked-but-visible "Coming soon / Reach level 10" silhouette cards in each tab to turn the grid into a collection with a "3 of 10" completion count and a tab-level progress bar (competitor "NOT FOUND" pattern). [code] M, [art] S (silhouette via ColorFilter on existing art). Collection completion rewards are a separate, already-proposed feature.

### 4d2. Currency labels
19. Use icon + abbreviated number in tight places (1.5K, 30K) and full numbers only on buttons. [code] S. File: `ludo_store_cards.dart` (`groupedNumber`).

### 4e. Daily reward
20. **Claim moment:** on tap, (1) Today tile scales 1.0 -> 1.15 -> 1.0 with a gold glow ring (350 ms), (2) 12-16 coin sprites fly from the tile to the coin chip in the HUD, the HUD number counts up, (3) tile flips to a green check, (4) for Day 7 add a diamond burst + confetti, (5) the CTA becomes disabled "Come back in 14h 20m" with a live countdown. Honor reduced motion (fade + instant count). [code] M. Files: `daily_reward_screen.dart`, `ludo_daily_reward_widgets.dart` (`LudoDailyRewardTile` add an AnimationController state), `ludo_wallet_hud.dart` (expose a key/anchor).
21. **Make the Today tile dominant:** gold gradient fill (#f5b800 -> #e09b00) with deep-blue text, 3px white inner stroke, a slow glow pulse; claimed tiles dim to 60% with a green check; upcoming tiles show a lock icon instead of the radio circle; Day 7 spans the full width of row 2 as a "Jackpot" tile (see mock). [code] M. File: `ludo_daily_reward_widgets.dart`.
22. **Reward art on tiles:** replace text-only tiles with a coin stack that grows each day (1 coin, 2, 3, small pile, ... chest) plus the number. Code-drawn stacks are fine at first. [code] M, [art] S for a finished chest/diamond.
23. **Streak status strip** above the grid: "Streak: Day 2 of 7" progress bar (2/7), and a line "Miss a day? You keep your streak once." Show Vortex Pass +50% on the tile numbers ("375" with a small "+50%" chip) for pass owners. [code] S. File: `daily_reward_screen.dart`, tile `bonusPercent` already passed.
24. **Fill the bottom space:** pin the claim CTA to the bottom safe area (thumb reach) and use the space under the panel for either the "Free rewards: watch a video" panel (Android) or on iOS a "Next: store" teaser / "Vortex Pass" mini card. [code] S.
25. **After-claim flow:** a second CTA "Spend in store" next to "Done" so the reward funnels into the store. [code] S.
26. Optional [server] S: expose `nextClaimAt` so the countdown is exact (the status already knows `claimedToday`; check if the API returns the next UTC midnight; (inferred) it can be computed client-side from UTC dates, which the daily-reward doc says it uses).

### 4f. Collection-style browsing
27. Treat the store tabs as a collection browser: the 3-column grid pattern is better for large catalogs (competitor shows 5 rows per screen) but our catalog is small, so keep 2 columns now and make the card component density-switchable (`crossAxisCount` 2 -> 3 when the category has > 8 items). [code] S.

## 5. Mock-up specs

Canvas: 1080 x 2400 (Android phone, 100% = 2400 px height; width 100% = 1080). Background: #0b1a4a with the faint dice pattern at 6% opacity. Panels: #14286a fill, 2px gold (#f5b800) border, radius 24px. Text white; headings in the existing display font.

### Mock 1 (must-have): Store, Dice tab, redesigned

BEFORE (ours): app bar 0-9.8%, wallet HUD row 11-14.5%, full-width gold "Free coins" bar 15.5-21%, tab row 21.5-26%, then 2-column grid, 2 rows visible, each card 33% of screen height, two stacked full-width price buttons.

AFTER, top to bottom:
1. **Status bar** 0-2.5% (system).
2. **App bar** 2.5-9% (height about 6.5%): back arrow left; title "Store" left-aligned next to it (display font 40px); at right, two wallet chips [coin icon 2,400 +] [diamond icon 60 +] (height 5%, pill, deep #0b1a4a fill, gold 2px stroke), the "+" opens the Coins tab; far right a round 5% gift button with a red dot badge "1" (daily reward / free coins; replaces the gold bar). Chip text white 32px bold.
3. **Tab strip** 9.5-14% (height 4.5%): 5 tabs filling the width evenly, icon above 20px + label 26px: Dice 1/6, Tokens 1/4, Boards 1/3, Coins, Pass. Selected tab: gold text, 4px gold underline with rounded ends; a 12px red dot on tabs with new items. No horizontal scroll.
4. **Equipped strip** 14.5-19% (height 4.5%): left a 5% square thumbnail of the equipped die, text "Equipped" (caption, #a8b7e8) over "Default" (bold white); at right an outline pill button "Use default" (only if not default). Panel style, radius 20px, margin 4% sides.
5. **Featured hero card** 19.5-33% (height 13.5%, full width minus 4% margins): gradient purple-to-blue (#6a3dd8 -> #2b6bd6) with gold 3px border and a "FEATURED" gold ribbon (top-left, 3% height). Left 38%: big die art 11% tall with a soft spotlight and 3 sparkles. Middle: name "Neon Vortex" (bold 40px), rarity chip "EPIC" (purple pill) and a countdown pill "Ends in 9h 16m" (stopwatch icon, deep-blue pill). Right 30%: coin price button (gold, full width of that column, 6% tall, label "1,200" with a small struck-through "1,500" above), under it a small blue diamond pill "or 24". (Needs the discount field; if not available show the first not-owned die with no countdown/ribbon text "NEW".)
6. **Item grid** 34-100% (scrolls): 2 columns, gutter 3%, side margin 4%. Card width 46.5% of screen width (502px), height 21% of screen height (about 505px, ratio about 1:1), radius 24px. Three rows fit in 34-97%.
   Card anatomy (top to bottom inside the card):
   - Top 6%: rarity chip left (pill, 5% of card height, tier colour) and a magnifier icon button right (44px circle, 20% white).
   - Art area 44% of card: die art 128dp (about 290px), spotlight radial gradient behind it in the tier colour at 35%.
   - Name 10%: bold white 34px, one line.
   - Action row 30%:
     * Not owned: gold "coin 1,500" button taking full width and 18% of card height (thickness about 90px), plus a smaller blue pill below at 12% "diamond 30" (60% card width, centred), or when unaffordable the coin button dims to 55% and shows "coin 1,500" with a tiny red "Need 600" caption under it.
     * Owned: outline green button "Equip" (full width, 18%), transparent fill, 2px #2ecc71 stroke, green text.
     * Equipped: card border turns green 4px, a green circle check badge (6% of card width) overlaps the art's top-left, and the action row shows a slim green label "EQUIPPED" (no button, 12% height).
   - Card background by tier: common #14286a, rare #1a3b8f with a blue top glow, epic #3a1f7a with a purple glow, legendary #5a3d00 with a gold glow and animated shimmer.
   - Locked-for-level or coming soon: art desaturated 100%, a lock icon centred over the art, caption "Reach level 10".
7. **Bottom safe area** 97-100%: system nav bar.
Interactions: tap card (anywhere except price buttons) opens the detail sheet; price tap opens the confirm dialog (existing); on success run the "Unlocked!" overlay (art scale 1.0 -> 1.2 -> 1.0 with a gold ring pulse, 1.2 s) then a toast chip "Equip now" at the bottom.
Thumb reach: all primary buttons in the lower 70%; the only top-zone controls are the wallet chips, which are read-only (and "+" shortcuts).
Result: header takes about 19.5% vs 27% before; 6 dice visible on one screen vs 4; one gold button per card (the diamond price is secondary), the featured card gives a clear hero.

### Mock 2 (optional): Item detail sheet (bottom sheet, replaces LudoThemePreviewSheet)

Sheet covers 78% of screen height (anchored bottom, top radius 36px, #0f2060 fill, gold 3px top border, drag handle 1% x 12% width at the top; dimmed backdrop 60% black).
Regions inside the sheet (percent of sheet height):
1. 0-7%: header row: left rarity chip "EPIC", centre name "Neon Vortex" (display font 52px), right round close button (red #e63946 circle, white X, 7% of sheet height).
2. 7-47%: hero stage, full width, radial spotlight gradient in the tier colour (#6a3dd8 at 45% centre to #0f2060 edge). Big die (category-dependent) about 30% of sheet height, centred, idle float animation (4px, 2.5 s). Left and right chevron buttons (circle 8%, 25% white) at the vertical centre to page to the prev/next item in the category with a cross-fade. Under the die a small caption "Tap the die to roll". Bottom-left of the stage a tiny "x/6" page dots for the six-face strip.
3. 47-58%: face strip: six mini tiles (each about 13% of width, 9% of sheet height) showing faces 1-6 of this skin; tapping one enlarges it on the stage. For tokens: four seat-colour tokens; for boards: omit the strip and make the stage a board preview (stage grows to 58%).
4. 58-66%: description, one line, 34px, #cfd8ff: "Glowing neon pips with a purple frame." Under it a status chip row: [rarity] [Dice] [Not owned].
5. 66-72%: pass upsell strip (only when the item is pass-gated or the player is not a Pass member and the item is premium): gold-bordered banner "Included with Vortex Pass" + small gold button "See Pass". If not applicable, collapse this region and give the space to region 6.
6. 72-100%: action area (padding 4% sides):
   - Primary CTA, full width, 10% of sheet height: not owned: gold "coin 1,500 - Buy" (when affordable); when unaffordable the button reads "Need 600 more" with a coin icon and tapping opens the packs tab. Owned: green "Equip". Equipped: disabled green "Equipped" with a check.
   - Secondary row 7%: blue pill "diamond 30" (60% width) plus a text button "Roll again" (40% width, outline).
   - Safe area 4%.
Colours: CTA coin #f5b800 on #0b1a4a text; diamond pill #2563d6 white text; equip #2ecc71 (our seatGreen) with white text; close #e63946; text white; secondary text #a8b7e8.
Animation: sheet slides up in 250 ms; die does an initial roll (700 ms, existing); reduced motion: no roll, no float.
Note: the "what it changes" line must not promise in-match theming until `LudoEquipStore` is read by the match components (inventory problem 2).

### Mock 3 (optional extra): Daily reward, redesigned (summary; it was in my group and benefits from a spec)

Panel at top 10-66%:
- App bar 2.5-9% (back, "Daily Rewards", wallet chips right-aligned in the app bar).
- Streak strip 10-15%: "Day 2 of 7" text left, progress bar 2/7 (gold fill, 18px tall, rounded) full width, right "Streak is safe" shield chip.
- Calendar 16-48%: row of 4 tiles (Day 1-4), height 14% of screen each, gutter 2%; below it a second row: Day 5 and Day 6 at the same tile size, then Day 7 as a wide hero tile occupying the right 2 columns' width (width 2 tiles + gutter, height 14%): "Day 7 JACKPOT", chest art, "750 coin + 5 diamond", animated gold shimmer border.
  - Tile states: claimed (dim 60%, green check bubble overlaps the top-right), today (gold gradient #f5b800 -> #e09b00 fill, deep-blue text, white 3px inner stroke, glow pulse 1.6 s, coin stack art), upcoming (#14286a fill, gold small text, lock icon bottom-right), pass bonus chip "+50%" top-left on each non-claimed tile for Pass members.
  - Tile content: top "Day N" caption, middle coin stack art (grows daily) + number (bold 40px), no radio circles.
- Info line 49-52%: "Miss a day? You keep your streak once." with a shield icon; Pass note on the next line as a gold ribbon strip if not a member ("Vortex Pass: +50% on every reward", button "See Pass").
- Free rewards panel 53-72% (Android only): existing watch-ad rows restyled as two compact buttons.
- Spacer, then pinned bottom CTA 86-94% (full width gold, 8% tall): "Claim day 2 reward"; after claiming it becomes a deep-blue disabled button "Next reward in 14h 20m", and a secondary text button "Spend in store" beneath (3.5% height).
Claim animation: as in change 20 (tile pop, 14 coin sprites flying to the HUD chip over 700 ms, counter tick-up, check flip; Day 7: add diamond burst + confetti, 1.5 s).

## 6. Prioritised shortlist (impact/effort)

1. Collapse header: wallet chips into app bar, replace gold "Free coins" bar with a badge pill (#1, S).
2. Single primary price button + affordability states + equipped/owned card states (#4-6, S).
3. Daily reward claim animation + stronger Today tile + Day 7 jackpot tile (#20-21, M).
4. Detail sheet rework with face strip and chevron paging (#12-13, M).
5. Pass hero card and Packs hero/tiers (#15-16, M).
6. Rarity chips/tints and featured slot (#7, #9, M + server).
7. Purchase "Unlocked!" moment (#10, M).
