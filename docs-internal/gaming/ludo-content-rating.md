---
title: Ludo Vortex content rating notes
description: Draft IARC and Google Play content-rating answers for Ludo Vortex, including the simulated gambling declaration (No for v1, coin tables flagged off) and the odds-disclosure statement.
---

Answers for the Google Play / IARC questionnaire (and the equivalent
App Store Connect age-rating questions later). The Play questionnaire was
submitted on 2026-12-14; the submitted answers and ratings are in
"Submitted 2026-12-14" below. Re-check each answer against the
questionnaire wording whenever it is re-answered, because the questions change.

## Simulated gambling: No for v1 (coin tables are flagged off)

**Declare simulated gambling: No for v1.** Owner decision 2026-12-14: the
online coin-stake tables (task 26c), which let a player wager coins on a dice
game and paid the pot out to the winner(s) minus a 5% rake
([`ludo-economy.md`](ludo-economy.md), "Online coin-stake tables"), are
switched off by a feature flag for the shipped v1. No coins are staked on a
match outcome anywhere in the app, so there is nothing to declare as simulated
gambling. Coins still exist and are earned (rewards, level-ups, the daily
reward, free-play online wins), bought (coin packs) and spent (store items);
none of that is wagering.

### The `coinTablesEnabled` flag

- Lives in the versioned economy config (`packages/api/src/games/ludo/economy-config.ts`,
  `coinTablesEnabled`), **default `false`**. The server is the authority.
- The client reads it from `GET /api/games/ludo/<env>/wallet`
  (`coin_tables_enabled`) into `LudoWalletState.coinTablesEnabled`, and treats a
  missing or non-`true` value as `false`.
- While it is `false`: the server answers 403 `ludo_coin_tables_disabled` to any
  coin-tier room, matchmaking ticket, match, join of a held coin table or
  entry-fee debit, and retires queued coin-tier tickets; the app hides the tier
  picker and every entry-fee/pot line, shows no "coin table" lobby label, and
  the quit dialog never mentions staked coins. Online private rooms and random
  matchmaking are free play. The settlement and escrow code stays in the
  codebase and still settles or refunds matches that were already in progress
  with escrow at deploy time; no new coin-tier match can start.
- **Turning the flag on later requires re-answering the Play content-rating
  questionnaire as Simulated gambling: Yes first** (and the App Store age-rating
  questions when iOS ships), and updating the store listing, Data Safety draft
  and this page. Do not flip the flag, or ship a build that reads it as `true`,
  before the new rating is issued. Everything in the "If coin tables are ever
  enabled" notes below then applies.

**Coins and diamonds are virtual currency only and are never redeemable for
real money or any real-world value.** There is no withdrawal, cash-out,
voucher, gift card, prize or peer-to-peer transfer path for either currency, in
code or in any store listing, and none will be added (binding decision in task
26a; `ludo-economy.md`, "Policy: coins and diamonds are never cashable").
Players can buy coins and diamonds with real money, but there is no way back
out. Every store answer, listing sentence and support reply states this.

### If coin tables are ever enabled (not v1)

Declare **simulated gambling: Yes**, with the virtual currency that has no cash
value, and expect:

- A higher age rating in some regions. Do not argue the rating down by omitting
  the coin tables. If a region disallows simulated gambling for the chosen age
  band, the coin-stake tables are the feature that gets region-gated, not
  hidden from the questionnaire.
- Target audience stays **13+**, not designed for children, so the Families
  policy does not apply (same position as the answer bank in
  `.agents/games/ludo-vortex/store-listing.md`).
- The app must never show "win real money", "cash out", "jackpot" or a
  cash-equivalent price next to coins. Store copy reviewed for this in task
  27.

## Odds disclosure (loot boxes and randomized paid items)

**Not applicable: there are no randomized paid items in this catalog.**
Reason: every real-money product is a fixed-price product with guaranteed
contents (coin packs, diamond packs, the starter pack and the Vortex Pass; see
[`ludo-store-product-ids.md`](ludo-store-product-ids.md)), and every cosmetic
(dice, token and board themes) is bought directly at a fixed coin or diamond
price with no random draw (task 26a decision; task 26g purchase route). Dice
rolls in a match are gameplay, not a purchased random item, and the online
dice are server-generated.

This section exists on purpose. If a later task considers adding a gacha, loot
box, mystery pack, spin wheel with a paid entry, or any other paid item whose
contents are chosen at random, it must first (a) publish the odds in the store
listing and in-app before purchase (Google Play and Apple both require odds
disclosure for paid random items), (b) re-answer the content-rating
questionnaire, and (c) update this section, the Data Safety draft and the
privacy policy. The free daily reward calendar and rewarded ads are fixed
amounts, not random.

## Questionnaire answers (draft)

| Topic | Answer | Notes |
|---|---|---|
| Violence, blood, fear | None | Tokens are "captured" back to the yard; no depiction of harm |
| Sexuality, nudity | None | |
| Profanity, crude humor | None | No free-text chat in v1. Since epic 33, quick-match opponents show server-generated names and avatars, and a private room shows each friend's own profile name (see the re-answer note below) |
| Drugs, alcohol, tobacco | None | |
| Gambling, real money | No | No real-money wagering and no cash-out |
| Simulated gambling | **No (v1)** | Coin-stake tables are off (`coinTablesEnabled` false, 2026-12-14); re-answer **Yes** before enabling them |
| Users can interact | **No (v1)** | Owner decision 2026-12-14: v1 has no chat, emotes, voice or image sharing. Online play exchanges moves only. Emotes and quick chat were planned but are not built. Re-answer **Yes** (with block, report, moderation and friends-only follow-ups) before shipping any build that adds them |
| Users can exchange content | No | **Owner decision 2026-12-18: keep No**, a name label is not communication and there is no chat. Since epic 33 the display name chosen at setup is now sent to friends in a private room (`display_name`), so a user-entered name does reach other players. Quick-match seats show generated names only |
| Shares user location | No | |
| Digital purchases | Yes | Coins, diamonds, starter pack, Vortex Pass subscription |
| Contains ads | Yes | Rewarded video only, opt-in, consent form where required |
| Unrestricted web access | No | |

User-generated content: players choose a display name and avatar at setup. Until epic 33 these stayed on the device. Epic 33 sends the display name to friends in a private room (the server sanitizes it: control and zero-width characters dropped, at most 20 characters). The answers above were submitted on 2026-12-14 before this change, and on 2026-12-18 the owner reviewed the question again and kept **No** with that change in mind. Risk: Google could read a typed name as text exchanged between players. Answering Yes opens four follow-ups: block users, report users, chat moderation, and limiting interactions to invited friends. An unsubmitted, empty "Incomplete questionnaire" draft is left in Play Console; ignore it. Quick-match seats never show a player's own name.

## Submitted 2026-12-14

Submitted in Play Console on 2026-12-14 at 16:28, with the IARC certificate
sent to proakxira@gmail.com.

Answers as submitted:

| Question | Answer |
|---|---|
| Category | Game |
| Violence, fear, sexuality, gambling (real or simulated), language, controlled substances, crude humour | No |
| Digital purchases | Yes (digital goods only; no cash-convertible rewards or NFTs) |
| Paid random items / loot boxes | No |
| Player-to-player trading | No |
| Users interact or exchange content (voice, text, images, audio) | **No** (owner decision: v1 has no chat, emotes, voice or image sharing; online play exchanges moves only) |
| Location sharing | No |
| Nazi symbols, Korea national identity, terrorism, realistic crime | No |

Ratings issued:

| Authority | Rating |
|---|---|
| ACB (Australia) | General |
| ClassInd (Brazil) | 14+ |
| ESRB (US, Canada) | Everyone |
| GRAC (Korea) | All ages |
| DGSC (Taiwan) | General public |
| Gmedia (Russia, Central Asia) | 3 |
| IGRS (Hong Kong) | 3+ |
| PEGI (Europe) | 3 |
| USK (Germany) | All ages |
| IARC (generic) | Generic 3+ |
| Russia | 3+ |

Interactive element on every rating: **In-game purchases**.

Re-answer the questionnaire **before** shipping a build that does either of these:

- Adds chat, emotes or quick chat. Set users interact to **Yes**, and add the
  block, report, moderation and friends-only follow-ups.
- Enables `coinTablesEnabled`. Set simulated gambling to **Yes**.

Until one of those ships, these answers stand.

## App Store Connect (later)

Same facts, mapped to Apple's questionnaire: with the coin tables off, answer "None" to the
"Simulated Gambling" frequency question; if the tables are ever enabled it applies to them
(**verify** which bucket at submission). Apple requires the "no real-world value" statement
in App Review notes (see the answer bank). iOS is not part of v1.
