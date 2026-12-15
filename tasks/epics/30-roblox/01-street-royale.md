---
epic: 30-roblox
task: 01-street-royale
status: pending
commit_scope: roblox
depends_on: []
estimate: XL
owner: agent
---

# Street Royale Roblox slice: Parcel Hop

## Goal

Build one playable roblox-ts Roblox mission slice: Old Town delivery mission
`d1-m01`, Parcel Hop. The existing City Drive web project is reference
material only; this task creates a separate Rojo project under
`apps-roblox/street-royale/`.

## Context

- Read `.agents/games/city-drive/product.md`, `economy.md`, `decisions-log.md`,
  `open-questions.md`, and the relevant City Drive task/status handoffs before
  deciding what maps directly to Roblox.
- Preserve the documented Parcel Hop route, delivery objective, timer, damage
  rule, and star thresholds. Record Roblox-specific control and mission-flow
  adaptations in the game README.
- Keep mission results authoritative on the server for the active session.
  Persistent saves and cross-session progression are deferred.
- Keep all new TypeScript source, assets, Bun package files, Rojo project files,
  and tests under
  `apps-roblox/street-royale/`.

## Setup and verification

From the game directory:

```sh
cd apps-roblox/street-royale
bun install --frozen-lockfile
rokit install
bun run check
```

Add executable assertions in `tests/*.test.js`. Each game has its own package,
lockfile, and local Rojo version. Do not publish the experience or require
credentials for the local verification gate.

## Acceptance criteria

- The game package builds independently with `bun run build` and creates
  `build/street-royale.rbxlx`.
- A player can start, drive, and complete or fail the Parcel Hop mission, then
  see a mission result based on the documented timer and damage rules.
- Vehicle controls and mission results are validated by the server for the
  active session.
- Deterministic rules that do not require Roblox engine objects have Bun tests.
- The additional mission catalog, other districts, garage, unlock economy, and
  persistent saves are explicitly out of scope.
- Roblox publishing and live service configuration are not part of this task.

## Commit

`feat(roblox): build Street Royale experience [30-roblox/01]`
