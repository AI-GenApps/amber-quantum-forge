# Hex Hive — store listing answer bank (final copy, epic 29 milestone G6)

Answers for App Store Connect and Google Play Console. The copy was checked against the shipped code in G6: the counts (19 cells,
six directions, 14 tiers, the Queen at tier 10, three undos) and the privacy answers are asserted by
`apps-games/hex-hive/test/release/storeListing.test.ts`, which reads the fenced `text` blocks below (each block is headed by its field name).
Edit the copy here, never only in a console. No store submission, no App Store Connect app record and no Firebase project exist yet:
nothing is uploaded in build mode (owner decision O8, 2026-12-13), see `open-questions.md` Q1, Q4 and Q13.

Every mode works offline. The online features (guest sign-in, optional Apple or Google linking, cloud save, the daily leaderboard and account deletion)
only appear when the build has its Firebase and API configuration, and they never block play. No ads, no in-app purchases, no analytics, no tracking.

## Identity

| Field | Answer |
|---|---|
| App name (30 max) | **Hex Hive** (8). Working name, single source of truth `apps-games/hex-hive/src/brand.ts`; the owner confirms it at the approval gate |
| Name candidates | 1. **Hex Hive** (working name), 2. **Queen's Comb**, 3. **Sixfold Comb** (reserve from G1: Waxwing Hive). All are original and none copies a known game, but no trademark or store search has been run (`open-questions.md` Q1). A rename only needs `brand.ts`, `capacitor.config.ts` `appName`, `ios/App/App/Info.plist` `CFBundleDisplayName`, `android/app/src/main/res/values/strings.xml` and the name in `apps/web/app/arcade/games.ts` |
| Package / bundle id | `app.w3dev.hexhive` |
| Apple team | `54GU9HH6YU` |
| Version / build | 1.0.0 (1) on iOS (`MARKETING_VERSION`, `CURRENT_PROJECT_VERSION`), versionName 1.0.0 / versionCode 1 on Android |
| Developer name / account | W3 Dev Private Limited (human, at submission) |
| Default language | English (United States) |
| App or game | Game |
| Free or paid | Free (no ads, no IAP) |
| Contact email | support@games.w3dev.app |
| Privacy policy URL | `/arcade/hex-hive/privacy` on the games backend host (full URL `https://mobile-games-backend.vercel.app/arcade/hex-hive/privacy`); source text `docs-public/legal/arcade-privacy-policy.md` |
| Support URL | `/arcade/hex-hive/support` on the same host (full URL `https://mobile-games-backend.vercel.app/arcade/hex-hive/support`) |
| Marketing URL | None |

## Category

**App Store: primary Games, subgenre Puzzle, secondary Board.** **Play: Games > Puzzle.** Justification: a swipe-and-merge number puzzle on a hexagonal board.

## Short description (Play, 80 max)

```text
short-description
Swipe six ways on a honeycomb, merge to the Queen and play the daily hive.
```

## Subtitle (App Store, 30 max)

```text
subtitle
Merge the honeycomb, six ways
```

## Long description (Play and App Store, 4000 max)

```text
long-description
Hex Hive is a calm swipe-and-merge puzzle on a honeycomb. Nineteen hexagonal cells, six directions to slide, and a hive of tiles that grows from a speck of pollen to a golden hive. No ads, no sign-up: you can play the whole game offline.

How it plays. Swipe and every tile slides as far as it can toward that edge of the honeycomb. Two equal tiles that meet merge into one tile of the next tier, once per move, and one new tile appears after every move. Because the board has six sides, the swipe is bucketed into six sectors of 60 degrees: aim at a corner or an edge and the hive slides that way. Plan a line of three and the merged tile lands in front.

Fourteen tiers to grow. Pollen, nectar, wax, honey, comb, larva, worker, drone, royal jelly, the Queen, swarm, hive, apiary and the golden hive. Make the Queen to win the hive, then keep playing for a higher score. The game ends when no swipe can slide or merge anything.

The daily hive. Every day has one shared board for everyone. Play it once, build a streak, and see how your score compares on the daily leaderboard. Scores are checked on our server by replaying your moves, so the board is fair.

Three undos. Misjudged a swipe? Take back up to three moves in every game. The undo restores the exact board, so the same swipe gives the same new tile.

Pick up and go. Start with the three-step guide, or open How to play any time. Your game in progress is saved when you leave and waits for you. Your stats keep your best score, your highest tile, your total moves and the number of Queens you made.

Made to be comfortable. A warm honeycomb look with illustrated art, soft synthesised sounds, haptic feedback, a colour-blind palette that never relies on hue alone, a high-contrast mode, reduced-motion support, screen reader announcements and optional on-screen direction buttons. On a keyboard use Q, W, E, A, S and D.

Optional account. Play as an anonymous guest and, if you like, save your profile with Apple or Google to keep your progress on another device. You can delete your online account and data from Settings.

Your privacy. Offline play never touches the internet. The optional online features send only an anonymous account id, an optional display name and your game data (saved progress and the moves and score of your daily games) to our server. Hex Hive has no ads and no tracking.
```

## Keywords (App Store, 100 max)

```text
keywords
merge,puzzle,hexagon,honeycomb,swipe,tiles,brain,daily puzzle,offline,casual,relaxing,logic
```

## Promotional text (App Store, 170 max)

```text
promo
Swipe six ways on a honeycomb, merge tiles up to the Queen and take on the shared daily hive. Play offline, no ads, no sign-up. Three undos and a colour-blind palette.
```

## What's new (4000 max)

```text
whats-new
First release: the classic hive on a nineteen-cell honeycomb, the daily hive with a leaderboard, three undos, cloud save with optional Apple or Google sign-in, and account deletion.
```

## Content rating and data safety

| Question | Answer |
|---|---|
| Violence, sexual content, language, gambling, drugs | None. Abstract puzzle game |
| User-generated content, chat, online interaction | The daily leaderboard shows other players' display name, score, highest tile and move count. There is no chat, no free-text messaging, no images and no voice. A display name is the only user-written text and is optional (up to 24 letters, digits, spaces or simple punctuation; the app has no name editor in v1, so the board shows the server default "Player" and four digits, `open-questions.md` Q11). IARC: "users can interact" no beyond the leaderboard, "share location" no, "digital purchases" no |
| Ads, in-app purchases | None |
| Data collected | Only when the online features are used: (1) an account id (the Firebase Authentication user id, anonymous until the player saves the profile), (2) the sign-in provider (guest, Apple or Google) after the player saves the profile, (3) an optional display name, (4) game data: cloud save (best score, highest tile, games played, daily streak and the game in progress) and the moves and server-computed score of finished daily games. Standard server logs (IP address, time, route) are kept by the host. Offline play collects nothing and the offline save stays on the device. Email address and real name are never requested or stored by the game |
| Data shared | Not sold and not shared for advertising or analytics. Google (Firebase Authentication) processes the guest sign-in and Apple or Google process a sign-in the player chooses, each as a service provider |
| Data security | Encrypted in transit (HTTPS). The account id and the offline save are stored on the device |
| Data deletion | In the app: Settings > Account > Delete account removes the display name, cloud save and daily results of this game and the guest sign-in, with an optional wipe of the progress on the device. Without the app: email support@games.w3dev.app (30 days). Described on `/arcade/hex-hive/privacy` |
| Play Console data safety form | Collects data: yes. Types: "User IDs" (account id), "Other user-generated content / name" (display name), "Game activity / in-app actions" (cloud save, daily moves and score). Purpose for all: App functionality (and Account management for the id). Shared with third parties: no (Firebase is a service provider). Optional: yes, every collection is tied to features that can be skipped, and offline play works without them. Encrypted in transit: yes. Deletion request: in-app and by email as above |
| App Store privacy labels | Data linked to the user (not used for tracking): Identifiers > User ID, User Content > Other User Content (display name), Usage Data > Product Interaction (daily moves and score), Other Data > Gameplay Content (cloud save). All for App Functionality. Tracking: none. Third-party advertising: none. Matches `ios/App/App/PrivacyInfo.xcprivacy` (tracking false, UserDefaults reason CA92.1 for the local save) |
| Network access | Used only by the optional online features: HTTPS to the game server and Firebase Authentication, and the system Apple or Google sign-in sheet. All art, sounds and fonts ship inside the app |
| Permissions | `android.permission.INTERNET` only. iOS: Sign in with Apple capability, no usage descriptions (no camera, microphone, location, photos or contacts) |
| Export compliance | `ITSAppUsesNonExemptEncryption` is false (standard HTTPS only) |
| Age rating questionnaire (App Store) | Cartoon or fantasy violence none, realistic violence none, sexual content or nudity none, profanity or crude humour none, horror or fear themes none, medical or treatment information none, alcohol, tobacco or drugs none, gambling none (no simulated gambling, no loot boxes), contests none, unrestricted web access no. Result: 4+. Google IARC: Everyone |
| Target audience | Everyone, but not designed for children: do not enrol in Google Play Families or the Apple Kids category |
| Account creation | Guest by default. Apple or Google sign-in is optional and only links the guest profile. In-app account deletion exists (App Store guideline 5.1.1(v)) |
| Sign in with Apple | Offered next to Google as required when a third-party login exists; the entitlement `com.apple.developer.applesignin` is in `ios/App/App/App.entitlements` |
| Privacy policy URL | `/arcade/hex-hive/privacy` (see Identity) |

## Graphics checklist

| Asset | Source | Spec |
|---|---|---|
| App icon 1024 | `apps-games/hex-hive/resources/icon.png`; the iOS and Android sets are generated from it with `bun run brand:assets` | opaque square PNG, amber honey-glass hexagon, no text |
| Adaptive icon (Android) | `resources/icon-foreground.png` on `resources/icon-background.png` (solid #2B1A06) | foreground transparent PNG |
| Feature graphic 1024 x 500 | `apps-games/hex-hive/resources/feature-graphic.png` (WebP master beside it) | landscape, no text in the art |
| Splash | `resources/splash.png` (light) and `resources/splash-dark.png` | 2732 x 2732 |
| Phone screenshots | owner capture after QA; reference shots (web, 390 x 844) in `.agents/resources/2026-12-13/merge-games/hex-hive/G5/` | portrait, 6.7 inch (1290 x 2796) and 6.5 inch for the App Store, 1080 x 1920 or larger for Play. Five suggested: Home, the board mid-game, the Queen win sheet, the Daily hive, Stats |
| iPad screenshots | owner capture (the target is universal like chess, `TARGETED_DEVICE_FAMILY` 1,2, portrait only) | 13 inch iPad, portrait. Drop the iPad family in `ios/App/project.yml` if the owner does not want to capture them |
