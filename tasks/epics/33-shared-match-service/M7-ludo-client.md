# M7 — Ludo Flutter client on the relay

Branch `feat/match-service/07-ludo-client` from `06-chess-client`. `apps-native/games/ludo/lib/src/net/`.

## Build

- `ludo_relay_source.dart`: `web_socket_channel` (add dependency if absent), token from the API, `join {lastSeq}`, on `event` → refresh/apply match view, on `resync_required` → HTTP state fetch, exponential backoff, lifecycle pause/resume via `ludo_net_lifecycle.dart`.
- `ludo_match_state_source.dart`: prefer relay when the config provides a relay URL; keep Firestore listener + 1.5 s poll as fallback; reduce polling to 10 s while the relay socket is healthy.
- Seat display uses persona name/avatar from the server view; remove "Bot N" labelling for online seats (local vs-computer mode unchanged).
- Tests: fake channel for relay source, fallback switching, lifecycle, goldens updated only where labels changed.

## Acceptance

- `flutter analyze` and `flutter test` in `apps-native/games/ludo` pass; `bun run games:test` for ludo if that is the CI path. Device QA is an owner action (listed in STATUS).
