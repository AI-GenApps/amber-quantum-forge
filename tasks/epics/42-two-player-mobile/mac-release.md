# Thumbfoolery on a Mac

Use this guide from the repository root. The web game and the installed app ship independently. The [web game](https://w3games-two-player.apis.workers.dev/) stays playable without the stores. A GitHub iOS artifact is an unsigned device build. It cannot be installed on a phone or uploaded as a signed beta.

## Before signing

- Use a Mac with a supported [Xcode and macOS combination](https://developer.apple.com/support/xcode/). Install full Xcode 26 or newer, open it once, accept the license and install iOS platform support and a simulator. Confirm [current upload requirements](https://developer.apple.com/support/upcoming-requirements/) before archiving.
- Use Node 24, Bun 1.4.3, Homebrew and XcodeGen. Select the intended Xcode in Settings → Locations → Command Line Tools. A clean checkout needs internet for dependencies and Swift packages.
- For device builds sign in to Xcode with an Apple Account on **W3 Dev Private Limited**. Confirm membership, permissions to sign and manage identifiers, two-factor authentication, current agreements and access to App Store Connect. Keep the team identifier, credentials and certificates off GitHub.
- Confirm that the organization owns or can register `app.w3dev.twoplayer` and that the name is available before creating permanent records. Check the existing identifier first. Enable Associated Domains for the identifier. Ask the administrator if Xcode cannot manage profiles. Do not select a personal team or change the identifier to bypass a signing failure.
- Use a paired, trusted iPhone with a compatible iOS version, Developer Mode where required, and a second device for room checks. The current project targets iPhone and iOS 15+. Verify older OS support before advertising it.

## Reproduce the build

Use a clean checkout at the desired release commit. Keep the terminal in the mobile workspace after these commands.

```bash
git status --short
git rev-parse HEAD
node --version
bun --version
xcodebuild -version
xcodebuild -showsdks
brew install xcodegen
xcodegen --version
bun install --frozen-lockfile
cd apps-games/two-player-mobile
bun run typecheck
bun run test
bunx playwright install chromium
bun run build:production
node scripts/verify.mjs dist production
node scripts/smoke.mjs
(cd ios/App && xcodegen generate)
bunx cap sync ios
(cd ios/App && xcodegen generate)
node scripts/verify.mjs ios production
xcodebuild -resolvePackageDependencies -project ios/App/App.xcodeproj -scheme App
open ios/App/App.xcodeproj
```

Generate before sync for Capacitor and again afterwards so Xcode includes the copied public directory and configuration. Change native project settings in `ios/App/project.yml`. Regeneration replaces local Xcode choices, so choose the organization in Xcode after the last generation. Never commit signing settings or hand-edit the generated project.

For staging substitute `bun run build:staging` and use `staging` in both verification commands. For a disconnected build use `bun run build` and `offline`. Run the sync and final generation every time you change modes. Web deployment does not change installed assets. For a new store build, advance the integer build number in release.json, project.yml and android/app/build.gradle together. Keep the marketing version aligned. The verifier checks all three.

## Run and archive

1. Choose scheme App and an iPhone simulator. Run the app and check local games before signing. An optional command-line check is below.
2. Select the App target → Signing & Capabilities. Enable automatic signing and select W3 Dev Private Limited. Confirm the application identifier, associated domain, profile and signing certificate. Select the paired iPhone and press Run. Resolve trust or device registration prompts on the Mac and iPhone.
3. Put the phone in airplane mode, fully quit and relaunch. Check both friend and bot play, saved settings and favourites. Restore connectivity and use the [device matrix](beta.md) with a second phone.
4. For a candidate use the production build and a fresh build number. Select Any iOS Device, then Product → Archive. Inspect Organizer for the expected version, bundle ID and team. Keep the archive and dSYMs privately. Validate the archive. Stop before distribution unless the owner has authorized the upload.

```bash
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug \
  -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build
```

## Owner-only publishing steps

1. After approval, create or select the matching App Store Connect app record. Supply SKU, language, territories, rights, rating, encryption answers, privacy labels, support and privacy URLs, screenshots and review contact. Resolve all warnings. Do not submit while the support contact, review of bundled games or disclosures are open.
2. Use Organizer → Distribute App → App Store Connect → Upload. Check the signing summary and provisioning profile before confirming. Wait for [build processing](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds/) and resolve export compliance. Upload alone does not publish to the store.
3. When authorized, select the processed build in TestFlight, add test information and assign an [internal test group](https://developer.apple.com/help/app-store-connect/test-a-beta-version/add-internal-testers/). External testing may require beta review. Install through TestFlight and verify update behavior before seeking production approval.
4. After separate production approval, select the tested build, complete the review notes and choose manual release. Submit for review, resolve findings, then release only after explicit sign-off. Verify a fresh store install, existing save data and cross-platform play before adding the store URL to the download page.

## Unsigned CI fallback

If the manual iOS job cannot acquire an Apple silicon runner, enable the Intel Mac option. Both jobs archive for generic iOS with signing disabled. This changes only the build host. The owner still signs locally.

```bash
gh workflow run game-ios.yml --ref main -f game=two-player-mobile -f intel_runner=true
```
