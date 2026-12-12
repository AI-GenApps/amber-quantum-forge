# Build 5 phone check (iPhone 12, profile build, debug backend)

Checked before uploading 0.1.0 (5) to TestFlight on 2026-12-12.

| File | What it shows |
|---|---|
| `00-onboarding-pre.png` | Onboarding on the first launch after install (this debug app had never finished it). |
| `01-lobby-no-auto-open.png`, `02-daily-manual.png` | First pass: the calendar was opened by hand seconds after reaching the lobby, which counts as the day's showing. Not a valid auto-open test. |
| `03-settings-dice-position.png` | Settings: Dice position, Centre selected. |
| `04-centre-throw.png`, `05-centre-held.png`, `06-centre-badge.png` | Centre mode vs computer: die in flight, held in the centre, parked small on the roller's triangle. Screenshot latency was high, so timings are approximate. |
| `07-pause-dice-position.png`, `08-by-player-roll.png` | Pause menu switched to By player; roll stays in the dock. |
| `09-cold-launch-auto-open.png` | Second pass looked like "no auto-open", but the 40 s console capture killed the app (signal 14) and the screenshot tool relaunched it after the day was already marked shown. |
| `11-instrumented-launch.png` | Clean cold launch with the day reset: the Daily Rewards calendar opened by itself ("Day 2 is ready to claim"). |

Device log for the clean launch (debug-only `ludo-net` breadcrumbs): the lobby became ready once onboarding was done and the active-match check returned (`checked=true`), then `daily-reward prompt can open`, a deep-link poll found no invite, and the calendar opened.
