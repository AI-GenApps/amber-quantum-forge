# Merge Trails — store listing answer bank (final copy, epic 29 milestone G6)

Answers for App Store Connect and Google Play Console. The copy was checked against the shipped code in G6: counts, names and
claims are asserted by `apps-games/merge-trails/test/release/storeListing.test.ts`, which reads the fenced `text` blocks
below (each block is headed by its field name). Edit the copy here, never only in a console.
No store submission or upload happens in build mode (owner decision 2026-12-13): this file exists so a later submission is a
copy-paste job. Limits: App Store name 30, subtitle 30, keywords 100, promo 170; Play short description 80, full description 4000.

The whole game (40 levels, endless, daily board) is playable offline. Online features are optional: an anonymous guest sign-in,
optional Apple or Google linking, cloud save, the daily leaderboard and in-app account deletion. No ads, no in-app purchases,
no analytics.

## Name candidates

The working name lives only in `apps-games/merge-trails/src/brand.ts`. No trademark search was possible offline: the owner
checks each name against the App Store and Google Play before choosing (`open-questions.md` Q1). The icon, splash and key art
contain no text, so a rename needs no art change.

| # | Store name | Length | Notes |
|---|---|---|---|
| 1 | **Merge Trails** (working name) | 12 | Describes the trail of forty levels; used everywhere until the owner confirms another |
| 2 | **Cairnfall** | 9 | A cairn is a stack of trail stones, and tiles fall into place; short, distinctive |
| 3 | **Frostpath Puzzles** | 16 | Names the ice theme and the path through the levels |

## Identity

| Field | Answer |
|---|---|
| App name (30 max) | **Merge Trails** (12). Equals `GAME_TITLE` in `brand.ts` and `appName` in `capacitor.config.ts` |
| Package / bundle id | `app.w3dev.mergetrails` (iOS bundle id and Android applicationId). Team `54GU9HH6YU` |
| Version / build | 1.0.0 (1) on both platforms |
| Developer name / account | W3 Dev Private Limited (human, at submission) |
| Default language | English (United States) |
| App or game | Game |
| Free or paid | Free (no ads, no IAP) |
| Contact email / website | Support address shown on the support page (human confirms at submission) |
| Privacy policy URL | `/arcade/merge-trails/privacy` on the W3 Dev web host (page in `apps/web/app/arcade/[game]/privacy`; same text as `docs-public/legal/arcade-privacy-policy.md`) |
| Support URL | `/arcade/merge-trails/support` on the W3 Dev web host (page in `apps/web/app/arcade/[game]/support`) |

## Category

**App Store:** primary Games, subgenre Puzzle, secondary Board. **Google Play:** Games > Puzzle. Justification: a level-based
sliding-merge puzzle campaign.

## Short description (Play, 80 max)

```text
short-description
Slide and merge through 40 puzzles of ice, stone and locks, plus a daily trail.
```

## Subtitle (App Store, 30 max)

```text
subtitle
Slide, merge, melt the ice
```

## Long description (Play and App Store, 4000 max)

```text
long-description
Merge Trails is a calm sliding-merge puzzle campaign. Swipe to slide every tile at once; when two equal tiles meet they merge into the next tier. Forty handmade levels take you from a mossy trailhead to a frozen summit, and every level has a goal you can reach in more than one way.

40 handmade levels in five chapters. Trailhead, Frostline, Keyhole Pass, Stone Meadows and Summit Ridge, eight levels each, on 4x4 and 5x5 boards. Every level is solvable and every level has three stars to earn: the fewer moves you use, the more stars you win. Clear a level to open the next.

Ice, stones and locks. Ice cracks and melts when a merge happens next to it. Stones never move and split the board into lanes. Locks open only when a key tile slides into them. Goals change from level to level: reach a tier, clear every piece of ice, or reach a score within a move limit.

Twelve tiers. Merge up a ladder of twelve tiers, each with its own colour and a small trail-marker emblem. A colour-blind palette, a high-contrast mode and screen reader announcements are built in.

Endless mode. Play an open 4x4 or 5x5 board with no goal and no obstacles, and chase your best score and highest tier. Take back a few moves when you slip.

Daily Trail. A new 5x5 board with stones, ice, a lock and a key every day, the same for every player. You get one attempt a day, build a streak, and your finished result can go on the daily leaderboard. The server replays your moves to check the score, so the board is fair.

Made for focus. Soft synthesised sounds, optional haptics, reduce-motion support, large touch targets and a layout that fits a phone in one hand. Your progress is saved on your device and resumes where you left it.

Optional sign-in. Save your progress to the cloud with Sign in with Apple or Google, pick it up on another device and appear on the daily leaderboard with a display name you choose. You can delete your online data inside the app at any time.

No ads. No in-app purchases. No tracking. Offline play never touches the internet. Online features send only an anonymous account id, your optional display name, your saved progress and the moves of your daily games.
```

## Keywords (App Store, 100 max)

```text
keywords
merge puzzle,sliding puzzle,swipe,tiles,brain teaser,ice,levels,daily puzzle,offline,logic,endless
```

## Promotional text (App Store, 170 max)

```text
promo
Slide and merge your way through 40 handmade levels of ice, stone and locks, then take on a fresh Daily Trail. No ads, play offline, sign in only if you want cloud save.
```

## What's new (4000 max)

```text
whats-new
First release: 40 handmade levels, endless 4x4 and 5x5, the Daily Trail with a leaderboard, optional sign-in with Apple or Google and cloud save.
```

## Content rating and data safety

| Question | Answer |
|---|---|
| Violence, sexual content, language, gambling, drugs | None. Abstract puzzle game |
| User-generated content, chat, online interaction | No chat, messages, images or voice. The only user-written text is the optional display name (up to 24 letters, digits, spaces or simple punctuation), shown to other players on the daily leaderboard next to the score. Players cannot contact each other. IARC: "users can interact" no, "shares location" no, "digital purchases" no |
| Ads, in-app purchases | None |
| Analytics, tracking | None. No advertising id is read, nothing is sent for analytics |
| Data collected | Only when the player uses online features: (1) an account id created by Firebase Authentication (anonymous guest, then Apple or Google when linked) and which provider was used, (2) the optional display name, (3) game data: the cloud save (levels, stars, best scores, streak) and the moves, score and date of finished daily games. Standard server logs (IP address, time, route) are kept by the host. Offline play collects nothing and the offline save stays on the device. Email address and real name are not requested and not stored |
| Data shared | Not sold and not shared for advertising or analytics. Google (Firebase Authentication) processes the guest and linked sign-in as a service provider; Apple and Google process sign-in under their own policies |
| Data security | Encrypted in transit (HTTPS). The account id and the offline save are stored in the app's private storage on the device |
| Data deletion | In-app: Settings > Account > Delete account removes the display name, cloud save and daily results for this game and removes a guest sign-in from Firebase right away. Email request path is on the support page |
| Play Console data safety form | Collects data: yes (only with online features). Types: "User IDs" (account id), "Other user-generated content / name" (display name), "Game activity / in-app actions" (cloud save, daily moves and score). Purpose for all: App functionality (and Account management for the id). Shared with third parties: no (Firebase is a service provider). Optional: yes, the game works fully without them. Encrypted in transit: yes. Deletion request: yes, in app and on the support page |
| App Store privacy labels | Data linked to the user (not used for tracking): Identifiers > User ID (account id), User Content > Other User Content (display name), User Content > Gameplay Content (cloud save, daily moves and score). All for App Functionality. Data used to track you: none. Third-party advertising: none. Matches `ios/App/App/PrivacyInfo.xcprivacy` |
| Network access | Online features only: HTTPS requests to the W3 Dev game server and Firebase Authentication. Offline play and the settings screens make no network request. Without the build-time online configuration the online UI is not shown at all |
| Permissions | iOS: none requested (Sign in with Apple entitlement only). Android: `android.permission.INTERNET` only |
| Apple age rating questionnaire | All content questions "None"; unrestricted web access no; gambling no; user-generated content no (display name only). Result 4+ |
| Target audience | Everyone, but not designed for children: do not enrol in Google Play Families or the Apple Kids category. Suggested rating: Google IARC "Everyone", Apple 4+ |
| Account creation | No account is required. The first online use creates an anonymous guest; Sign in with Apple and Sign in with Google are offered as optional linking. Account deletion is in the app |
| Encryption export | `ITSAppUsesNonExemptEncryption` is false (HTTPS only, no custom cryptography) |

## Graphics checklist

| Asset | Source | Spec |
|---|---|---|
| App icon 1024 | `apps-games/merge-trails/resources/icon.png`; iOS set generated by `bun run brand:assets` into `ios/App/App/Assets.xcassets/AppIcon.appiconset` (flattened, no alpha) | opaque square PNG, no text |
| Android adaptive icon | `resources/icon-foreground.png` on `resources/icon-background.png` (flat #12281E); mipmaps generated by `bun run brand:assets` | foreground inside the safe zone |
| Splash light and dark | `resources/splash.png`, `resources/splash-dark.png` (2732x2732); iOS imageset and Android drawables generated by `bun run brand:assets` | no text |
| Feature graphic 1024 x 500 | `resources/feature-graphic.png` | landscape, no text in the art |
| Phone screenshots | owner capture on a real build after the approval gate (reference shots: `.agents/resources/2026-12-13/merge-games/merge-trails/G5/390/`) | portrait, 1290 x 2796 or larger; five suggested: Home, a level with ice, a lock-and-key level, Endless, Daily with leaderboard |
