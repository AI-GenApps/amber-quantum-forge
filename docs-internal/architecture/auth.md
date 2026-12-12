# Auth Architecture

## Overview

Two-stage authentication: Firebase Auth handles identity verification, then we issue our own short-lived JWT + long-lived refresh token. All mobile API calls use the API JWT, never the Firebase ID token directly.

## Flow

```
Mobile App
  │
  ├─ 1. Sign in via Firebase (Google / Apple)
  │     → Firebase returns idToken (1h TTL)
  │
  ├─ 2. POST /api/auth/exchange  { idToken }
  │     ← { accessToken (JWT, 6h), refreshToken (opaque, 60d) }
  │
  ├─ 3. All API calls: Authorization: Bearer <accessToken>
  │
  └─ 4. When accessToken expires (or on 401):
        POST /api/auth/refresh  { refreshToken }
        ← { accessToken (new), refreshToken (new, rotated) }
```

## Tokens

### Access Token (API JWT)
- Format: HS256 JWT signed with `API_JWT_SECRET`
- TTL: 6 hours
- Payload: `{ sub: userId, email, isAdmin, iat, exp }`
- Stateless — no DB lookup on every request
- `isAdmin` from JWT claim; `requireAdmin` middleware trusts it directly

### Refresh Token
- Format: `rt1.<authId>.<64 hex chars>` — opaque to clients. `<authId>` is the `auth` row (one Firebase uid) the token was issued for; only `sha256(whole string)` is stored, so the id cannot be altered without the lookup failing
- Bound to one Firebase uid: `/refresh` always re-issues an access token whose `sub`/`uid` is that row's `firebase_uid`, and only while that row still belongs to the token's `user_id`
- TTL: 60 days, rolling (reset to 60d on every successful rotation)
- Stored in DB table `auth_refresh_tokens`
- One rotation per use — old token is deleted, new token issued atomically

## Database: `auth_refresh_tokens` table

| column | type | notes |
|---|---|---|
| `id` | uuid PK | |
| `user_id` | uuid FK → users | |
| `token_hash` | text unique | sha256(rawToken) |
| `expires_at` | timestamptz | now + 60d, reset on rotation |
| `rotated_at` | timestamptz | updated on each rotation (DAU signal) |
| `revoked` | boolean | set true on explicit revoke |
| `created_at` | timestamptz | |

## Public vs Protected Endpoints

### Public (no auth required)

| Method | Path | Description |
|---|---|---|
| GET | /health | Health check |
| GET | /config/app-metadata | App config |
| POST | /auth/exchange | Firebase token → API JWT |
| POST | /auth/refresh | Rotate refresh token |
| POST | /auth/revoke | Revoke refresh token |

### Protected (`Authorization: Bearer <apiJwt>`)

| Method | Path | Description |
|---|---|---|
| POST | /auth/register-device | Register FCM token |
| DELETE | /auth/device/:fcmToken | Unregister device |
| GET | /auth/me | Current user profile |
| GET | /profile/* | Profile routes |
| PUT | /config/:key | Update config (admin only) |
| POST | /ai/chat | AI chat stream (epic 02) |
| POST | /chat/sync | Chat history sync (epic 02) |



### `POST /api/auth/exchange`
- Public (no auth required)
- Body: `{ idToken: string }`
- Calls `firebase-admin` `verifyIdToken`
- Upserts user in `users` + `auth` tables via `packages/api/src/lib/identity.ts`, keyed by Firebase uid first (see "User identity mapping")
- Creates refresh token record
- Returns `{ accessToken, refreshToken, expiresIn: 21600 }`

### `POST /api/auth/refresh`
- Public (no auth required)
- Body: `{ refreshToken: string }`
- Hashes incoming token, looks up in DB
- Validates: not revoked, not expired
- Resolves the bound `auth` row (`rt1.<authId>.…`); a legacy unbound token is accepted only for a real-email user with exactly one linked uid. Anything else (e.g. a legacy token on the old shared `''` row) is revoked and returns 401, and clients fall back to a fresh `/exchange`
- The new token's `admin` is re-derived for that uid from its live Firebase custom claims (`admin === true` only; `packages/api/src/lib/platform-admin.ts`, 60s cache, fails closed to `false`). `users.is_admin` is never used for tokens because several uids can share one real-email row
- Rotation is conditional on the presented hash, so a token can be rotated only once (a concurrent second refresh gets 401)
- Atomically deletes old record, inserts new record with new token + reset TTL
- Returns `{ accessToken, refreshToken, expiresIn: 21600 }`

### `POST /api/auth/revoke`
- Requires valid access token
- Body: `{ refreshToken: string }` (optional — if omitted, revokes all tokens for user)
- Marks token(s) as revoked
- Returns `{ ok: true }`

## User identity mapping

Every Firebase uid (anonymous or not) has its own `users` row:

- `/exchange` (and `register-device`) look up `auth.firebase_uid` first and use that uid's own `users` row.
- An email counts only when Firebase reports `email_verified === true`; an unverified email is treated as absent (synthetic email, no linking, no upgrade), which blocks pre-claiming someone else's address.
- A uid with a verified real email that has no row yet links onto the `users` row owning that email (pre-existing behaviour for e.g. Google + Apple with one address).
- An email-less uid (anonymous sign-in) gets a new row with the synthetic, undeliverable email `<uid>@firebase-uid.invalid` (`users.email` is `NOT NULL UNIQUE`). When it later links Google, the synthetic email is upgraded to the real one if no other row owns it. Synthetic emails are never exposed: access tokens and `/auth/me` report `email: null`.
- `/auth/me`, `/auth/device/:fcmToken`, `/chat/sync` and `/profile/*` resolve the caller's row the same way (uid first, verified real email as fallback).

Game backends (Ludo session/wallet/seats, the Ludo debug-admin check) key on the access token's `sub` (Firebase uid), never on `users.id`.

**Legacy data.** Before this mapping every email-less uid collapsed onto ONE `users` row with `email = ''`, and `/refresh` minted a token for the first `auth` row on that row — so a player could receive another anonymous player's uid. That row is now never returned as anyone's user; each legacy uid is moved off it (its `auth.user_id` repointed to a fresh per-uid row) on its next `/exchange`, and legacy refresh tokens pointing at it are revoked on use. No manual migration is required.

## Middleware: `requireAuth`

Located at `packages/api/src/middleware/auth.ts` after epic 01/05.

```
Authorization: Bearer <jwt>
  → verify HS256 signature with API_JWT_SECRET
  → check exp
  → set c.var.user = { userId, email, isAdmin }
```

No DB call. Token is self-contained.

## Admin Access

Admin status is embedded in the JWT `isAdmin` claim. To grant admin:

```bash
bun --cwd packages/api run grant-admin <uid>
```

This sets Firebase custom claim `admin: true`, which gets copied into JWT on next exchange.

Web admin sessions use a separate cookie flow (`apps/web/lib/admin-session.ts`) and are unaffected by this redesign.

## Security Notes

- Refresh tokens are stored hashed (sha256) — raw token is never persisted
- Access tokens are not revocable (short TTL mitigates this)
- `ADMIN_UIDS` env var provides bootstrap admin access before custom claims are set
- All token operations use parameterized queries via Drizzle ORM

## Ludo accounts

Ludo Vortex (`apps-native/games/ludo`) starts as a Firebase anonymous guest and exchanges the Firebase ID token for an API session.

- **Save progress:** Apple (iOS only, `sign_in_with_apple` with a SHA-256 nonce) or Google is *linked* to the anonymous user, so the uid and everything keyed on it stay. The app then force-refreshes the ID token and runs `/exchange` again.
- **Already used sign-in** (`credential-already-in-use`): the player chooses to switch to that profile or stay a guest. Data is never merged.
- **Sign out** and **deletion** end in a fresh anonymous guest; screens drop the previous player's wallet, daily reward and queued XP.
- **Delete account:** `DELETE /api/games/ludo/account` (API token). It deletes the player's Ludo rows in all three environments and anonymises what other players' matches reference, using a `deleted:` subject; coin escrow and free-play rewards never pay such a subject. Then `removeChessIdentity` applies the shared identity rule: a guest loses the platform rows and the Firebase user, an Apple or Google login keeps both because other games use it. Every step is idempotent; a failure returns `503 ludo_account_deletion_incomplete` and the client retries the same call.
- **iOS:** `ios/Runner/Runner.entitlements` carries Sign in with Apple; `scripts/games/xcodegen.ts` adds it to the generated project. Both bundle ids need the capability on their App ID.

## See also

- [Setup: Firebase](../setup/04-firebase.md)
- [Setup: Environment variables](../setup/02-env-vars.md)
- [Epic 01 status](../../tasks/epics/01-auth-redesign/STATUS.md)
