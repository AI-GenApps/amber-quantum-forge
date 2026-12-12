# Daily rewards made visible (2026-12-12)

PNGs rendered from widget tests (393x873 logical, 2x). No simulator or device; the
server responses are scripted test fixtures.

| File | What it shows |
|---|---|
| `auto-opened-calendar.png` | The calendar as the lobby opens it by itself when a reward is claimable (real lobby flow) |
| `signed-out.png` | The server refuses this player's identity: preview calendar, "Sign in to claim" instead of the claim button, no ad offer |
| `ads-hidden.png` | No ad units configured (an iOS release build today): no "Free rewards" panel |

Behaviour is covered by `test/screens/daily_reward_auto_open_test.dart`,
`test/screens/daily_reward_screen_test.dart`, `test/screens/home_lobby_screen_test.dart`
and `test/state/ludo_daily_reward_state_test.dart` in `apps-native/games/ludo`.

Not verified on a device.
