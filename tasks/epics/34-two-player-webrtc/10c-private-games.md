---
status: in-progress
commit_scope: two-player
depends_on: ["06"]
---

# 10c — Private information audit
Release C implements these games through the [server-owned shared room](../39-private-games/STATUS.md). The restrictions below still apply to peer-to-peer Quick pair.

- [x] Review the existing seat projections and identify private fields.
- [x] Reject every local-only game at room creation, game selection and peer negotiation, even if a browser tries to opt in.
- [ ] Before enabling each game, define a strict view and inspect every guest frame during play, recovery, results and rematch. Check both player orders.
- [ ] Resolve the runner handoff for private games without showing a pass-device overlay. Keep the local handoff intact.
- [ ] Keep Poker disabled pending a separate design for the shared table and extra bot seats.

| Games | Review and required checks |
| --- | --- |
| Card Chase | The view exposes the draw count, shown card and discard pile. Never send the draw order or RNG state. |
| Pair Flip | A face-down card has only its state. Check symbols during mismatches and ensure history cannot reveal unflipped cards. |
| Mystery Faces and Animal Quiz | Both use the same deduction engine. Only the player's own secret is visible during play. Permit both choices in the reveal only after the round ends. |
| Fleet Hunt | Show only the player's fleet, public shots and sunk rival ships. Test partially hit ships, placement and recovery. |
| Poker | A shared table with more than two seats needs independent rules for spectators, private cards and bots. |

The friend runner sets holdFor after a private turn changes seats. A future adapter must project each seat independently, release the hold on the host and verify input ownership after recovery. The current pilot excludes these games before a match can be created.
