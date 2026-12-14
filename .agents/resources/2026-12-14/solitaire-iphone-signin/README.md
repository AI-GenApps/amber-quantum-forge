# Hearthfold sign-in on iPhone 12 (2026-12-14)

Dev-signed Debug build (team 54GU9HH6YU) of `app.w3dev.solitaire` from branch `feat/solitaire-release-apk-ci`,
pointed at the production backend and Firebase project `w3dev-games`, driven with agent-device.

| Check | Result | Screenshots |
|---|---|---|
| Turn on online features as a guest (Firebase anonymous, cloud save, daily leaderboard) | Pass: "Player6685", "Synced …", leaderboard loads | 07, 08, 19 |
| Sign in with Google (existing account) | Pass: "That account already has progress", Switch account, then "Saved with Google", cloud save synced | 22–25, 27–31 |
| Daily leaderboard after sign-in | Pass: "Klondike · 2026-12-14", 0 players | 32 |
| Sign out | Pass: back to "Play with an account" | 33 |
| Sign in with Apple | Not finished: the system sheet asks for Face ID, which only the owner can give. Cancelling shows "That did not work." with the AuthenticationServices error | 09–12 |

Notes: 26 and 27 come from an aborted first try (an extra tap on "Stay a guest"). The system prompt reads
"“App” Wants to Use “accounts.google.com”" because `CFBundleName` is `$(PRODUCT_NAME)` = App (chess has the same).
