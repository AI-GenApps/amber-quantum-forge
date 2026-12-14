# Gameplay statistics and consent

The browser games use `apps-games/web-kit/src/privacy`. The separate `packages/analytics` package exports an `AnalyticsEvent` union for application events and a no-op `track` function. It does not forward these gameplay events.

## Configure an existing Firebase project

Use the Google Analytics web stream associated with the existing Firebase project. Set `VITE_GAME_MEASUREMENT_ID` to its public measurement ID (beginning with `G-`) and `VITE_GAME_SLUG` to the exact client slug below in that game's local Vite environment or build settings. Restart Vite or rebuild after changes. Keep service account credentials out of browser configuration.

| Slug | Player experience | Events |
|---|---|---|
| `hex-hive` | Bee reactions and replay after a run | `bee_reaction_shown`, `hive_run_ended`, `hive_replay_started` |
| `drop-fuse` | Chain length, personal records and replay | `chain_resolved`, `chain_record_shown`, `fuse_run_ended`, `fuse_replay_started` |
| `cloud-observatory` | Return summary and instrument upgrades | `return_summary_shown`, `return_summary_dismissed`, `return_build_opened`, `return_purchase_completed` |
| `lost-parcel-desk` | Recipient reveal and progression to the next case | `recipient_reveal_shown`, `next_case_started` |

The shared stream adds `game_slug` and `design_version` to distinguish games and design revisions. An instrument purchase here is an in-game action.

## Verify the consent boundary

1. Start a fresh browser profile. Missing or invalid measurement IDs, mismatched slugs and native Capacitor builds disable this integration.
2. With valid configuration, play before opting in. The kit should make no tag request. Events during this period are discarded.
3. Enable statistics in Settings. Wait for the tag to load, perform a listed action and inspect the event and game slug. The stream drops events while loading. Check receipt in the intended Analytics property separately.
4. Reload and verify the preference persists. Turn statistics off, repeat the action and confirm that no further gameplay events are sent. Revocation removes the saved preference and disables the stream.

Consent is stored per game under `<slug>.usage.v1`. A failed preference read leaves collection off. The online sign-in and leaderboard settings are independent of this preference.
