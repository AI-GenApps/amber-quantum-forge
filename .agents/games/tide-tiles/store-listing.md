# Tide Tiles — store listing answer bank (final copy, epic 29 G6)

Answers for App Store Connect and Google Play Console. The copy was checked against the shipped code in G6: counts, names and
claims are asserted by `apps-games/tide-tiles/test/release/storeListing.test.ts`, which reads the fenced `text` blocks below
(each block is headed by its field name). Edit the copy here, never only in a console. No store submission, upload or
console record happens in build mode (owner decision 2026-12-13); this bank makes a later submission a copy-paste job.

Everything is playable offline. The online features (cloud save, daily leaderboard, account deletion) are optional and only
appear in builds that have the Firebase and API configuration. No ads, no in-app purchases, no analytics, no free-text chat.

## Name candidates (owner confirms at the approval gate, `open-questions.md` Q1)

All three are original and none copies a known game or brand. Trademark and store-name collision checks were not possible in
the build environment: run an App Store Connect name search and a Play Store search before confirming.

| # | Name | Length | Idea |
|---|---|---|---|
| 1 | **Tide Tiles** (working name, in `apps-games/tide-tiles/src/brand.ts`) | 10 | Says the twist: tiles and a tide |
| 2 | **Brinebound** | 10 | The sea closes in on your board |
| 3 | **Ebbline** | 7 | The line the water draws and withdraws |

If the owner picks another name: change `brand.ts` (single source of truth), `capacitor.config.ts` `appName`, `ios/App/App/Info.plist`
`CFBundleDisplayName`, Android `strings.xml`, `apps/web/app/arcade/games.ts`, and this file. The release test fails while
they disagree.

## Identity

| Field | Answer |
|---|---|
| App name (30 max) | **Tide Tiles** (10) |
| Package / bundle id | `app.w3dev.tidetiles` |
| Version / build | 1.0.0 (1), iOS `MARKETING_VERSION` 1.0.0 and `CURRENT_PROJECT_VERSION` 1, Android `versionName` 1.0.0 and `versionCode` 1 |
| Apple team | `54GU9HH6YU` (set in `ios/App/project.yml`; no App Store Connect record exists yet) |
| Developer name / account | W3 Dev Private Limited (human, at submission) |
| Default language | English (United States) |
| App or game | Game |
| Free or paid | Free (no ads, no IAP) |
| Contact email / website | Support address shown on the support page (human confirms at submission) |
| Privacy policy URL | Path `/arcade/tide-tiles/privacy` on the web app host (page: `apps/web/app/arcade/[game]/privacy`, text mirrored in `docs-public/legal/arcade-privacy-policy.md`) |
| Support URL | Path `/arcade/tide-tiles/support` on the web app host (page: `apps/web/app/arcade/[game]/support`) |
| Marketing URL | None |

## Category

**App Store:** primary Games, subgenres Puzzle and Strategy.
**Play:** Games > Puzzle.
Justification: a one-thumb swipe-and-merge puzzle with a rising-water twist.

## Short description (Play, 80 max)

```text
short-description
Slide and merge sea finds, and push back the rising tide. Daily board included.
```

## Subtitle (App Store, 30 max)

```text
subtitle
Merge puzzle, rising tide
```

## Long description (Play and App Store, 4000 max)

```text
long-description
Tide Tiles is a swipe-to-merge puzzle where the sea fights back. Slide pebbles, shells and corals across a 4 by 4 board, match two equal finds to make the next one up the ladder, and keep the water from taking your board.

Every 8 swipes the tide rises one row from the bottom, up to two rows. Whatever the water covers is frozen: those tiles cannot move or merge, and they block everything that slides into them. Build a scallop or better and the tide recedes one row and thaws the tiles it was holding. The game ends when there is no legal swipe left.

Fifteen finds to discover, from a single pebble to the legendary tide pearl: pebbles, spiral shell, clam, scallop, starfish, sand dollar, conch, nautilus, coral branch, pearl shell, anemone and wave crown on the way. Every swipe adds one new pebble, so plan your slides.

Daily Tide. Everyone gets the same sea each day, with one attempt and no undo. Your score is checked by replaying your swipes, so the daily leaderboard is fair. Keep a streak going and look back over your week.

Classic runs. Play as long as you can survive. Your run is saved when you leave and resumes where you stopped. Take back up to 3 swipes per run if you slip.

Made to be played anywhere. The whole game works offline, with no account and no network. Optional: sign in with Apple or Google to keep a cloud copy of your progress and to show up on the daily leaderboard from every device. You can delete your online account from inside the game.

Made for comfort. Soft synthesized sounds, haptic feedback, a colour-blind friendly tile set, a high-contrast mode, optional numbers on tiles, reduced-motion support, large touch targets and screen reader announcements for every swipe, merge and tide change. Swipe, use the arrow keys or WASD.

Your privacy. Offline play collects nothing. Online features send only an anonymous account id, your saved progress and your daily swipes to our server. Tide Tiles has no ads, no purchases and no tracking.
```

## Keywords (App Store, 100 max)

```text
keywords
merge,puzzle,swipe,sliding,tiles,tide,sea,daily,offline,relaxing,brain,strategy,shells
```

## Promotional text (App Store, 170 max)

```text
promo
Swipe to merge pebbles into shells and pearls while the tide rises. A new daily board, a leaderboard, undo, and full offline play. No ads, no purchases.
```

## What's new (4000 max)

```text
whats-new
First release: classic runs with the rising tide, the Daily Tide board with a leaderboard, optional Apple and Google sign-in with cloud save, and full offline play.
```

## Age rating and content questionnaire

| Question | Answer |
|---|---|
| Violence, sexual content, nudity, profanity, horror, drugs, alcohol, tobacco | None |
| Gambling, simulated gambling, loot boxes, contests | None |
| Medical or treatment information | None |
| Unrestricted web access | No (the game opens no web view of arbitrary pages) |
| User-generated content, chat, messaging | None. There is no text entry: the leaderboard shows server-assigned names ("Player" and four digits) |
| Users can interact | Only through the shared daily leaderboard (scores and assigned names). No messaging |
| Shares location | No |
| Digital purchases | No |
| Ads | None |
| Result | App Store 4+. Google IARC: Everyone |
| Kids category / Play Families | Not enrolled. The game is not designed for children |

## Privacy and data safety (matches the code: `apps-games/arcade-online`, `packages/api/src/games/arcade`)

| Question | Answer |
|---|---|
| Ads, in-app purchases | None. No analytics SDK. No tracking |
| Data collected | Only when the player uses the online features: (1) an account id (Firebase Authentication anonymous user id, kept when the player links Apple or Google), (2) the sign-in provider used (guest, Apple or Google), (3) game data: saved progress (best score, best find, games played, total swipes, daily scores, the unfinished run) and the swipes and score of each daily board. Standard server logs (IP address, time, route) are kept by the host. Offline play collects nothing and the offline save stays on the device |
| Data not collected | Name, email address (Apple and Google may pass it to Firebase; the game neither asks for it nor stores it in its own database), location, contacts, photos, microphone, camera, advertising id, device id |
| Display name | v1 has no name editor (decision D53); the leaderboard shows a server-assigned name made from the account id, so no user-written text exists |
| Data shared | Not sold and not shared for advertising or analytics. Google (Firebase Authentication) processes sign-in as a service provider; Apple and Google process Sign in with Apple and Google under their own policies |
| Data security | Encrypted in transit (HTTPS). The account id and the offline save are stored in the app's private storage on the device |
| Deletion | In-app: Settings > Account > Delete account (two confirmations, optional erase of this device). It removes the player profile, cloud save and daily results on the server and the guest sign-in. Email request path is on the support page (within 30 days) |
| Play Console data safety form | Collects data: yes. Types: "User IDs" (account id), "Game activity / In-app actions" (daily swipes and scores, saved progress). Purpose: App functionality. Shared with third parties: no (Firebase is a service provider). Optional: yes, every online feature is optional and the game is fully playable offline. Encrypted in transit: yes. Deletion request: yes, in the app and by email |
| App Store privacy labels | Data linked to the user, not used for tracking: Identifiers > User ID, and Other Data > Gameplay Content (progress, daily swipes and scores), all for App Functionality. Tracking: none. Third-party advertising: none. The same two types are declared in `ios/App/App/PrivacyInfo.xcprivacy` (`NSPrivacyTracking` false, UserDefaults reason CA92.1 for the Preferences plugin) |
| Network access | Used only for the optional online features: HTTPS requests to the game server and Firebase Authentication. Offline play makes no network request |
| Permissions | iOS: none requested (Sign in with Apple capability only). Android: `android.permission.INTERNET` only |
| Export compliance | `ITSAppUsesNonExemptEncryption` is false: the app uses only HTTPS through the operating system |
| Account creation | No account is required. An anonymous guest is created on first online use; linking Apple or Google is optional. Account deletion is in the app |
| Privacy policy URL | `/arcade/tide-tiles/privacy` |
| Support URL | `/arcade/tide-tiles/support` |

## Graphics checklist

| Asset | Source | Spec |
|---|---|---|
| App icon 1024 | `apps-games/tide-tiles/resources/icon.png` (generated art, Codex, round 2) | opaque square PNG; iOS AppIcon set generated by `bun run brand:assets` |
| Adaptive icon (Android) | `resources/icon-foreground.png`, `resources/icon-background.png` (solid `#0F4256`) | generated into `android/app/src/main/res/mipmap-*` |
| Splash, light and dark | `resources/splash.png`, `resources/splash-dark.png` | 2732 x 2732, generated at all densities then palette-compressed by `scripts/shrink-splash.ts` |
| Feature graphic 1024 x 500 | `resources/feature-graphic.png` | landscape, no text in the art |
| Key art | `resources/key-art.webp` | 1600 x 1000, used in the app and for store promo |
| Phone screenshots | Owner or QA capture after approval (reference shots: `.agents/resources/2026-12-13/merge-games/tide-tiles/G5/phone-390x844/`) | portrait, 6.7 inch (1290 x 2796) for the App Store, 1080 x 1920 or larger for Play; suggested five: Home, Game with one row under water, Merge celebration, Daily Tide with leaderboard, Settings |

## Submission checklist (human steps, none done in build mode)

1. Confirm the store name (`open-questions.md` Q1).
2. Create the App Store Connect app record for `app.w3dev.tidetiles` (`open-questions.md` Q13).
3. Create the Firebase iOS and Android apps, download `GoogleService-Info.plist` to `ios/App/App/` (gitignored) and `google-services.json` to `android/app/` (gitignored), and replace the `REPLACE_WITH_REVERSED_CLIENT_ID` URL scheme in `ios/App/App/Info.plist` (`open-questions.md` Q4).
4. Enable Sign in with Apple for the bundle id in the developer portal; the entitlement is already in `App.entitlements`.
5. Mode `testflight` only: archive, upload, then add testers.
