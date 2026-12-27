# Two phones with Cloudflare and WebRTC

Proposed design • [Delivery checklist](STATUS.md) • Planning only

## Player experience

From a supported game, choose **Play on two phones**. The host sees a QR code, a share link and a cancel button. The guest scans with the system camera, opens the HTTPS game in a browser and taps Join. Both see the game name and confirm Ready. Each gets one upright control surface, the same countdown and a consistent result. Either can leave. Both must accept a rematch or game change. Keep the connection across games.

Start web-first with trusted friends, no accounts, no install and no camera permission inside the app. Internet is required for pairing even on shared Wi-Fi. Preserve offline same-device, bot and desktop builds. Defer numeric codes, native deep links, public matchmaking, ranked results, host migration and offline QR negotiation. A direct peer can learn network addresses and a modified host can cheat. Explain this before joining. Never submit peer results to a competitive leaderboard.

## Where the code goes

| Boundary | Responsibility |
| --- | --- |
| apps-games/two-player | Existing Preact app. Add a lazy online route, lobby, session owner, WebRTC transport, host and guest presenters, per-game adapters and diagnostics. |
| apps-games/two-player-core | Keep rules pure. Host reuses createMatchRunner, its fixed 60 Hz simulation and legality checks. Leave network dependencies outside this package. |
| packages/duo-protocol | Proposed small TS workspace for versioned signaling schemas, frame envelopes, errors, limits and fixtures. Keep game code out of the Worker. |
| apps/duo-worker | Proposed Worker serving the Vite dist as static assets plus same-origin /api/duo/v1/* routes. One SQLite-backed Durable Object per ephemeral room. Separate staging and production namespaces, origins and TURN keys. |
| Cloudflare Realtime TURN | Supply STUN and authenticated TURN endpoints to both peers. WebRTC chooses the working path. No SFU or media tracks. |

The static deployment list in scripts/games/cloudflare.ts excludes this app. Use a dedicated deploy target with the same asset checks, Worker-first routing for the API prefix and SPA fallback elsewhere. Ensure unknown API routes return JSON errors. Keep the existing static fleet and apps/relay unchanged. That relay distributes API-published events and has no peer signaling contract.

## Pairing contract

All paths below are relative to /api/duo/v1. Use HTTPS, no-store responses, explicit origin checks on writes and upgrades, runtime schemas and bounded bodies. Treat the following durations and limits as initial product choices to validate.

1. POST /rooms takes game ID, build compatibility ID and protocol version. Check the game allowlist and creation budget. Generate a random room ID and independent high-entropy invite and host capabilities. Return a host session and an invite URL like /#join=<room>.<secret>. Build the QR locally. Keep secrets out of query strings, analytics and logs.
2. Parse the fragment before routing, remove it with history.replaceState and require an explicit Join tap. POST /rooms/:id/join sends the secret in the body. Atomically claim p2 once within 120 seconds. Check compatibility before consuming the invite. Reject replay, late arrivals and a third player. Never let a GET or link preview claim a seat. If the response is lost, allow the host to cancel and regenerate.
3. Issue separate seat-bound resume tokens. Keep only token digests and deadlines in room storage. Keep tokens in memory on clients. POST /rooms/:id/ticket with bearer auth returns a single-use 30-second WebSocket ticket. Connect to /rooms/:id/signal and authenticate in the first frame within five seconds. Bound unauthenticated sockets and never forward from them. Replace stale connections by generation.
4. POST /rooms/:id/ice requires an authenticated paired seat. Worker uses TURN_KEY_ID and TURN_KEY_API_TOKEN from Worker secrets to call Cloudflare's generate-ice-servers endpoint. Return only temporary iceServers. Start with a two-hour room cap and credentials valid for 130 minutes. Rate-limit issuance per seat, room and source, including retries. No permanent credentials in Vite, URLs or QR codes.
5. Host offers after both sockets are ready. Guest answers. Trickle ICE candidates, buffer until remote description is installed, discard stale negotiation generations. Relay only offer, answer, candidate, restart request, presence and close. Derive sender from the socket. Bound SDP at 64 KiB, individual candidates at 4 KiB and candidate count per negotiation. Never persist SDP, candidates or gameplay.
6. On channel open exchange compatible hello frames, then Ready. Keep signaling sockets idle for recovery. WebSocket loss alone must not abort healthy gameplay. Reauthenticate with backoff, request a fresh negotiation if setup was interrupted. Never replay a partial offer.
7. DELETE /rooms/:id closes the room for either authenticated seat. Expire unpaired rooms at two minutes, paired rooms after two hours or both sockets absent beyond a reconnect grace period. Enforce expiry on each request. Schedule the earliest deadline with one alarm, re-read deadlines on wake and clean up idempotently. Serialize socket identity and generation for hibernation. Explicit leave closes channels locally too. Server expiry alone cannot terminate an established direct path.

## Game protocol

Session states are idle → inviting/joining → negotiating → lobby → countdown → playing → result → lobby. A recoverable interruption enters paused → reconnecting → ready. Cancel, incompatibility, timeout and leave have explicit terminal UI and a local-play escape.

| Channel | Messages | Handling |
| --- | --- | --- |
| control, reliable ordered | hello, select, ready, start, discrete action, acknowledgment, pause, resume, snapshot, result, rematch, leave | Validate sender, phase and match generation. Deduplicate action IDs and acknowledge accepted or rejected inputs. |
| motion, unordered, maxRetransmits 0 | replaceable held input and per-seat realtime frames | Sequence per stream. Drop stale data, coalesce under backpressure, refresh held state and clear on timeout. Send release reliably with the same sequence space. |

- Include protocol version, match generation, round, stream sequence and host tick where applicable. Reject stale generations across both channels. A reliable snapshot establishes the baseline sequence. A terminal result outranks late motion. Cap decoded sizes, rates, numeric ranges and collection lengths before game dispatch.
- Host runs the only authoritative runner in friend mode. Validate typed actions before runner.submit, bind guest to p2, and use the same scheduling path for p1. Send only an explicit projection of phase, scores, tick, acknowledgments and core.view for p2. Never serialize runner.state(), hidden RNG seeds or both private views.
- Guest renders its Seat from snapshots. SeatProps.submit currently returns a synchronous boolean. Define it as local queue acceptance online and reconcile rejected actions explicitly. Audit optimistic effects. Table and FullTable receive both views today. Require a reviewed public projection or a dedicated remote renderer. Do not silently duplicate a private view.
- For turns, send full projected updates on changes. For reaction games, estimate clock offset from multiple monotonic ping samples, schedule a future start and buffer both players equally. Test host advantage. For physics, start at 20 snapshots/s with interpolation, local cosmetic feedback and periodic complete refresh. Tune using actual device traces.
- On background or lost gameplay heartbeat pause both, neutralize controls and allow 30 seconds for recovery. Host initiates ICE restart on path failure. Rebuild channels if needed, send a complete projected snapshot, flush stale input and require both ready. If host memory is lost, abandon without a winner. Never infer a win from disconnect.

## Operating assumptions

Measure selected candidate type locally via WebRTC stats when available. Record only coarse path, pairing latency, error category, RTT bucket, disconnects, game ID and aggregate traffic. Mark unsupported stats unknown. Do not collect addresses, room tokens, raw player actions or SDP. Use Cloudflare billing data for actual egress.

Monthly TURN estimate in USD = 0.05 × max(0, billable TURN GB + other shared SFU GB − 1,000), before allocating shared costs. For example, 100,000 matches × 20% relayed × 5 MB total billable egress per relayed match ≈ 100 GB. Both input assumptions are hypothetical. Track Worker requests, Durable Object requests, duration, storage and static hosting separately. Alert at 50%, 80% and 100% of the shared allowance. Alerts do not cap spend. Provide independent switches for new rooms, TURN issuance and each game. Already issued credentials may remain usable until expiry.

## Cloudflare references

- [Worker static asset routing](https://developers.cloudflare.com/workers/static-assets/routing/worker-script/) and [Durable Object pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)
- [Hibernating WebSockets](https://developers.cloudflare.com/durable-objects/best-practices/websockets/) and [alarm delivery](https://developers.cloudflare.com/durable-objects/api/alarms/)
- [TURN credentials](https://developers.cloudflare.com/realtime/turn/generate-credentials/) and [shared monthly pricing](https://developers.cloudflare.com/realtime/sfu/platform/pricing/)
