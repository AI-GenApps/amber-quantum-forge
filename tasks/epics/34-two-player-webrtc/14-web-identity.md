# Optional web player identity

## Scope

- [x] Keep guest play available without an account. Show account actions under Settings on the web only. Keep the existing web hostname as the production relying party. Separate the staging origin and its storage.
- [x] Create a discoverable passkey with user verification. Copy the guest profile and favourites on creation. Sign in on a second device with the same passkey. Restore the original device’s guest data on sign-out.
- [x] Sync name, avatar, colour, favourites and the 12 most recent distinct game titles. Changes save online. Read on sign-in, reload, focus, reconnection or Refresh. Reject stale profile revisions. Apply favourite changes per title.
- [x] Keep room identity, invites, seat credentials, moves, scores, private hands, theme and analytics consent separate. Require a new passkey verification for deletion. Describe storage, sign-out and deletion in the help and privacy pages.
- [ ] Deferred physical check with two real devices. Test a synced passkey and a browser-provided nearby phone prompt where available. Do not start a mobile release.

## Operations

The Worker uses SimpleWebAuthn and the additive v3-players migration. Each account has a separate SQLite-backed Durable Object. Single-use challenges expire after two minutes. Server sessions use hashed tokens, expire after 30 days and are capped at ten per account. Losing all access to the single passkey makes the account inaccessible. There is no email reset or second independent credential yet.

Use the same hostname for the life of the web account. A domain change needs an explicit credential migration plan. Keep the PlayerAccount class, namespace and migrations when rolling back UI changes. Unset IDENTITY_ORIGIN to stop account requests during an incident. Guest play remains available. Do not copy production data into staging.

## Verification

From apps-games/two-player run `bun run build:production` and `bun run e2e:pilot identity.spec.ts navigation.spec.ts`. The identity suite uses localhost on port 8793 with synthetic WebAuthn credentials in isolated Chromium contexts. Verify cancellation, cross-device sign-in, guest isolation, stale revisions, recent games, favourites, sign-out, deletion and rejection of unauthorised requests. Run Worker tests and dry runs for staging and production before deploying.

Local evidence on 28 December 2026 covered 70 workspace typecheck tasks, 42 Worker tests, the production build and theme isolation, and eight Chromium cases across identity, navigation and rooms. Both Worker deployment dry runs passed. The combined browser run used an alternate local port because another checkout was serving 8793.

The web dependency contract includes the pinned SimpleWebAuthn browser client used in Settings. Keep the exact-version checks for external packages.
