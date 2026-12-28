# Two-phone pilot runbook

## Local verification

From the repository root, install once with `bun install --frozen-lockfile`. Build the pilot before running the Worker. Local mode uses host ICE candidates only and requires no account.

```sh
(cd apps-games/two-player && bun run build:pilot)
(cd apps/duo-worker && bun run test && bunx wrangler deploy --env staging --dry-run)
(cd apps-games/two-player && bunx playwright install chromium && bun run e2e:pilot)
(cd apps/duo-worker && bun run dev)
```

Open http://127.0.0.1:8791 on the development machine. Create an invitation from one of the nine pilot cards. Open the copied link in a second browser profile. A localhost QR points back to the scanning device. Use HTTPS staging for physical phones.

The default Vite build leaves the pilot off. Rebuild with `bun run build` before local packaging. Keep VITE_DUO_GAMES unset for desktop and Capacitor builds. The dedicated workflow tests the pilot, including QR pixel decoding, separately from the offline suite.

## Developer mode

Players see no network statistics by default. To enable them in a development or staging tab, run `sessionStorage.setItem("duo.developerMode", "true")` in its browser console before creating or joining a room. To switch off, run `sessionStorage.removeItem("duo.developerMode")` and leave the room. A new connection reads the setting again. It stays out of invites and is ignored in production.

## Staging setup

1. Confirm the Cloudflare account, staging access policy, public HTTPS origin, spending limit and alert recipient. Use separate staging and production TURN keys. Keep API deployment permission scoped to the intended account.
2. In Cloudflare Realtime, create the staging TURN key. In apps/duo-worker use `bunx wrangler secret put TURN_KEY_ID --env staging` and `bunx wrangler secret put TURN_KEY_API_TOKEN --env staging`. Use the interactive prompts. Never put either value into a Vite variable, issue or log.
3. Set the repository variable CLOUDFLARE_ACCOUNT_ID. The workflow prefers DUO_STAGING_API_TOKEN and falls back to the shared repository deployment secret CLOUDFLARE_API_TOKEN. Staging uses its own Worker TURN secrets. Run Two-phone pilot manually from main with deploy_staging selected. The separate production step uses the production build and credentials. Record the deployment version, asset build commit and namespace. Verify the intended origin serves the app and that the room route rejects wrong-origin writes.
4. Verify the device matrix and cohort thresholds in [STATUS.md](STATUS.md). Record every valid attempt, including failures. With developer mode enabled the lobby reports coarse path, pairing time from the pairing notification, sent application bytes, peak queue, drops and reconnects. Measure tap-to-ready separately. Record only aggregates. Never attach raw SDP, ICE stats, invite links, room IDs, browser traces or player actions.
5. For a controlled relay drill, build with `VITE_DUO_RELAY=true bun run build:pilot`, then deploy that build to staging from apps/duo-worker with `bunx wrangler deploy --env staging`. Check relay on both clients. Repeat with UDP restricted. Restore the normal pilot build and confirm direct connections still work. Do not mix forced-path results into ordinary pairing rates.

## Costs and incident response

- Inspect Cloudflare Realtime egress and Workers and Durable Objects usage separately. Configure alerts against 50%, 80% and 100% of shared free egress and the agreed paid budget. Client byte totals exclude protocol overhead. Use provider billing data for costs.
- Watch 403, 409, 410, 429 and 503 rates by route template. Investigate spikes in issuance relative to successful joins. Source rate limits are regional and cannot guarantee a spending cap. Never export raw request paths or request bodies.
- For suspected abuse, set ICE to stun to stop issuing new TURN credentials while allowing direct attempts. Set ROLLOUT to 0 to block new hosts. Deploy the changed environment and verify both actions. Rotate the key pair together and retire the old key after credentials drain. Existing credentials can last 130 minutes.
- Remove a failing slug from GAMES and the web build allowlist. Redeploy matching assets and Worker. Existing peers can keep playing directly. Keep the two-hour room limit in mind when draining. If privacy or outcomes are affected, halt rollout immediately and ask testers to leave active rooms.

## Rollout and rollback

The Two-phone pilot workflow publishes production after verification on relevant pushes to main or manual dispatch with deploy_production. It uses CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, DUO_PRODUCTION_TURN_KEY_ID and DUO_PRODUCTION_TURN_KEY_API_TOKEN. Missing credentials or failed TURN issuance stop publication. Only this workflow publishes w3games-two-player.apis.workers.dev. Keep two-player out of the static publisher to protect signaling and TURN.

Run `bun run build:production` from apps-games/two-player. This reads the nine Quick pair games from the production Worker configuration and enables shared rooms for 2–5 players. The shared catalog supports 24 games for two and two games for larger rooms. Verify the assets and use `bunx wrangler deploy --env production --dry-run` from apps/duo-worker. Check that the production TURN pair is present and the namespace is independent before deploying. Never deploy a staging or offline bundle to this Worker.

The release owner approved 100% host admission for these nine games on 2026-12-28 and will manage billing alerts separately in Cloudflare. This overrides the proposed gradual rollout. Physical testing and a hosted rollback drill remain outstanding. The isolated local rehearsal closed new room admission with ROLLOUT=0 and PARTY_MAX=0, drained a Quick pair room, verified prior build 1f3868c0 and restored the current release using the same local namespace. ROLLOUT alone controls only Quick pair. For a future partial rollout, the 30-day host cohort cookie controls admission and guest joins bypass sampling.

Before a release, record the last known good Worker version, deployment configuration and web commit. Rehearse on staging by setting ROLLOUT to 0, draining rooms and redeploying the previous compatible build and config against the same namespace. Preserve migration history. Verify both local modes, QR join, turn, reconnect and leave before reopening. Never roll back across an incompatible storage migration. Forward-fix the Worker with admission closed in that case.
