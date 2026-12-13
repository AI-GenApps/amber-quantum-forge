# Drop & Fuse — store listing answer bank (final copy, epic 29 G6)

Answers for Google Play Console and App Store Connect. The copy was checked against the shipped code in epic 29 G6
(counts, names and claims are asserted by `apps-games/drop-fuse/test/release/storeListing.test.ts`). Nothing is uploaded and no
App Store Connect, Play Console, Firebase or Apple resource exists yet (owner decision 2026-12-13: build mode); this bank makes
a later submission a copy-paste job. Length limits are enforced by the test, which reads the fenced `text` blocks below; each
block is headed by its field name. Edit the copy here, never only in a console.

The whole game is playable offline. Online features (optional) are cloud save, the daily leaderboard, Apple or Google linking
and in-app account deletion. No ads, no in-app purchases, no analytics, no chat.

## Identity

| Field | Answer |
|---|---|
| App name (30 max) | **Drop & Fuse** (11). Working name from `apps-games/drop-fuse/src/brand.ts`; the owner confirms it at the approval gate (`open-questions.md` Q1) |
| Package / bundle id | `app.w3dev.dropfuse` |
| Apple team | `54GU9HH6YU` (automatic signing), version 1.0.0, build 1 |
| Developer name / account | W3 Dev Private Limited (as on the privacy page); account details are a human step at submission |
| Default language | English (United States) |
| App or game | Game |
| Free or paid | Free (no ads, no IAP) |
| Contact email / website | Support address shown on the support page (`/arcade/drop-fuse/support`) |
| Privacy policy URL | Path `/arcade/drop-fuse/privacy` on the web app host (page: `apps/web/app/arcade/[game]/privacy`; same text as `docs-public/legal/arcade-privacy-policy.md`). The full URL is assigned at deployment (human step) |
| Support URL | Path `/arcade/drop-fuse/support` on the web app host (page: `apps/web/app/arcade/[game]/support`) |

## Name candidates

The working name comes first; the others were proposed in G1 and are original. None has been searched in the stores or
trademark databases yet (`open-questions.md` Q1). Changing the name means editing `brand.ts`, `capacitor.config.ts`,
`ios/App/App/Info.plist`, `android/app/src/main/res/values/strings.xml`, `apps/web/app/arcade/games.ts` and this file.

| # | Name | Length | Notes |
|---|---|---|---|
| 1 | **Drop & Fuse** | 11 | Working name: says exactly what the game does |
| 2 | **Spark Cascade** | 13 | Sparks (the first tier) cascading into chain reactions |
| 3 | **Ember Drop** | 10 | Ember is tier 2; short and easy to say |

Reserve candidate if one of the above collides: **Kindle Columns** (15).

## Category

**Play: Games > Puzzle.** App Store: primary Games, subgenre Puzzle, secondary Casual. Justification: a one-handed
tap-to-drop merge puzzle with chain reactions.

## Short description (Play, 80 max)

```text
short-description
Drop tiles, fuse chain reactions and chase combos in a glowing merge puzzle.
```

## Subtitle (App Store, 30 max)

```text
subtitle
Drop, fuse and chain combos
```

## Long description (Play and App Store, 4000 max)

```text
long-description
Drop & Fuse is a merge puzzle about timing and chain reactions. Drop glowing tiles into five columns, let equal neighbours fuse into something brighter, and watch one lucky drop ripple into a chain of combos. Fully playable offline, with no ads and no sign-up.

How it plays. Tap a column to drop the next tile. It lands on the lowest free cell. Equal tiles that touch fuse into one tile of the next tier, gravity settles the board, and if the new tile now touches an equal one it fuses again. Every link of a chain raises the combo multiplier, so a long chain is worth far more than the same fuses played one at a time. Three or four matching tiles in one go jump several tiers at once.

Plan ahead. You always see the next tile and a two-tile preview, and pressing a column shows where the tile will land and whether it will fuse. A column can hold seven tiles. If a drop would overflow a column the run ends, unless the dropped tile fuses on the way down, so a full column is a danger rather than a dead end.

12 tiers from Spark to Supernova. Climb from Spark, Ember and Flame through Comet, Nova and Star all the way to Pulsar and Supernova. Reach the Star tier to win, then keep playing for a higher score in Classic mode, which never ends until the board does.

Daily Drop. Every day has one shared board: everyone gets the same tiles in the same order and one attempt. Build a daily streak, and compare your score with other players on the daily leaderboard. Scores are checked by replaying your moves on the server, so every result is fair.

Your progress follows you. Sign in as a guest and optionally save your profile with Apple or Google to keep your best scores and statistics on another device. Online features are optional and the game never asks for an email or password.

Made to feel good. Original glass-and-ember art, soft synthesised sounds, haptic feedback, three undos per game, large touch targets, a high-contrast mode, colour-blind friendly tiles where the tier is also shown as a number and a glyph, screen reader labels and reduced-motion support. It fits one hand on a phone and a big desktop screen alike.

Your privacy. Offline play never touches the internet. Online features send only an anonymous account id, an optional display name and your game results to our server. You can delete all of your online data inside the app at any time. Drop & Fuse has no ads and no tracking.
```

## Keywords (App Store, 100 max)

```text
keywords
merge,puzzle,drop,fuse,tiles,combo,chain reaction,daily puzzle,brain,casual,offline,logic,numbers
```

## Promotional text (App Store, 170 max)

```text
promo
Drop tiles into five columns, fuse equal neighbours and chase chain reactions. Play offline, take on the daily board and climb the leaderboard. No ads.
```

## What's new (4000 max)

```text
whats-new
First release: Classic mode, the shared Daily Drop with a leaderboard, 12 tiers from Spark to Supernova, optional cloud save and Sign in with Apple or Google.
```

## Content rating and data safety

| Question | Answer |
|---|---|
| Violence, sexual content, language, gambling, drugs | None. Abstract puzzle game. Suggested rating: Apple 4+, Google IARC "Everyone" |
| User-generated content, chat, online interaction | The only user-written text is the optional display name (letters, digits, spaces and simple punctuation, up to 24 characters), shown on the daily leaderboard. There is no chat, no free-text messages, no images and no voice. Names are not moderated yet (`open-questions.md` Q19). IARC: "users can interact" no (no direct interaction), "share location" no, "digital purchases" no |
| Ads, in-app purchases | None |
| Data collected | Only when the player uses online features: (1) an anonymous account id (Firebase Authentication user id), (2) the optional display name, (3) game data: the cloud save and the move list and score of daily games. If the player saves the profile, the sign-in provider (Apple or Google) is stored; the email address and real name are not stored. Standard server logs (IP address, time, route) are kept by the host. Offline play collects nothing and the offline save stays on the device |
| Data shared | Not sold and not shared for advertising or analytics. Google (Firebase Authentication) and Apple or Google (sign-in) process the sign-in as service providers |
| Data security | Encrypted in transit (HTTPS). The account id and the offline save are stored in the app's private storage on the device |
| Data deletion | In-app: Settings, Account, "Delete account" removes the display name, cloud save and daily results and deletes a guest sign-in from Firebase. A linked Apple or Google sign-in is kept because it is shared with other W3 Dev games; the support address removes it on request. Without the app, email support and the data is deleted within 30 days |
| Play Console data safety form | Collects data: yes. Types: "User IDs" (account id), "Other user-generated content" (display name), "Game activity / in-app actions" (cloud save, daily moves and score). Purpose for all: App functionality (and Account management for the id). Shared with third parties: no (service providers only). Optional: yes, every online feature is optional and the game works offline. Encrypted in transit: yes. Deletion request: yes, in-app and by email |
| App Store privacy labels | Data linked to the user (not used for tracking): Identifiers > User ID (account id), User Content > Other User Content (display name), User Content > Gameplay Content (cloud save, daily moves and score). All for App Functionality. Tracking: none. Third-party advertising: none. Matches `ios/App/App/PrivacyInfo.xcprivacy` |
| Network access | Used only for the optional online features: HTTPS requests to the game server and Firebase Authentication. Offline play makes no network request |
| Permissions | `android.permission.INTERNET` (the app manifest) and `android.permission.VIBRATE` (added by the haptics plugin; both are normal permissions with no prompt). Nothing else is requested (no location, camera, microphone, contacts or photos) |
| Sign in with Apple | Offered alongside Google because third-party sign-in is offered (guideline 4.8); the entitlement `com.apple.developer.applesignin` is in `ios/App/App/App.entitlements`. Account deletion is in the app (guideline 5.1.1(v)) |
| Export compliance | `ITSAppUsesNonExemptEncryption` is false (HTTPS only) |
| Target audience | Everyone, but not designed for children: do not enrol in Google Play Families or the Apple Kids category |
| Account creation | No account screen is required. Firebase creates an anonymous guest user on first online use; saving the profile with Apple or Google is optional |

## Graphics checklist

| Asset | Source | Spec |
|---|---|---|
| App icon 1024 | `apps-games/drop-fuse/resources/icon.png` (opaque; also `ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png`) | opaque square PNG, no text: a glossy violet glass tile fusing with a smaller tile in an ember burst |
| Adaptive icon (Android) | `resources/icon-foreground.png` on `resources/icon-background.png` (flat `#1F1236`) | 108 dp, subject inside the 66 percent safe zone |
| Feature graphic 1024 x 500 | `apps-games/drop-fuse/resources/store/feature-graphic.png` (WebP beside it) | landscape, no text in the art |
| Splash | `resources/splash.png` and `resources/splash-dark.png`, generated into both platforms by `bun run brand:assets` | 2732 x 2732 |
| Phone screenshots | owner capture after QA; reference web shots (390 x 844) in `.agents/resources/2026-12-13/merge-games/drop-fuse/G5/390/` | portrait, 1080 x 1920 or larger, suggested: Home, Game mid-chain, Daily Drop, Statistics, Settings |
