---
epic: 27-chess-accounts
task: T06-game-services-later
status: parked
commit_scope: chess
depends_on: [T05]
estimate: L
owner: agent
---

# T06 Later: Game Center and Play Games leaderboards

Parked until after 1.1. Use Game Center (iOS) and Google Play Games Services (Android) for leaderboards
(rating, puzzle streaks) and achievements, linked to the main account rather than used as the identity.
Game Center identity can be verified server-side with `fetchItems(forIdentityVerificationSignature:)`;
Play Games v2 provides a server auth code. Needs a Play Games application id from Play Console and
Game Center enabled in App Store Connect.
