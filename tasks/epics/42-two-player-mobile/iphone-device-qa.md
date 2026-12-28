# Agent task · Test Thumbfoolery on an attached iPhone

**Deferred.** Run only when the owner requests a device session on a Mac with a connected iPhone. This is a development install and test session. Leave TestFlight, store submission, public association files and mobile release untouched.

## Start the session

1. Read the repo instructions, [Mac build guide](mac-release.md) and [device matrix](beta.md). Record the commit and check the working tree. Preserve existing signing choices and local changes. Use a clean checkout if regeneration would overwrite them.
2. Run the preflight below from the repository root. Check for full Xcode 26+, iOS platform support, Node 24, Bun 1.4.3 and XcodeGen. Select the paired iPhone by name, resolving ambiguity with the owner. Ask the owner to unlock, trust or enable Developer Mode if needed. Keep identifiers out of reports.

```sh
git status --short
git rev-parse HEAD
node --version
bun --version
xcode-select -p
xcodebuild -version
xcodebuild -showsdks
xcodegen --version
xcrun devicectl list devices
```

3. Use the **staging** variant of the Mac guide's build sequence through package resolution. Use `bun run build:staging` and verify both dist and ios with staging. Generate before and after Capacitor sync. Check that the bundled beta has 103 games and excludes Poker. Never substitute a production backend for an unavailable staging service.
4. Use the existing W3 Dev Private Limited development signing setup for `app.w3dev.twoplayer`. If unavailable, follow the local Xcode signing instructions with the owner. Do not register identifiers, replace certificates, publish contact information or commit signing details. If installation would overwrite valuable local data, check with the owner first.
5. From `apps-games/two-player-mobile`, set IPHONE_ID locally from the selected device. Use a signed Debug build. Run one command at a time and stop on failure. Xcode Run is the fallback for a device that needs interactive pairing or signing.

```sh
BUILD_DIR=$(mktemp -d)
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug \
  -destination "platform=iOS,id=$IPHONE_ID" -derivedDataPath "$BUILD_DIR" build
xcrun devicectl device install app --device "$IPHONE_ID" "$BUILD_DIR/Build/Products/Debug-iphoneos/App.app"
xcrun devicectl device process launch --device "$IPHONE_ID" app.w3dev.twoplayer
```

## Observe and report

- Verify startup, theme fonts, safe areas, input and sound. Favourite a game, then quit and cold launch in airplane mode. Play a local friend match and a bot match. Confirm preferences persist.
- Restore connectivity. With a second phone on staging, test QR and pasted invitations in both directions. Check camera denial, expired links, room approval and the Safari fallback when verified links are unavailable.
- Use Tic Tac Toe for Quick pair and Chess for shared rooms. Drop the guest connection, then the host connection. Check the subtle notice, retained position, blocked moves, working exit, reconnect and explicit resume. Repeat past 30 seconds. Test backgrounding, locking, switching networks and reduced motion. Verify diagnostics stay hidden.
- Ask for hands-on observations where automation cannot verify physical behaviour. Record pass, fail or blocked for each case with build, OS, device model, network and reproduction steps. Omit real invitations, device IDs, names, credentials and signing details. Leave unobserved checks open. Report the results and any remaining blockers to the owner. Stop before release.
