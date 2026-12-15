---
epic: 30-roblox
task: 03-pocket-biome
status: pending
commit_scope: roblox
depends_on: []
estimate: XL
owner: agent
---

# Pocket Biome Roblox slice: Mossling

## Goal

Build one playable roblox-ts terrarium slice around Mossling, the existing first
plantable species. The existing Flutter app and pure Dart rules package are
reference material only; create a separate Rojo project under
`apps-roblox/pocket-biome/`.

## Context

- Read `.agents/games/pocket-biome/product.md`, `economy.md`,
  `decisions-log.md`, `open-questions.md`, and
  `docs-internal/gaming/handoffs/pocket-biome.md` before implementation.
- Preserve the existing six-pot habitat layout and Mossling planting and
  elapsed-time growth rules. Record Roblox-specific interaction and timing
  adaptations in the game README.
- Keep plant state authoritative on the server for the active session.
  Persistent saves and cross-session progression are deferred.
- Keep all new TypeScript source, assets, Bun package files, Rojo project files,
  and tests under
  `apps-roblox/pocket-biome/`.

## Setup and verification

From the game directory:

```sh
cd apps-roblox/pocket-biome
bun install --frozen-lockfile
rokit install
bun run check
```

Add executable assertions in `tests/*.test.js`. Each game has its own package,
lockfile, and local Rojo version. Do not publish the experience or require
credentials for the local verification gate.

## Acceptance criteria

- The game package builds independently with `bun run build` and creates
  `build/pocket-biome.rbxlx`.
- A player can plant a Mossling seed into a habitat pot, observe its growth over
  elapsed time, and inspect or harvest it according to the existing rules.
- Plant state is authoritative on the server for the active session.
- Deterministic rules that do not require Roblox engine objects have Bun tests.
- Other species, breeding, decorations, visits, gifting, reminders, and
  persistent saves are explicitly out of scope.
- Roblox publishing and live service configuration are not part of this task.

## Commit

`feat(roblox): build Pocket Biome experience [30-roblox/03]`
