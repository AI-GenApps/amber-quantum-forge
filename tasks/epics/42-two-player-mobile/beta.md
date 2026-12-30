# Mobile beta and release record

The first beta includes 103 local games, with 23 shared games including nine Quick pair games. The browser has 104 games. Midnight Hold’em is held for review. Never add these overlapping counts. Treat the signed package manifest as the source for each listing.

## Android

Use Node 24, Bun 1.4.3, JDK 21, Android SDK 36 and platform tools. Confirm that the package is available before registering an app. From the repository root, build a staging APK locally with the following commands.

```bash
bun install --frozen-lockfile
cd apps-games/two-player-mobile
bun run build:staging
bunx cap sync android
node scripts/verify.mjs android staging
(cd android && ./gradlew assembleDebug)
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

The debug application ID ends in .debug. Downloads from separate hosted runner builds can have different debug signatures. Preserve a local debug key for upgrades or use the signed internal channel. Uninstalling clears device data. Do not treat debug builds as upgrade evidence for release.

For CI, select Game APK (manual), main, two-player-mobile and explicitly choose debug. For a release candidate, first protect the games-two-player-mobile-release GitHub environment with required reviewers and restrict deployment branches. Back up the upload key and credentials securely. Set ANDROID_KEYSTORE_BASE64, ANDROID_STORE_PASSWORD, ANDROID_KEY_ALIAS and ANDROID_KEY_PASSWORD only in that environment. After authorization choose release. The workflow builds a production APK and AAB and verifies signatures. Keep symbol files and the release metadata for each build. Do not distribute unsigned or debug builds to store testers.

The owner will configure Play Console. Verify [target SDK policy](https://support.google.com/googleplay/android-developer/answer/11926878), enrollment, app signing, content declarations and [closed testing requirements](https://support.google.com/googleplay/android-developer/answer/14151465). For personal accounts subject to that rule, plan for at least 12 opted-in testers continuously for 14 days and apply for production access. After approval, upload the AAB to internal testing, install via Play and verify an update. Record the Play app signing certificate SHA-256 separately from the upload and debug keys. Production access and release are separate decisions.

## Links and verification

Public play uses https://games.w3dev.app/ and staging uses https://duo-pilot-staging.apis.workers.dev/. A staging app and production invitation cannot mix. Use the same environment on each device. Until verification is approved, use Scan QR code or paste the entire invitation in the app. A browser recipient can join directly. Invitations do not survive an installation flow.

After authorization, check the signed application-identifier entitlement and publish [Apple’s association file](https://developer.apple.com/documentation/xcode/supporting-associated-domains) at /.well-known/apple-app-site-association with only /join enabled. Publish [Android asset links](https://developer.android.com/training/app-links/configure-assetlinks) at /.well-known/assetlinks.json with the release package and Play app signing certificate. Use HTTPS with application/json, no redirects and no SPA fallback. Verify the signed app’s entitlement and Android manifest, then repeat with and without the app installed. Until then neither association is published.

Run the following inside the mobile workspace against an approved live environment. It creates temporary rooms. Keep secrets and QR images out of recordings.

```bash
bun run build:staging
DUO_FORCE_RELAY=1 DUO_SEATS=5 node scripts/crossplay.mjs https://duo-pilot-staging.apis.workers.dev
bun run build:production
node scripts/crossplay.mjs https://games.w3dev.app
```

This checks Chromium running packaged assets at the Android origin against the browser. Physical iOS and Android verification is still required.

## Tester checklist

Record the build, commit, OS version, device model, network, mode, role, expected result and actual result. Submit observations through the approved private tester channel. Omit nicknames, codes, URLs, network addresses, credentials and private hands.

| Test | Required evidence | Physical result |
| --- | --- | --- |
| First launch | Airplane mode, no prompts, skip, replay, force quit and resume setup, bot and friend matches | Pending |
| Navigation | Small phone, large text, screen reader, motion off and on, rapid taps, back, gesture insets, orientation and restored scroll | Pending |
| Durability | Signed upgrade, settings, favourites and scores, pause and restore a public match, no restored private hands | Pending |
| Interruptions | Lock, call, audio focus, haptics, process death and Wi-Fi to cellular for live action, turn-based, private and five-seat games | Pending |
| Rooms | iOS, Android and web, reverse both roles, direct and forced TURN, five players, private projections, all enabled games and incompatible versions | Pending |
| Invitations | Camera, messages, paste, native share, cold and warm opens, duplicate, malformed, expired, locked, full, denied and revoked camera | Pending |
| Reminders | Deny, allow, replace, revoke, cancel, reboot, DST and travel. Tap once from locked, foreground, cold and active play. Confirm at most one pending | Pending |
| Performance | Lowest supported devices, startup, size, touch delay, battery, heat, memory pressure and repeated rematches | Pending |

Local non-private saves can expire after 24 hours. Private games restart. A lost session or expired online room may require a new invitation. No browser save migration. A reminder is scheduled for an instant selected in the current time zone. Recheck after travel. Delivery may be delayed.

## Store material drafts

**Title** — Thumbfoolery

**Short description** — Share a phone, challenge a bot or invite friends to a private game room.

**Description** — Pick from 103 games. Share one screen with a friend or play against a bot in supported games. Save your favourites and local scores. When everyone has their own phone, share a QR invitation for selected games. Local games work offline. Rooms require internet access. No sign-in required.

**Release notes** — First mobile beta with local play, rooms for up to five people in supported games, and optional one-time reminders.

**Reviewer steps** — Start in airplane mode, choose Just me, then start Tic Tac Toe. For online review, reconnect, open One Phone and choose Create room. On a second device scan the fresh code, ask to join, compare the number and approve. Select Snakes & Ladders, ready both devices and start. No reviewer credentials are required.

Keep feature art and app icons in the mobile store-assets directory. Capture real signed screens for each device class. Include the catalog, split play, a bot match and a room with no visible invitation. Obtain locale review before publishing translated copy. The browser captures are development evidence only.

## Privacy and release gates

- Review [Apple’s guidelines](https://developer.apple.com/app-store/review/guidelines/) for bundled games, minimum functionality, user content and audience. Review simulated gambling, child audience, profile abuse reporting, moderation, brand and asset licenses, age ratings, encryption and applicable territories before submission.
- For Android Cast, check discovery and session events, device and app information against [Google’s Play Data safety guide](https://developers.google.com/cast/docs/android_sender/data_disclosure). Compare builds with and without a receiver ID.
- Inspect release traffic and compare the app privacy manifest, Apple labels and Play Data safety. Confirm UserDefaults reason CA92.1 for Preferences, audit all embedded SDK manifests, and review other required-reason APIs. Never rely on a draft disclosure alone.
- Capacitor stores settings and scores. The web view holds local preferences, saves and temporary session credentials. Camera frames stay local. Share sends the chosen invitation to the selected destination. A local notification may contain only an eligible slug. No notification server, advertising, account SDK, session replay or mobile analytics. Check actual device backups and deletion.
- Cloudflare receives network addresses, room credentials and signals. Peers can exchange network addresses, chosen profiles and game state. Server-run tables process private moves and projections. Quick pair invites expire after two minutes and rooms have a two-hour limit. TURN credentials are requested with a 7,800-second lifetime. Confirm provider log retention and deletion procedures separately. Web-only optional statistics use PostHog. Confirm the contact and disclosures before listing the public help and privacy URLs.
- Check [the service runbook](../34-two-player-webrtc/runbook.md) for staging rollback and spending alerts. The owner manages Cloudflare billing alerts. Assign support coverage and record the last compatible Worker and build. In staging rehearse disabling Quick pair admission, stopping shared room creation separately, restoring a compatible deployment and checking both clients. Do not rely on Quick pair flags to disable shared rooms.
- Before store submission review crashes, ANRs, pairing failures, TURN costs, signed upgrades and feedback by build. On a regression halt distribution, retain compatible online service, fix forward with a higher build number and repeat signed tests. Installed copies persist. Record named approvals before tester distribution, submission and public release separately.
