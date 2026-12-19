# Ludo build 9: iPhone 12 check, 2026-12-19

Debug build of the same code as 0.1.0 (9), driven with agent-device. 9 of 10 steps passed.

- Not reached: the results screen. A Quick match was still 0/4 home for both sides after about 45 turns, so it was quit. Results are covered by widget tests and goldens only.
- Not confirmed: the Apple terms page opened in Safari but was still blank when the screenshots were taken. The URL returns 200.
- Packs and Pass showed "Store unavailable" because the debug build has no purchase key.

To fix:
- Settings: "Wallet & Level" touches the coin pill with a five-digit balance.
- Settings: the version card touches the Support / Privacy / Terms card.
- Lobby: the default player name is cut off ("Player1...").
- The public privacy and support pages describe an Android-only app. Update before App Store submission.

agent-device signing that works: AGENT_DEVICE_IOS_TEAM_ID=54GU9HH6YU, runner id app.w3dev.agentdevice.runner, test id app.w3dev.agentdevice.runner.uitests, with a private AGENT_DEVICE_STATE_DIR.
