# Release C · Server-owned tables

- [x] 01 · Isolate private information in the party Durable Object, verify player-specific projections, legal moves, recovery, results and rematches.

Use the shared room, membership approval and start barrier. No spectators, bots, stakes or purchases. One round or hand per result. The authenticated socket determines the seat. The server alone shuffles, validates moves, computes outcomes and projects each seat. Reject stale generations, revisions and move numbers. Never include a private view in peer channels, saved checkpoints or analytics. Check each hidden field and play through independent browsers. Keep the nine Quick pair adapters separate.

Covered Poker for 2–5 people and Pair Flip, Card Chase, Fleet Hunt, Animal Quiz and Mystery Faces for two. Poker ranks the final chip stacks after one hand, rotating the dealer on rematch. Tied leaders count as a draw. Folded cards stay hidden from rivals. Room standings remain casual host-maintained scores. A lost connection pauses play and requires renewed consent to resume.

Worker tests cover both opening seats, partial ships, draw piles, face-down symbols, final reveals, stale inputs, invalid raises, all-ins, hidden folded hands and chip conservation. Browser coverage includes two independent hands, same-hand recovery, dealer rotation, a rematch and loading every private board. Physical devices remain a separate check.
