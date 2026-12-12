---
epic: 27-chess-accounts
task: T02-server
status: done
commit_scope: chess
depends_on: []
estimate: M
owner: agent
---

# T02 Server: account status, deletion and test-player support

## Goal

The backend supports linked accounts and in-app deletion. Linking itself needs no server change
(same Firebase uid; `/api/auth/exchange` upserts the new provider), so this task is small.

## Checklist

- [x] Profile response (`GET /api/games/chess/...profile`) includes `account: { kind: "guest" | "apple" | "google" }`
      from the session's provider, so the client can show "Saved with Apple".
- [x] Do not store email or name for chess beyond what `upsertUserForFirebaseIdentity` already does;
      check what it stores for Apple "Hide My Email" and Google, and document it (feeds T04 privacy answers).
- [x] `DELETE /api/games/chess/account` (authenticated): in one transaction remove the chess player
      (or anonymise: nickname "Deleted player", detach uid) so opponents' history stays readable; cancel
      open quick-match tickets and rooms; forfeit an active game; revoke all refresh tokens of the user;
      delete the platform user rows that only this game created; then delete the Firebase user with
      firebase-admin. Idempotent. Rate limiting not added: the repo has no shared limiter for chess routes, the call needs a valid API token and the first success destroys the identity (open question for the owner).
- [x] Prefer no migration. If anonymising needs a nullable column or a flag, stop and ask the owner.
- [x] Tests: deletion happy path, active game forfeits, opponent history shows "Deleted player",
      second call is a no-op, test players (`chess-test:`) can be deleted too.
- [x] `chess-admin` CLI: `delete --as <handle>` uses the new endpoint (exercises it end to end).
