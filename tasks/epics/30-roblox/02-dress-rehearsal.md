---
epic: 30-roblox
task: 02-dress-rehearsal
status: pending
commit_scope: roblox
depends_on: []
estimate: XL
owner: agent
---

# Dress Rehearsal Roblox slice: Harbour Lunch

## Goal

Build one playable roblox-ts Roblox styling challenge: Riviera Summer challenge
`riv-01`, Harbour Lunch. The existing web app and rules package are reference
material only; create a separate Rojo project under
`apps-roblox/dress-rehearsal/`.

## Context

- Read `.agents/games/dress-rehearsal/product.md`, `economy.md`,
  `content-plan.md`, `decisions-log.md`, `open-questions.md`, and the completed
  web-game epic before deciding what maps directly to Roblox.
- Preserve the Harbour Lunch slot set, two challenge rules, completion check,
  harmony, and star contract. Record Roblox-specific interaction and scoring
  adaptations in the game README.
- Validate challenge completion and scoring on the server for the active
  session. Persistent saves and cross-session progression are deferred.
- Keep all new TypeScript source, assets, Bun package files, Rojo project files,
  and tests under
  `apps-roblox/dress-rehearsal/`.

## Setup and verification

From the game directory:

```sh
cd apps-roblox/dress-rehearsal
bun install --frozen-lockfile
rokit install
bun run check
```

Add executable assertions in `tests/*.test.js`. Each game has its own package,
lockfile, and local Rojo version. Do not publish the experience or require
credentials for the local verification gate.

## Acceptance criteria

- The game package builds independently with `bun run build` and creates
  `build/dress-rehearsal.rbxlx`.
- A player can place pieces into the Harbour Lunch look, satisfy or miss its
  rules, and receive a result using the documented harmony and star rules.
- Challenge validation and results are authoritative on the server for the
  active session.
- Deterministic rules that do not require Roblox engine objects have Bun tests.
- The other challenges, full closet, campaign, daily generator, gallery,
  economy, and persistent saves are explicitly out of scope.
- Roblox publishing and live service configuration are not part of this task.

## Commit

`feat(roblox): build Dress Rehearsal experience [30-roblox/02]`
