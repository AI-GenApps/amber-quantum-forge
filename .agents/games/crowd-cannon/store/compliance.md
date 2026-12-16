# Glimmerhorn store compliance answers (milestone R3)

Ready-to-enter answers, in the order each console asks. They are the final form of the drafts in `../release-native.md` ("Drafted store answers") and
match what the code does (checked there). Developer and publisher: **ZyberStudio**. The app is free, has no ads, no in-app purchases, no analytics and no
crash reporting; Android requests only `INTERNET`; iOS declares `ITSAppUsesNonExemptEncryption = false` and a privacy manifest with no tracking.

The only data the apps ever send is optional and only after the player turns on cloud save or signs in (offline play sends nothing):

- Firebase anonymous sign-in (a Firebase user id), optionally linked to Apple or Google.
- The cloud save (coins, gems, stars, best scores, upgrades, buildings, champions, skins, daily streak, settings) and the daily run (date, recorded controls,
  server-computed score).
- After an Apple or Google sign-in only: the email (or Apple relay address), name and profile picture link from the Firebase token, kept in the platform account
  row.
- The public leaderboard shows rank, a display name and a score; no screen lets the player type a name, so everyone shows as "Player".

URLs: privacy `https://mobile-games-backend.vercel.app/glimmerhorn/privacy`, support `.../glimmerhorn/support`, account deletion `.../glimmerhorn/delete-account`.

---

## 1. Google Play Console

### 1.1 App content > Privacy policy
Enter `https://mobile-games-backend.vercel.app/glimmerhorn/privacy`.

### 1.2 App content > App access
"All or some functionality in my app is restricted"? Choose **No, all functionality is available without special access** (every level, upgrade and the
daily challenge work as a guest; sign-in is optional).

### 1.3 App content > Ads
"Does your app contain ads?" **No.**

### 1.4 App content > Content rating (IARC questionnaire)
1. Email address: the contact email (open question in `listing.md`). Category: **Game**.
2. Violence: "Does the app contain violence?" **Yes, mild cartoon/fantasy violence only**. Details: cartoon creatures called Murk are defeated by glowing lantern sprites; no blood, no gore, no humans, no realistic weapons. If asked to grade it: fantasy violence, not against realistic human characters, not graphic.
3. Sexuality and nudity: **No.**
4. Language (profanity or crude humour): **No.**
5. Controlled substances (drugs, alcohol, tobacco): **No.**
6. Gambling and simulated gambling: **No** (coins and gems are earned by playing, never bought, and there are no paid or random rewards).
7. Users can interact or exchange content: **No** (the leaderboard shows rank, a name that is always "Player", and a score; there is no chat or free text).
8. Shares the user's physical location with other users: **No.**
9. Allows digital purchases: **No.**
10. Unrestricted internet access (web browser inside the app): **No.**
11. Expected result, to be confirmed on submit: **PEGI 7, ESRB Everyone 10+ (fantasy violence), USK 6, IARC Generic 7+, ClassInd 10**. If the questionnaire gives a higher result, re-check answer 2.

### 1.5 App content > Target audience and content
- Target age groups: select **13-15, 16-17 and 18 and over** only. Do not select any group under 13.
- "Does your app appeal to children?" **No.** (The game is not designed for children, so the Families policy does not apply.)
- Store listing is not child-directed; no ads, so no ad-SDK child rules.

### 1.6 App content > Data safety
Answer each console question as below.

**Data collection and security**
1. "Does your app collect or share any of the required user data types?" **Yes** (all of it is optional: nothing is collected unless the player turns on cloud save or signs in).
2. "Is all of the user data collected by your app encrypted in transit?" **Yes** (HTTPS only).
3. "Do you provide a way for users to request that their data is deleted?" **Yes.** Delete-account link: `https://mobile-games-backend.vercel.app/glimmerhorn/delete-account`. In the app: Settings, Account, Delete account.
4. "Does your app let users create an account?" (App content > Data safety > Account creation) **Yes**, with Firebase anonymous guest, Apple or Google sign-in; account deletion URL as above.
5. Independent security review: **No.** Committed to the Play Families Policy: **No.**

**Data types** (tick only these; leave everything else unticked)

| Category | Type | Collected | Shared | Optional | Purposes |
|---|---|---|---|---|---|
| Personal info | Email address (Google sign-in) | Yes | No | Yes | App functionality, Account management |
| Personal info | Name (only if Google sends one) | Yes | No | Yes | App functionality, Account management |
| Personal info | User IDs (Firebase uid) | Yes | No | Yes | App functionality, Account management |
| Personal info | Other info (profile picture link, if Google sends one) | Yes | No | Yes | App functionality, Account management |
| App activity | Other user-generated content or Other actions (cloud save and daily scores) | Yes | No | Yes | App functionality |

Not collected (answer "No" by leaving unticked): approximate or precise location, financial info, health and fitness, messages, photos and videos, audio, files and docs, calendar, contacts, web browsing, app info and performance (crash logs, diagnostics), **device or other IDs** (no advertising id is read; the manifest has no `AD_ID` permission), search history, installed apps.

**Sharing:** answer **No** for every type. Firebase Authentication and Vercel only host and process the data for ZyberStudio as service providers, which Play does not count as sharing.

### 1.7 App content > Advertising ID
"Does your app use advertising ID?" **No.** (No ads or analytics SDK; confirm the merged manifest has no `com.google.android.gms.permission.AD_ID` in the first pre-launch report.)

### 1.8 App content > the remaining declarations
Government app: **No**. Financial features: **No**. Health apps: **No**. News app: **No**. COVID-19 contact tracing and status: **No**.

### 1.9 Store settings
Category: Game > Casual. Tags: Arcade, Tower defense, Casual, Strategy, Single player. Contact: email, website `https://mobile-games-backend.vercel.app/glimmerhorn`. Free app; "Contains ads: No". Developer name ZyberStudio (W3 Dev organisation account). Play App Signing on; after the first upload add the **Play app signing SHA-1 and SHA-256** to the Firebase Android app, or Google sign-in fails in the store build.

---

## 2. Apple App Store Connect

### 2.1 App Privacy (App Store Connect > App Privacy > Get Started)
1. "Do you or your third-party partners collect data from this app?" **Yes, we collect data from this app.**
2. Tick these data types, and only these:
   - **Contact Info > Email Address**
   - **Contact Info > Name**
   - **Identifiers > User ID**
   - **User Content > Gameplay Content**
   - **User Content > Other User Content**
3. For **each** of the five types, the follow-up screens are identical:
   - "How is this data used?" tick **App Functionality** only (not Analytics, Product Personalisation, Third-Party Advertising, Developer's Advertising or Other).
   - "Is this data linked to the user's identity?" **Yes, linked to the user** (it is tied to the Firebase account).
   - "Do you or your third-party partners use this data for tracking purposes?" **No.**
4. Everything else (Health and Fitness, Financial Info, Location, Sensitive Info, Contacts, Browsing History, Search History, Identifiers > Device ID, Purchases, Usage Data, Diagnostics, Photos or Videos, Audio, Other Data) stays **Data Not Collected**.
5. Result shown on the product page: "Data Linked to You: Contact Info, Identifiers, User Content". **Data Used to Track You: none.**
6. Privacy Policy URL: `https://mobile-games-backend.vercel.app/glimmerhorn/privacy`. Privacy choices URL: leave empty.

This matches the committed privacy manifest (`apps-games/crowd-cannon/ios/App/App/PrivacyInfo.xcprivacy`: tracking false, no tracking domains, the same five linked types for App Functionality, required-reason API UserDefaults `CA92.1`).

### 2.2 Age Rating (App Information > Age Rating > Edit)
New questionnaire. Answers:
- **In-App Controls:** Parental Controls **No**; Age Assurance **No**.
- **Capabilities:** Unrestricted Web Access **No**; User-Generated Content **No**; Messaging and Chat **No**; Advertising **No**.
- **Medical or Wellness:** Medical or Treatment Information **None**; Health or Wellness Topics **No**.
- **Sexual Content or Nudity:** Mature or Suggestive Themes **None**; Sexual or Nudity (cartoon, realistic, graphic) **None**.
- **Violence:** **Cartoon or Fantasy Violence: Infrequent or Mild.** Realistic Violence **None**. Prolonged Graphic or Sadistic Realistic Violence **None**. Guns or Other Weapons **None**.
- **Horror or Fear Themes:** **None.**
- **Mature Themes:** Profanity or Crude Humor **None**; Alcohol, Tobacco or Drug Use or References **None**.
- **Chance-Based Activities:** Gambling **None**; Simulated Gambling **None**; Contests **None**; Loot Boxes **No**.
- **Expected result: 9+.** Do not set a regional override.

### 2.3 App Information
- Category: Primary **Games > Action**, secondary **Games > Casual**. (In App Store Connect the Games category has subcategory fields; pick Action and Casual.)
- Content Rights: "Does your app contain, show or access third-party content?" **No.**
- Platforms: **iPhone only** (`TARGETED_DEVICE_FAMILY 1`); no iPad screenshots.
- Price: Free (Tier 0). In-App Purchases: none. Subscriptions: none.
- "Made for Kids" / Kids category: **No.**
- Advertising Identifier (IDFA) question on submission: **No, this app does not use the Advertising Identifier.**
- Digital Services Act (EU) trader status: the owner declares ZyberStudio as a trader (or non-trader) with its address and email; this is an account-level form, not part of the build.

### 2.4 Export compliance (Encryption)
- `ITSAppUsesNonExemptEncryption = false` is set in `Info.plist` (committed), so the build upload shows no encryption prompt.
- If App Store Connect still asks on the build: "Is your app designed to use cryptography or does it contain or incorporate cryptography?" **Yes**, "Does your app qualify for any of the exemptions provided in Category 5, Part 2 of the U.S. Export Administration Regulations?" **Yes**, because the only cryptography is standard HTTPS/TLS through the system networking stack and Firebase's own SDK (no proprietary or non-standard encryption). "Does your app use encryption beyond what is exempt?" **No.** No annual self-classification report is needed for this case; no French encryption declaration is needed.

### 2.5 App Review information
- Sign-in required? **No.** All gameplay works as a guest; the account is optional. No demo account.
- Notes for the reviewer: "Everything is playable offline without an account. Settings > Account is optional: it signs in with Apple or Google to sync progress and the daily leaderboard. Delete account is in Settings > Account > Delete account (guideline 5.1.1(v)). Sign in with Apple is offered next to Google (guideline 4.8). The game has no ads and no in-app purchases."
- Contact: owner name, phone and email (account-level).

### 2.6 Version information
Support URL `.../glimmerhorn/support`, Marketing URL `.../glimmerhorn`, copyright `2026 ZyberStudio`. Text fields are in `listing.md`.

---

## 3. CrazyGames, itch.io and YouTube Playables (portal builds)

- The portal ZIPs are offline only: no network request except the portal SDK, no sign-in, no ads, no leaderboard, no purchases, no analytics (verified by the Playwright run in `../release-portals.md`).
- CrazyGames: Basic Launch (no ads in the build); turn "Progress Save" on (Data module); English only.
- itch.io: tick **Generative AI** for game assets and paste the disclosure from `listing.md`; classification "Games"; no age gate needed.
- YouTube Playables: certification content questionnaire is cartoon fantasy violence only, no chat, no external links, no purchases.
- Playgama is ON HOLD (synthesised SFX), so it has no answers here.

## 4. Open questions

1. The support mailbox in the privacy policy (`support@games.w3dev.app`) must receive mail before submission, because Play and Apple both show it and Apple tests the support URL.
2. The age-rating and target-audience answers follow the owner's decision (Apple 9+, Play 13+). If the IARC result is below PEGI 7 or ESRB Everyone, that is fine; do not lower the stated audience.
3. "Other User Content" on the Apple label covers the display name and the profile picture link. If the owner prefers to keep those out of the label, the account sheet would have to stop storing them first; as the code stands they are stored.
