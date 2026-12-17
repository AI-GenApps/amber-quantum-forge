# Epic 33 — Shared match service

Status: built as nine stacked PRs, in review (2026-12-17). Go-live steps: [`docs-internal/setup/relay-runbook.md`](../../../docs-internal/setup/relay-runbook.md). Current design: [`docs-internal/architecture/match-service.md`](../../../docs-internal/architecture/match-service.md).

| # | Milestone | Branch | PR | Status |
| --- | --- | --- | --- | --- |
| 1 | Core package + epic docs | `feat/match-service/01-core` | [#68](https://github.com/AI-GenApps/amber-quantum-forge/pull/68) | in review |
| 2 | Schema, adapters, internal endpoints | `feat/match-service/02-schema` | [#69](https://github.com/AI-GenApps/amber-quantum-forge/pull/69) | in review |
| 3 | Ludo onto core | `feat/match-service/03-ludo` | [#72](https://github.com/AI-GenApps/amber-quantum-forge/pull/72) | in review |
| 4 | Chess onto core | `feat/match-service/04-chess` | [#73](https://github.com/AI-GenApps/amber-quantum-forge/pull/73) | in review |
| 5 | Relay service | `feat/match-service/05-relay` | [#74](https://github.com/AI-GenApps/amber-quantum-forge/pull/74) | in review |
| 6 | Chess client on relay | `feat/match-service/06-chess-client` | [#75](https://github.com/AI-GenApps/amber-quantum-forge/pull/75) | in review |
| 7 | Ludo client on relay | `feat/match-service/07-ludo-client` | [#76](https://github.com/AI-GenApps/amber-quantum-forge/pull/76) | in review |
| 8 | Admin multiplayer insights | `feat/match-service/08-admin` | [#77](https://github.com/AI-GenApps/amber-quantum-forge/pull/77) | in review |
| 9 | Docs, disclosure, runbook | `feat/match-service/09-golive` | [#78](https://github.com/AI-GenApps/amber-quantum-forge/pull/78) | in review |

## Owner actions before go-live

- [ ] Follow the [relay runbook](../../../docs-internal/setup/relay-runbook.md) end to end (the items below are the checklist version of its steps).
- [ ] Apply migrations `0018_match_service.sql` and `0019_ludo_persona.sql` to production (after `0017`), before deploying the milestone 3 API.
- [ ] Apply migration `0020_chess_match_service.sql` (chess `bot_color`/`bot_persona` and `idempotency_key` columns, the partial unique idempotency indexes and the bot checks) after `0019` and before deploying the milestone 4 API: every chess read and write selects the new columns and fails without it.
- [ ] Provision the VPS: Docker, DNS `relay.zyberstudio.com`, TLS (Caddy in the compose file), firewall 443 only.
- [ ] Create the relay Postgres role and set secrets (see `docs-internal/setup/02-env-vars.md`).
- [ ] Set `MATCH_RELAY_*` on Vercel, then flip the flags per the runbook.
- [ ] Device QA of the Ludo Flutter relay client.
- [ ] Deploy the Firestore rules (`apps-native/games/ludo/firebase/firestore.rules`, per-uid `access/{uid}` check) together with the milestone 3 API.
- [ ] Re-answer the Google Play Data Safety (Name collected, optional) and the content rating questionnaire (users can exchange content: a private room shows a friend's own display name), and the matching App Store privacy details, before releasing the Ludo build with the relay client. The wording is in `docs-internal/gaming/ludo-data-safety.md` and `ludo-content-rating.md`.
- [ ] Paste the updated Ludo store listing (Online bullet with the AI-opponent sentence) and add the same sentence to the Chess store listing; redeploy `apps/web` so the privacy and support pages carry the disclosure.
- [ ] Decide the XP follow-up (tie XP claims to a match id and ignore claims for matches with a bot seat) and the end of the own-uid-on-own-seat release (`bot-policy.md`, Decided 1).
- [ ] Set `feature_flags.chessRealtimeRelay` to `true` (`PUT /api/config/feature_flags`) once the relay is live, to move the Chess web client onto it.
