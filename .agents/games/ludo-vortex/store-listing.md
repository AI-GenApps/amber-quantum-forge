# Ludo Vortex — store listing answer bank

Answers for Google Play Console (now) and App Store Connect (later). Items marked
**TBD** must be decided/confirmed before submission; items marked **verify** depend on
current store rules (re-check at submission). Draft copy must stay truthful: don't
advertise online play or features that aren't live in the submitted build.

## Identity

| Field | Answer |
|---|---|
| App name (≤30) | Ludo Vortex |
| Package name | `app.w3dev.ludo` |
| Developer name / account | `w3akhilesh` (personal Play account; legal name Akhilesh, India) |
| Default language | English (United States) en-US, set in Play 2026-12-14 (en-GB removed). Hindi later? |
| App or game | Game |
| Category | Board |
| Free or paid | Free (contains in-app purchases) |
| Contact email | proakxira@gmail.com |
| Website | https://mobile-games-backend.vercel.app/ludo |
| Support URL | https://mobile-games-backend.vercel.app/ludo/support |
| Privacy policy URL | https://mobile-games-backend.vercel.app/ludo/privacy (hosted 2026-12-14) |
| Account deletion URL | https://mobile-games-backend.vercel.app/ludo/delete-account |

## Listing copy (drafts)

- **Short description (≤80):** `Roll, race and capture! Classic and Quick Ludo vs bots, friends and online.` (75 chars, the docs-internal text, as saved in Play 2026-12-14)
  (drop "online" until online is live).
- **Full description (≤4000):** outline — hook (Ludo, reimagined with vivid 3D-style art) ·
  modes (vs Computer with 3 bot levels, Pass N Play, Play with Friends, Online) · rules
  (Classic + Quick: one token home + one capture) · progression (levels, daily rewards,
  collectible dice/token/board themes) · fair play (server-verified dice online) · no
  forced ads (optional rewarded ads only) · offline play. Final drafted in `docs-internal/gaming/ludo-store-listing.md` (task 27).
- **App Store (later):** subtitle (≤30) `Classic & Quick Ludo Party`; keywords (≤100)
  `ludo,dice,board game,parchisi,pachisi,family,friends,multiplayer,classic,quick` — **verify**
  no competitor trademarks in keywords.

## Graphics

| Asset | Spec (verify) | Source |
|---|---|---|
| App icon | 512×512 PNG | `.agents/resources/2026-12-14/ludo-play-listing/icon/play-icon-512.png` (from `logo/token-orbit-icon.png`), uploaded 2026-12-14 |
| Feature graphic | 1024×500, no alpha | `.agents/resources/2026-12-14/ludo-play-listing/feature/feature-graphic-1024x500.png` (wordmark v1 + bg-b), uploaded 2026-12-14 |
| Phone screenshots | 4–8 edited, 9:16, ≥1080 px | 5 iPhone 12 captures, captioned: `.agents/resources/2026-12-14/ludo-play-listing/screenshots-device/01..05`, uploaded 2026-12-14. Headless set in `screenshots/` (unused) |
| iOS screenshots (later) | 6.9" set | — |

Caption ideas: "Classic & Quick modes" · "Smart bots, 3 levels" · "Play with friends" ·
"Collect dice & board themes" · "No forced ads".

## Content rating (IARC questionnaire) — submitted 2026-12-14

| Topic | Answer |
|---|---|
| Violence / fear / sexuality / language / drugs | None |
| Gambling | **Simulated gambling: No (v1)** — the online coin-stake tables are switched off by the server flag `coinTablesEnabled` (default `false`, decision 2026-12-14), so no coins are ever wagered on a match outcome. Coins are only earned (rewards, level-ups, daily reward), bought (IAP) or spent in the store, and can **never** be cashed out. No real-money gambling. Answer **Yes** and re-run the questionnaire **before** ever turning the flag on (see `docs-internal/gaming/ludo-content-rating.md`). |
| User interaction | **No (v1)** — submitted as No. v1 has no chat, emotes, voice or image sharing; online play is moves only (seats show as "Player N"). Emotes/quick chat were planned but are not built. Re-answer **Yes** (plus block/report/moderation/friends-only follow-ups) **before** shipping any chat, emote or quick-chat build (see `docs-internal/gaming/ludo-content-rating.md`). |
| Shares location | No |
| Digital purchases | Yes (in-app purchases) |
| Ads | Yes (rewarded ads only) |

## Target audience & content

Target age groups: **13+** recommended (IAP + online play with strangers; coin tables are off in v1, so
simulated gambling no longer drives the age) — **TBD** confirm; not designed for children → Families policy does not apply. Declare "Contains ads: Yes".

## Data safety form (Google Play) — saved 2026-12-14

Saved answers. Full detail and rationale are in `docs-internal/gaming/ludo-data-safety.md` ("Submitted 2026-12-14"); verify again before each release.

**Pending owner approval (task 30, not saved in Play Console).** The build for the paid UA test adds Firebase Analytics, the Google Play Install Referrer and the Meta (Facebook) SDK. The additions are marked "pending" in the table below and in `ludo-data-safety.md`. Re-save the form with them, and publish the matching privacy policy, before that build reaches users. Until then the saved 2026-12-14 answers are unchanged.

| Data type | Collected | Shared | Optional | Purpose | Notes |
|---|---|---|---|---|---|
| Location: approximate | Yes | Yes | Yes | Advertising or marketing, Analytics, Fraud prevention | IP address via AdMob; precise location not collected |
| Name | Yes | No | Yes | Account management | only if Google or Apple is linked; the player-chosen nickname stays on the device and is NOT collected |
| Email address | Yes | No | Yes | Account management | only if Apple or Google is linked (may be a relay address) |
| User IDs | Yes | Yes | No | App functionality, Account management, Fraud prevention | Firebase UID; sent to RevenueCat as app user ID and to AdMob SSV. Shared for App functionality and Fraud prevention |
| Purchase history | Yes | Yes | Yes | App functionality, Fraud prevention | via RevenueCat / Play Billing. Shared for App functionality. **Pending (task 30):** completed-purchase product, value and currency also go to Firebase Analytics, and to Meta when Meta's own automatic purchase logging is on or the optional purchase mirror (off by default) is switched on (Analytics, Advertising or marketing) |
| App interactions | Yes | Yes | Yes | Analytics, Advertising or marketing, Fraud prevention | AdMob ad events. **Pending (task 30):** also Firebase Analytics events (sessions, onboarding, match, store, ad and purchase events), install source user properties and Meta App Events; shared with Google and Meta; analytics has no in-app off switch, so re-save as **Optional: No** |
| Other actions | Yes | No | No | App functionality, Fraud prevention, Analytics | gameplay, wallet and rewards recorded by the server |
| Crash logs | Yes | Yes | No | App functionality, Analytics | Firebase Crashlytics. Shared for Analytics and Fraud prevention |
| Diagnostics | Yes | Yes | No | App functionality, Analytics | Crashlytics. Shared for Analytics and Fraud prevention. **Pending (task 30):** also Firebase Analytics and Meta SDK device and app information (model, OS and app version, language, session statistics) |
| Device or other IDs | Yes | Yes | No | App functionality, Analytics | Firebase installation ID, advertising ID, app set ID. Shared for Advertising or marketing, Analytics and Fraud prevention. **Pending (task 30):** also the Firebase Analytics app instance ID and the Meta SDK's device identifiers and advertising ID (Firebase's advertising ID and Meta only where the consent check says consent is not required); shared for Analytics and Advertising or marketing |

Ephemeral: No for all. Not collected: precise location, address, phone, financial payment info, health, messages, photos/videos, audio, files, calendar, contacts, in-app search, installed apps, other UGC, web history.
Security: data encrypted in transit (HTTPS). Account creation: OAuth only (guests use anonymous Firebase auth). Partial deletion without account deletion: No. Independent security review: No.
Deletion: in-app (Settings, Delete account); web request URL https://mobile-games-backend.vercel.app/ludo/delete-account (email proakxira@gmail.com).
Third parties: Google (Firebase, AdMob, Play Billing), RevenueCat. **Pending (task 30):** Meta (Facebook SDK, started only where Google's consent check says consent is not required, ads are configured, and the build has the Meta app id and client token; it stays off where consent is required, whatever the player answers).

Analytics answers to keep consistent with the policy: anonymous Firebase app instance ID only, no user id set; no display name, email, Firebase UID or token in any event or user property; install source/campaign/content stored as user properties; ad impression value and purchase product and value logged; no in-app analytics opt-out (do not tick an answer that implies one); ad-related Firebase consent (`ad_storage`, `ad_user_data`) denied wherever consent is required, whatever the player answers, and granted only where the consent check says consent is not required (`ad_personalization` never granted); Firebase Analytics also collects the advertising ID once `ad_storage` is granted; install source is only `utm_source`/`utm_campaign`/`utm_content` (encrypted Meta payloads and click ids become `opaque`); ad revenue is the custom `ludo_ad_revenue` event; the hosted privacy policy must be live before the build with these SDKs reaches players. Sources checked 2026-12-18 are listed in `ludo-data-safety.md`.

## Ads declaration & consent

Contains ads: Yes (rewarded, opt-in). Google UMP consent form shown before the first rewarded ad where required; no Settings "Privacy options" entry (not built, see open-questions), the privacy policy says so. No ads targeted to children.

Advertising ID declaration (saved 2026-12-14): **Yes**; purposes Analytics, Advertising or marketing, Fraud prevention/security/compliance. Unchanged by task 30 (Firebase Analytics and the Meta SDK use it for Analytics and Advertising or marketing, already ticked).

## In-app products (to create in Play Console)

Final IDs (task 26i; full console notes in `docs-internal/gaming/ludo-store-product-ids.md`):
| Product | ID | Type | Price |
|---|---|---|---|
| Starter Pack | `ludo_starter_pack` | one-time (mark non-consumable in RevenueCat) | ₹49 |
| Coins S/M/L | `ludo_coins_small` / `ludo_coins_medium` / `ludo_coins_large` | consumable | ₹99/₹399/₹1,499 |
| Diamonds S/M/L | `ludo_diamonds_small` / `ludo_diamonds_medium` / `ludo_diamonds_large` | consumable | ₹149/₹699/₹1,699 |
| Vortex Pass | `ludo_vortex_pass_monthly` | subscription (monthly) | ₹199 |

Not `ludo_pass_monthly` (the task text's name): the server only knows `ludo_vortex_pass_monthly`.
Odds disclosure: not applicable, no randomized paid items. Release-prep docs live in
`docs-internal/gaming/ludo-{privacy-policy,data-safety,content-rating,store-listing,store-product-ids,revenuecat-admob-runbook}.md`.

## Permissions (Android)

INTERNET; `com.google.android.gms.permission.AD_ID` (merged from AdMob and, with task 30, Firebase Analytics and `facebook-core`; never declared by hand; must appear once); billing
(`com.android.vending.BILLING`); `ACCESS_ADSERVICES_*`. No VIBRATE (haptics need none; verified in the merged release manifest, task 27). No location/camera/contacts. **Verify** again on the production build.

## Play Console progress (2026-12-14)

The developer account is a **personal** account (Akxira), so the closed test of 12 testers for 14 days applies before production.

- Saved: Sign-in details (no restriction), Ads (yes), Target audience (13-15, 16-17, 18+), Government apps (no), Financial features (none), Health (none).
- Content rating: submitted 2026-12-14 16:28 (IARC email proakxira@gmail.com). Category Game; simulated gambling No (coin tables flagged off); User interaction No (v1). Ratings and answers are in `docs-internal/gaming/ludo-content-rating.md` ("Submitted 2026-12-14").
- Saved 2026-12-14: Data safety and the Advertising ID declaration (see `docs-internal/gaming/ludo-data-safety.md`); privacy policy URL https://mobile-games-backend.vercel.app/ludo/privacy; category Board; contact email proakxira@gmail.com; website https://mobile-games-backend.vercel.app/ludo; no phone number; "Advertise outside Google Play" left at its default (checked).
- Progress: **10 of 11** setup tasks complete.
- Store listing saved 2026-12-14: en-US, title 11/30, short 75/80, full 1701/4000, icon, feature graphic, 5 phone screenshots. AI asset declaration: "Label assets as created or edited using AI" with all 7 assets ticked (owner decision). All dashboard setup tasks done; nothing sent for review. Evidence: `.agents/resources/2026-12-14/ludo-play-listing/console-evidence/`.
- Publishing overview also lists "Google Play Games on PC: opted-in" (Advanced settings default, not chosen by us). Review before sending.

## Testing & release

Internal testing → closed testing (**personal accounts: ≥12 testers for 14 days — verify
account type**) → production. Pre-launch report review. License testers for IAP.

## App review notes (App Store, later)

Guest play needs no login; describe how to reach store/purchases; RevenueCat sandbox;
no external payment links; coins not redeemable for money.

## FAQ for support/reviews

- *Is it real-money gambling?* No — coins/diamonds are virtual, not cashable.
- *Can I play offline?* Yes — vs Computer and Pass N Play (XP syncs when online).
- *Why do I need a 6?* Classic/Quick rules: a 6 releases a token from the yard.
- *How do I win Quick mode?* Get one token home and capture at least one opponent.
- *Restore purchases?* Store → Restore purchases (via the Google/Apple account that bought them).
- *Delete my account?* Settings → Account → Delete account, or email proakxira@gmail.com (subject "Delete my Ludo Vortex account"); details at the delete-account URL above.

## Play release setup (2026-12-14)

- Upload key: alias `ludo-upload`, SHA-1 `A1:04:05:26:7C:DC:0A:56:38:CB:7F:0D:EB:34:A7:F0:6A:7A:78:EB`. Keystore and secrets file in `~/MSync/AndroidKeys/app.w3dev.ludo/` (owner machine, not in the repo).
- Play App Signing (Google-held) key: SHA-1 `AD:C8:23:E6:73:7D:83:F5:DE:58:5F:86:B0:BB:4C:E9:19:DA:2F:8F`, SHA-256 `82:55:97:54:…:EF:47:D7:BE`. Upload-key and app-signing fingerprints are both registered on Firebase app `app.w3dev.ludo` (w3dev-games).
- GitHub environment `games-ludo-release` holds ANDROID_* (4), LUDO_GOOGLE_SERVICES_JSON and PLAY_SERVICE_ACCOUNT_JSON. Still unset: REVENUECAT_API_KEY, LUDO_ADMOB_* variables.
- Service account `play-publisher@w3dev-games.iam.gserviceaccount.com` (project w3dev-games): Ludo Vortex only; view app info, release to testing tracks, manage testing tracks. No production or admin rights. Verified via the API (generatedApks for build 7).
- Build 0.1.0 (7) uploaded by hand to Internal testing as a draft (not rolled out). No testers yet; the owner will add them.
- Form factors: Google Play Games on PC opted out. Android XR has no opt-out and follows the phone track.
- Play lists a "previous app signing key" first used 2026-09-26 (0% install base), origin unknown.

### Update 2026-12-18 (build 8)

- Internal testing draft is now 0.1.0 (8), built from main `391e336e` (match relay client). Build 7 was removed from the draft. Not rolled out; no testers configured.
- Store description updated to the 1741-character text with the AI-opponents sentence.
- Data safety: Name now also has the App functionality purpose. Content rating kept as submitted ("users interact": No, owner decision).
- API uploads send pending changes for review automatically, so drafts are uploaded in Play Console.
- Evidence: `.agents/resources/2026-12-18/ludo-play-update/`.
