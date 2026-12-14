# Solitaire pack — store listing answer bank (final copy, epic 28 M6)

Answers for Google Play Console and App Store Connect. The copy was checked against the shipped code in
M6 (counts, names and claims are asserted by the tests). No store submission happens yet; this bank exists
so a later submission is a copy-paste job. Length limits are enforced by
`apps-games/solitaire/test/release/storeListing.test.ts`, which reads the fenced `text` blocks below; each
block is headed by its field name. Edit the copy here, never only in a console.

The brand name **Hearthfold** (`apps-games/solitaire/src/brand.ts`) was confirmed by the owner on 2026-12-14;
a store and trademark search is still due before submission. Should the name ever change, a rename touches `brand.ts`,
`capacitor.config.ts`, this file (name row and, if the name appears, the copy) and the native display names;
the release test fails until they agree.

All three variants, the daily deals, stars and statistics are fully offline. The optional online layer (a
Firebase guest account, Apple or Google sign-in to save it, cloud save, the daily leaderboard and account
deletion) needs the network and is off until the player turns it on. No ads, no in-app purchases, no
analytics, no free-text chat.

## Identity

| Field | Answer |
|---|---|
| App name (30 max) | **Hearthfold** (confirmed 2026-12-14) |
| Package / bundle id | `app.w3dev.solitaire` |
| Developer name / account | W3 Dev Private Limited (human: confirm the store account at submission) |
| Default language | English (United States) |
| App or game | Game |
| Free or paid | Free (no ads, no IAP) |
| Contact email / website | support@games.w3dev.app; support page `/solitaire/support` on the games backend host |
| Privacy policy URL | `/solitaire/privacy` on the games backend host (`https://mobile-games-backend.vercel.app/solitaire/privacy`), published from `docs-public/legal/solitaire-privacy-policy.md` by `apps/web/app/solitaire/privacy` |

## Category

**Play: Games > Card.** App Store: primary Games, subgenre Card, secondary Puzzle. Justification: classic
patience card games with daily puzzles; the same shelf as other solitaire titles.

## Short description (Play, 80 max)

```text
short-description
Klondike, Spider and FreeCell with daily deals. Fully offline, no ads.
```

## Subtitle (App Store, 30 max)

```text
subtitle
Klondike, Spider, FreeCell
```

## Long description (Play and App Store, 4000 max)

```text
long-description
Hearthfold is three classic solitaire games at one quiet, lamplit table: Klondike, Spider and FreeCell. Pick a variant, tap or drag your cards, and settle in. Everything works with no internet, there are no ads and nothing to buy.

Three games, every option. Klondike with draw 1 or draw 3. Spider with 1, 2 or 4 suits. FreeCell with four free cells and multi-card moves. Start a random deal, or choose a deal that is proven winnable: the pack solves its winnable deals in advance, so a "winnable" deal really can be won.

A new deal every day. Each day brings a daily deal in Klondike, Spider and FreeCell, the same for every player and always winnable. Win one to build a daily streak, earn medallions at 3, 7, 14, 30, 60 and 100 days, and replay the last 30 days from the archive. A weekly streak freeze forgives one missed day.

Play your way. Unlimited undo and redo, a hint that explains its move, optional auto-move to the foundations and auto-complete when the deal is solved. Tap a card to send it where it goes, or drag it. Time, moves and score are there if you want them and hidden if you do not.

Stars and keepsakes. Win a deal with fewer hints for more stars, up to three. Stars unlock 5 table themes, 5 card backs and 3 card styles, and your statistics keep win rate, best time, fewest moves and win streaks for every variant.

Made to be read. Card faces are drawn crisp at any size with big corner indices. Turn on large indices, four-colour suits or a high-contrast table. There is a left-handed layout, reduced motion, screen reader announcements for every move, full keyboard play, and haptics on your phone. It fits a phone in one hand and a large desktop screen alike.

Optional online features. You can play forever without an account. If you turn on online features you get a guest account, and you can save it with Apple or Google to carry your progress to another device. Cloud save keeps your stars, statistics and games in progress in sync, and a daily leaderboard ranks the fewest moves on each daily deal. You can delete your online account from inside the app at any time.

Your privacy. Offline play never touches the internet. Online features send only an account id, a display name you choose, your game progress and the winning moves of daily deals you submit. Hearthfold has no ads and no tracking.
```

## Keywords (App Store, 100 max)

Lower case, comma separated, no spaces after commas; the app name and the subtitle words are not repeated.

```text
keywords
solitaire,patience,card game,daily,puzzle,brain,relax,offline,classic,draw three,two suit,cards
```

## Promotional text (App Store, 170 max)

```text
promo
Klondike, Spider and FreeCell in one calm app. A fresh daily deal, stars to unlock new tables and card backs, fully offline. No ads, no sign-up.
```

## What's new (4000 max)

```text
whats-new
First release: Klondike (draw 1 and 3), Spider (1, 2 and 4 suits) and FreeCell, daily deals with streaks, stars and unlockable tables, and optional online cloud save with a daily leaderboard.
```

## Content rating and data safety

Answers reflect the code as built: the online layer is optional, opt-in per player and never needed to play.

| Question | Answer |
|---|---|
| Violence, sexual content, language, gambling, drugs | None. Card patience games with no real or simulated gambling currency, no betting and no purchasable chance |
| User-generated content, chat, online interaction | Players see each other's display name on the daily leaderboard only. There is no chat, no free text between players, no images and no voice. The display name is the only user-written text (2 to 20 letters, digits, underscores, hyphens or spaces; not moderated yet). IARC: "users can interact" is no for chat but yes for a shared leaderboard name, "share location" no, "digital purchases" no |
| Ads, in-app purchases | None |
| Analytics or tracking | None. No analytics SDK, no advertising id, no tracking (App Tracking Transparency prompt is not used) |
| Data collected | Only when the player turns online features on: (1) an account id (Firebase Authentication user id, anonymous until saved with Apple or Google), (2) the sign-in provider (guest, Apple or Google) if saved, (3) the display name the player types, (4) cloud save and game activity: settings, statistics, stars, streak, unlocked looks, games in progress, and for a daily deal the winning move list, time, moves and score. Standard server logs (IP address, time, route) are kept by the host. Offline play collects nothing and the offline save stays on the device. No email, real name, location, contacts or device identifiers are collected |
| Data shared | Not sold and not shared for advertising or analytics. Google (Firebase Authentication) processes the guest and Apple or Google sign-in as a service provider |
| Data security | Encrypted in transit (HTTPS). The offline save and sign-in session are stored in the app's private storage on the device |
| Account creation and deletion | No account is needed. A guest account is created only if the player turns on online features. Deletion is in the app for every account kind: Settings, Online account and cloud save, Delete account (removes the cloud save, display name, leaderboard results and the guest sign-in); the progress on the device is kept unless the player chooses to erase it too. Without the app, a deletion request goes to support@games.w3dev.app (page `/solitaire/support`) |
| Play Console data safety form | Collects data: yes, only when the optional online features are used. Types: Personal info > "User IDs" (account id), App activity > "Other user-generated content" (display name) and "App interactions" (game progress, daily results). Purpose for all: App functionality. Shared with third parties: no (Firebase is a service provider). Optional: yes, every type is collected only if the player turns online features on. Encrypted in transit: yes. Deletion: in the app and by email, as above |
| App Store privacy labels | Data linked to the user (not used for tracking), only with online features: Identifiers > User ID, User Content > Gameplay Content (cloud save and daily move lists) and Other User Content (display name), Usage Data > Product Interaction (game progress and daily results), all for App Functionality. Tracking: none. Third-party advertising: none. The bundled privacy manifest (`PrivacyInfo.xcprivacy`) declares the same types and no tracking domains |
| Network access | Used only by the optional online features: HTTPS requests to the game server and Firebase Authentication. Offline play makes no network request (no-data audit and `e2e/offline.spec.ts`) |
| Permissions | `android.permission.INTERNET` only (needed by the optional online features, so it stays). Nothing else is requested |
| Target audience | Everyone, but not designed for children: do not enrol in Google Play Families or the Apple Kids category. Suggested rating: Google IARC "Everyone", Apple 4+ |
| Export compliance (iOS) | Uses only the encryption of HTTPS and system sign-in: `ITSAppUsesNonExemptEncryption` is false |
| Privacy policy URL | `/solitaire/privacy` (source: `docs-public/legal/solitaire-privacy-policy.md`) |

## Graphics checklist

| Asset | Source | Spec |
|---|---|---|
| App icon 512 and 1024 | master `apps-games/solitaire/resources/icon.png` (1024, opaque); render a 512 copy with `sharp` at submission | tilted parchment card whose folded corner is a brass hearth flame, on deep teal; no text |
| Feature graphic 1024 x 500 | `.agents/resources/2026-12-13/solitaire/Art/feature-graphic.jpg` (wordmark is added by the owner or a later code step) | landscape, opaque, no text in the art |
| Phone screenshots | owner capture after QA (see `tasks/epics/28-web-solitaire/M6-owner-qa.md`); reference shots under `.agents/resources/2026-12-13/solitaire/M3/` | portrait, 1080 x 1920 or larger, five suggested: Home, Klondike, Spider, FreeCell, Daily |
