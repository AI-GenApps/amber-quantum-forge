# Relay runbook

Operations guide for the match relay (`relay.zyberstudio.com`) and the go-live of epic 33. Design: [Match service](../architecture/match-service) and [Match relay](../architecture/match-relay). Variables: [Environment variables](02-env-vars). Database: [Database](03-database).

Everything here is a human step: the owner provisions the VPS, DNS, TLS, the database role and the secrets, and applies the production migrations.

## 1. Provision the VPS

1. A small Linux VPS (1 vCPU and 1 GB RAM carry thousands of idle sockets). Install Docker Engine and the compose plugin. Use a non-root deploy user in the `docker` group.
2. Firewall: allow inbound **443 (TCP and UDP) and your SSH port only**. Port 80 stays closed: Caddy gets its certificate with the TLS-ALPN challenge, which needs 443 alone.
3. DNS: an `A` record (and `AAAA` if the VPS has IPv6) `relay.zyberstudio.com` pointing at the VPS. Leave the record unproxied (DNS only) if the zone is on Cloudflare, otherwise the TLS-ALPN challenge fails.
4. The relay image is `ghcr.io/ai-genapps/match-relay`. If the package is private, run `docker login ghcr.io` once on the VPS with a personal access token that has `read:packages`; if it is public, nothing is needed.

## 2. Postgres role for the relay

The relay needs its own least-privilege role on a **direct** (non-pooled) connection. `LISTEN` and session advisory locks do not work through a transaction-mode pooler. On Neon use the endpoint without `-pooler` in the host name.

Run once as the database owner, after migration 0018 exists (replace the password):

```sql
CREATE ROLE match_relay LOGIN PASSWORD '<generated, 32+ characters>';
GRANT CONNECT ON DATABASE <database> TO match_relay;
GRANT USAGE ON SCHEMA public TO match_relay;
GRANT SELECT ON match_deadlines TO match_relay;
GRANT SELECT, INSERT, UPDATE ON relay_heartbeats TO match_relay;
```

`SELECT` on `relay_heartbeats` is included because the upsert reads the conflicting row. The role has no access to any other table. `LISTEN`, `pg_try_advisory_lock` and reading `pg_locks` need no grant.

Check it: connect as `match_relay`, `SELECT count(*) FROM match_deadlines;` works, `SELECT * FROM ludo_players LIMIT 1;` fails with permission denied.

Set `DATABASE_URL` for the relay to the direct connection string of that role: user `match_relay`, its password, the direct (non-pooled) host, your database name and `sslmode=require`. Do not reuse the API's connection string.

## 3. Secrets

Generate these values and keep them in your secret manager:

```bash
openssl rand -hex 32   # MATCH_RELAY_HMAC_SECRET
openssl rand -hex 32   # MATCH_RELAY_TOKEN_SECRET
openssl rand -hex 32   # CRON_SECRET (only if not already set)
```

`MATCH_RELAY_HMAC_SECRET` and `MATCH_RELAY_TOKEN_SECRET` must be **identical on Vercel and on the relay**. Rotation: set the new value on the relay and on Vercel together (a mismatch makes signed requests fail with 401 and tokens fail to verify until both agree); open sockets are unaffected, new connections need a new token.

Variable lists: Vercel (API) and relay (VPS `.env`) are in [Environment variables](02-env-vars). On the VPS copy `deploy/relay/` to `/opt/match-relay`, create `.env` from `.env.example` (`RELAY_DOMAIN`, `ACME_EMAIL`, `DATABASE_URL`, `MATCH_API_BASE_URL`, the two secrets, `RELAY_INSTANCE_ID`) and restrict it: `chmod 600 .env`.

## 4. Deploy the relay

Deploy workflow: `.github/workflows/deploy-relay.yml` builds the image on every change to `apps/relay`, `packages/match-core` or `deploy/relay`. On `main` it pushes `ghcr.io/ai-genapps/match-relay:<sha>` and `:latest`. To make it roll out by itself, add the repository secrets `RELAY_SSH_HOST`, `RELAY_SSH_USER`, `RELAY_SSH_KEY` and `RELAY_SSH_KNOWN_HOSTS` (`ssh-keyscan -t ed25519 <host>`); the variable `RELAY_DEPLOY_DIR` overrides `/opt/match-relay`. Without them, deploy by hand:

```bash
cd /opt/match-relay
RELAY_IMAGE_TAG=<sha or latest> docker compose pull
RELAY_IMAGE_TAG=<sha or latest> docker compose up -d
docker compose ps          # relay "healthy", caddy "running"
docker compose logs -f relay
```

Checks from your laptop: `curl -fsS https://relay.zyberstudio.com/healthz` and `curl -fsS https://relay.zyberstudio.com/readyz` (the latter reports `"leader": true` on the leader). The relay refuses to start with an invalid or missing variable and lists every problem (secrets are not echoed).

Docker builds and the deploy workflow are verified by CI only; nothing in the repository has run them on a VPS yet. Do the first deploy at a quiet time.

## 5. Rollout order

Each step is safe to stop at. Do not skip ahead; every later step assumes the earlier ones.

1. **Migrations.** Apply `0018_match_service.sql`, `0019_ludo_persona.sql` and `0020_chess_match_service.sql` (in that order, after `0017`) with `bun run --cwd packages/db db:migrate` against production, **before** deploying the API. The API selects the new columns on every Ludo and Chess read and write and fails without them. Deploy the Firestore rules (`firebase deploy --only firestore:rules`, see the Ludo release checklist) in the same window as the API: the new rules and the new API both have to be live for the Ludo Firestore mirror to work; until then Ludo clients fall back to polling.
2. **Flags off.** Read the current flags (`GET /api/config/feature_flags`), then `PUT /api/config/feature_flags` with the **whole object** (a PUT replaces it) and `ludoRealtimeRelay: false`; leave `chessRealtimeRelay` absent or `false`. Both flags are kill switches that only matter once `match_relay` is advertised in step 5.
3. **API with relay secrets, relay URL still unset.** Set `MATCH_RELAY_HMAC_SECRET`, `MATCH_RELAY_TOKEN_SECRET`, `MATCH_RELAY_PUBLIC_WS_URL=wss://relay.zyberstudio.com/v1/ws` and `CRON_SECRET` on Vercel, leave `MATCH_RELAY_URL` unset, and deploy. Nothing changes for players: no publishing, no discovery, the relay-token route answers 503. The advance endpoint is now ready. Check that `GET /api/config/app-metadata` has no `match_relay`, and that the Vercel cron `sweep-deadlines` runs (200 in the function logs).
4. **Relay up.** Deploy the relay (section 4). It wins the advisory lock, listens for deadline changes and starts calling the advance endpoint when a deadline falls due. That is scheduler-driven advance, and there is no separate switch: the relay advances deadlines from the moment it is leader. Open `/admin/multiplayer`: the relay panel must show one instance, leader, heartbeat age under 45 s, scheduler lag p95 well under a second, and the cron share of advances must fall towards zero over the next hour. If the relay advances nothing (no `relay_advance` events), check `MATCH_API_BASE_URL`, the HMAC secret on both sides and `docker compose logs relay` for `advance_rejected`.
5. **Publishing and discovery.** Set `MATCH_RELAY_URL=https://relay.zyberstudio.com` on Vercel and redeploy. The API now publishes frames to the relay and `match_relay` appears in `app-metadata`. Clients still stay off the relay: `ludoRealtimeRelay` is `false` and `chessRealtimeRelay` is not `true`. In the API logs `match_relay_publish_failed` must not appear (`match_relay_misconfigured` means one of the four relay variables is missing).
6. **Chess clients.** Set `chessRealtimeRelay` to `true` (whole object again). Clients read the flag at most every 5 minutes. Watch the admin page and play a quick match yourself.
7. **Ludo clients.** The relay client ships in the Flutter release that includes epic 33 milestone 7, so first do the device QA (two phones, a private room and a free match, airplane-mode reconnect), release the app, then remove `ludoRealtimeRelay: false` (or set it `true`): Ludo follows the server, so with the relay configured no other flip is needed.

Moving to step 6 or 7 needs a quiet admin page: relay healthy, cron share under 20%, no growing "deadlines overdue" figure.

## 6. Rollback

Quickest first:

- **Clients off the relay, instantly:** set `chessRealtimeRelay` to `false` and `ludoRealtimeRelay` to `false` (whole object). New matches use the Vercel socket and Firestore plus polling; running Chess matches switch when their relay link fails.
- **Stop publishing and discovery:** unset `MATCH_RELAY_URL` on Vercel and redeploy. `match_relay` disappears from `app-metadata`, the relay-token route answers 503, and the API stops contacting the relay. Games run as before the epic. Sockets that are already open go quiet and the clients' polling and quiet-resync take over.
- **Stop timers:** `docker compose stop relay` on the VPS (or `docker compose down`). Deadlines are then advanced by the Vercel cron every minute, and by lazy updates on reads. Unsetting `MATCH_RELAY_URL` alone does not stop the relay advancing deadlines; remove `MATCH_RELAY_HMAC_SECRET` from Vercel only as a last resort (the advance endpoint then answers 503 and the relay retries and gives up).
- Migrations are additive and stay in place. Do not roll back `0018` to `0020` once the API that uses them is live.

Rolling back the relay image: `RELAY_IMAGE_TAG=<previous sha> docker compose up -d`.

## 7. Monitoring

Open `/admin/multiplayer` (admin sign-in required; ranges 1 h, 24 h, 7 d).

| Signal | Healthy | Act when |
| --- | --- | --- |
| Relay status | `healthy`, one leader | `degraded` or `none`: see the checklist below |
| Heartbeat age | under 15 to 20 s | over 45 s marks the instance stale |
| Cron share of advances | near 0% | 20% or more (with 10+ advances) means the relay is missing deadlines or is down |
| Scheduler lag p50 / p95 | well under 1 s | p95 over a few seconds: relay host or API slow |
| Deadlines overdue | 0 | Growing: nothing is advancing; check relay and cron |
| Sockets, rooms, timers armed | follow player count | Sockets at the limit (`RELAY_MAX_SOCKETS`, 5000): raise it or add a second instance |
| Bot-fill rate, wait-to-match p50/p90 | stable day over day | A jump in bot fill with a steady player count means matchmaking slowed |

Logs: the relay writes one JSON line per event to stdout (`docker compose logs`); the API writes `relay_advance`, `cron_advance`, `match_advance_failed`, `match_sweep_advance_failed`, `match_relay_publish_failed` and `match_relay_misconfigured`. Telemetry rows older than 90 days are pruned by the daily cron.

## 8. Incident checklist

1. **Relay down or no leader** (admin says `none` or `degraded`, heartbeats stale). `docker compose ps` and `docker compose logs --tail 200 relay` on the VPS. Restart with `docker compose up -d`. Players are not blocked: cron advances every minute and clients poll. If it does not recover in a few minutes, roll back sockets (clients off the relay) so nobody waits on a dead socket.
2. **Two leaders or none.** Only one instance holds `pg_try_advisory_lock`. Two running instances is fine (one stands by). If none leads, check that nothing holds the lock through a pooler: `DATABASE_URL` must be the direct endpoint.
3. **Advances rejected.** `advance_rejected` in the relay log with 401 means the HMAC secrets differ or the clock skew is over 60 s (check `timedatectl` on the VPS); 503 means `MATCH_RELAY_HMAC_SECRET` is missing on Vercel.
4. **Cron share rising.** The relay is up but deadlines still reach the cron: check the lag, API response times and `advance_gave_up` lines.
5. **Players report moves arriving late.** Check publish failures in the API log. A tripped circuit breaker skips publishing for 30 s; clients resync from the HTTP snapshot on silence (Chess after 12 s, Ludo through its poll).
6. **TLS or DNS.** `curl -v https://relay.zyberstudio.com/healthz`; `docker compose logs caddy`. Port 443 must be reachable and the DNS record unproxied.
7. **Bots appear to misbehave** (too many, wrong match type). Never in rated or coin matches. Check the bot-fill rate in the admin page. `CHESS_BOT_FILL_DISABLED=1` switches Chess bots off; Ludo has no off switch (`LUDO_MATCHMAKING_BOT_FILL_SECONDS` only changes the wait), so stopping Ludo bot fill needs a code change.
8. After any incident write what happened in the epic status file and fix the runbook if a step was wrong.
