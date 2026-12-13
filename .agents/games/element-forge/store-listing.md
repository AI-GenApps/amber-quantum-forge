# Element Forge: store listing answer bank (final copy, epic 29 G6)

Answers for Google Play Console and App Store Connect. The copy was checked against the shipped code in G6: counts,
names and claims are asserted by `apps-games/element-forge/test/release/storeListing.test.ts`, which reads the fenced
`text` blocks below (each block is headed by its field name). Edit the copy here, never only in a console.
No store submission happens in build mode (owner decision 2026-12-13): no App Store Connect record, no Firebase project
and no TestFlight upload exist yet (`open-questions.md` Q1, Q4, Q10).

The whole game is playable offline. Online features (guest sign-in, optional Apple or Google linking, cloud save, the
daily leaderboard, account deletion) appear only when the build has Firebase and API configuration and are optional.
No ads, no in-app purchases, no analytics.

## Identity

| Field | Answer |
|---|---|
| App name (30 max) | **Element Forge** (13). Working name from `apps-games/element-forge/src/brand.ts`; the owner confirms the final name at the approval gate (candidates below) |
| Package / bundle id | `app.w3dev.elementforge` |
| Version / build | 1.0.0 (1) |
| Apple team | `54GU9HH6YU` (automatic signing) |
| Developer name / account | W3 Dev Private Limited (human, at submission) |
| Default language | English (United States) |
| App or game | Game |
| Free or paid | Free (no ads, no IAP) |
| Contact email / website | Support email from the legal pages (`apps/web/app/arcade/legal-page.tsx`); website TBD by the human at submission |
| Privacy policy URL | `/arcade/element-forge/privacy` (page of `apps/web/app/arcade/[game]`; the full URL is the web app host plus this path) |
| Support URL | `/arcade/element-forge/support` |
| Marketing URL | none |
| Copyright | 2026 W3 Dev Private Limited |

## Name candidates

All invented from the theme (forge, kiln, glass, ember). None is a name from an existing game. Trademark and store-search
collisions are NOT checked yet: the owner (or the submitting human) searches the App Store and Play before confirming.

| # | Name | Length | Note |
|---|---|---|---|
| 1 | **Element Forge** | 13 | Working name, used everywhere in the build (`brand.ts`, Capacitor `appName`, Info.plist display name, Android `app_name`) |
| 2 | **Glimmerforge** | 12 | One word; evokes the glowing gems |
| 3 | **Cinderglass** | 11 | Ember plus glass, the two halves of the art style |

Spare from G1: **Kiln & Crystal**. Changing the name means editing `brand.ts`, `capacitor.config.ts`, `ios/App/App/Info.plist`
(`CFBundleDisplayName`), Android `strings.xml` and the legal game table (`apps/web/app/arcade/games.ts`); the release
tests fail if they disagree.

## Category

**Play: Games > Puzzle.** App Store: primary Games, subgenre Puzzle, secondary Board. Justification: a one-thumb sliding merge puzzle with a
daily board.

## Short description (Play, 80 max)

```text
short-description
Slide and merge 12 materials from pebble to Forge Heart. Daily board, no ads.
```

## Subtitle (App Store, 30 max)

```text
subtitle
Merge pebbles into gems
```

## Long description (Play and App Store, 4000 max)

```text
long-description
Element Forge is a sliding merge puzzle about materials. Swipe the board and two matching tiles melt into the next material: pebbles become sand, sand becomes glass, glass becomes lenses and prisms, and the chain climbs through crystal, geode, sapphire, starglass, moonstone and sunstone to the Forge Heart, the ember at the centre of every forge. There are no numbers on the tiles, only 12 small illustrated objects.

How it plays. The board is 4 by 4. Swipe in any direction and every tile slides as far as it can; equal neighbours merge once per swipe and one new tile appears after every move. The run ends when no swipe changes the board. Forge a Forge Heart to win, then keep going for a higher score. Take back up to 3 moves in a classic game.

The catalyst. Every 25 moves a glowing catalyst tile appears. Merge any material with it and that material is upgraded one step at once. Spend it on your best tile, or keep it back for a tight board.

The collection book. Every material you forge for the first time is saved in your collection book, with a short story for each element. Fill all 12 entries and watch your statistics grow: best score, highest element, games played, merges and catalysts used.

Daily Forge. A new board every day, the same for everyone, with one attempt per day and no undo. Build a streak and, when you are online, compare your score on the daily leaderboard. The server replays your moves to check every result, so the board is fair.

Made for focus. Crisp illustrated tiles on a warm ember palette, soft sounds, haptic feedback, large touch targets, a high-contrast mode, a colour-blind friendly mode that prints the element name on each tile, screen reader announcements and reduced-motion support. It fits a phone in one hand and a big desktop screen alike. Your run is saved when you leave and resumes where you stopped.

Play offline, sign in only if you want to. The whole game works with no network. If you like, save your progress to the cloud and carry it to another device; sign in with Apple or Google to keep it safe. You can delete your online data from Settings at any time.

Your privacy. Offline play never touches the internet. Online features send only an anonymous account id, your saved progress and the moves and score of your daily games to our server. Element Forge has no ads, no purchases and no tracking.
```

## Keywords (App Store, 100 max)

```text
keywords
merge puzzle,sliding puzzle,swipe,match,tiles,gems,crystal,daily puzzle,brain,offline,relaxing,forge
```

## Promotional text (App Store, 170 max)

```text
promo
Swipe to merge pebbles into sand, glass, prisms and gems. Fill your collection book, forge the Forge Heart and beat today's daily board. No ads, play offline.
```

## What's new (4000 max)

```text
whats-new
First release: 12 materials from pebble to Forge Heart, the catalyst tile, the collection book, the Daily Forge with a leaderboard, optional sign-in with cloud save, and full offline play.
```

## Content rating and data safety

| Question | Answer |
|---|---|
| Violence, sexual content, language, gambling, drugs | None. Abstract merge puzzle |
| User-generated content, chat, online interaction | None. No chat, no free text, no images. The daily leaderboard shows a default "Player" label with four digits, a score, the best element and the number of moves. The app has no screen to type a display name (`open-questions.md` Q8). IARC: "users can interact" no, "share location" no, "digital purchases" no |
| Ads, in-app purchases | None |
| Data collected | Only when the player uses online features: (1) an account id (Firebase Authentication anonymous guest user id, or the id of the same user after optional Apple or Google linking), (2) game data: the cloud save (best score, best element, games played, collection book, catalysts used) and the moves and score of each daily game. Standard server logs (IP address, time, route) are kept by the host. Offline play collects nothing and the offline save stays on the device. The email Apple or Google reports on sign-in stays on the device and is never sent to our server |
| Data shared | Not sold and not shared for advertising or analytics. Google (Firebase Authentication) processes the guest sign-in and the optional Apple and Google linking as a service provider |
| Data security | Encrypted in transit (HTTPS). The account id and the offline save are stored in the app's private storage on the device |
| Play Console data safety form | Collects data: yes, only with the optional online features. Types: "User IDs" (account id), "Game activity / in-app actions" (cloud save, daily moves and score). Purpose for both: App functionality. Shared with third parties: no (Firebase is a service provider). Optional: yes, the game works fully without them. Encrypted in transit: yes. Users can request deletion: yes, in the app (Settings, Account and cloud save, Delete account), and by email |
| App Store privacy labels | Data linked to the user (not used for tracking): Identifiers > User ID; Gameplay Content > gameplay content (cloud save and daily moves and score). All for App Functionality. Tracking: none. Third-party advertising: none. No data type "Contact Info", "Usage Data", "Diagnostics" or "Other User Content" is collected. `ios/App/App/PrivacyInfo.xcprivacy` declares the same two types and the UserDefaults required-reason API (CA92.1) |
| Network access | Used only for the optional online features: HTTPS requests to the game server and to Firebase Authentication. Offline play makes no network request |
| Permissions | `android.permission.INTERNET` only. Nothing else is requested; no camera, microphone, location or contacts |
| Encryption export | `ITSAppUsesNonExemptEncryption` is false (HTTPS only) |
| Target audience | Everyone, but not designed for children: do not enrol in Google Play Families or the Apple Kids category. Suggested rating: Google IARC "Everyone", Apple 4+ |
| Account creation and deletion | No account screen is required: Firebase creates an anonymous guest on first online use and Sign in with Apple or Google is an optional upgrade (Sign in with Apple entitlement is in `App.entitlements`). In-app account deletion removes the display name, cloud save and daily results of this game and a guest sign-in (App Store guideline 5.1.1(v)) |
| Privacy policy URL | `/arcade/element-forge/privacy` |

## Graphics checklist

| Asset | Source | Spec |
|---|---|---|
| App icon 1024 | `apps-games/element-forge/resources/icon.png` (also in `ios/App/App/Assets.xcassets/AppIcon.appiconset`) | opaque square PNG, faceted crystal on an ember-orange tile |
| Feature graphic 1024 x 500 | `apps-games/element-forge/resources/store/feature-graphic.jpg` | landscape, no text in the art |
| Phone screenshots | owner capture after QA; reference shots: `.agents/resources/2026-12-13/merge-games/element-forge/G5/` | portrait, 1290 x 2796 or larger, five suggested: Home, Game, Collection book, Daily, Result |
