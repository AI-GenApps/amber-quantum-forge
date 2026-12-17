---
epic: 30-roblox
task: 03-pocket-biome
status: completed
commit_scope: roblox
depends_on: []
estimate: XL
owner: agent
---

# Pocket Biome Roblox slice: persistent social greenhouse

## Goal

Build a playable roblox-ts Pocket Biome experience under `apps-roblox/pocket-biome/`, adapting the six-pot garden for mobile touch, server social visits, and persistent progression.

## Context

- Product and rules references are in `.agents/games/pocket-biome/` and `docs-internal/gaming/handoffs/pocket-biome.md`.
- Keep Roblox gameplay state authoritative on the server. Persist garden state through the shared Roblox progression service and native DataStores; Studio progression is isolated in memory.
- Preserve six pots and elapsed-time growth. The fixed-rarity catalog contains eight flowers; rare flowers are unlocked through earned coins rather than randomized purchases.
- Players can visit gardens in the same server and leave one server-validated bloom vote per neighbor. Compost can be spent on one-time decorations.
- Reserve the shared progression launcher area. Keep chat and the player list available, show player avatars near their own gardens, and use on-screen touch controls for fixed-camera play.
- Roblox requires an experience to be public before private servers can be enabled. This launch requirement is documented in the package README.

## Setup and verification

From the game directory:

```sh
cd apps-roblox/pocket-biome
bun install --frozen-lockfile
rokit install
bun run check
```

The package gate runs executable Bun tests, roblox-ts compilation, and a Rojo place build. Repository CI and maximum-line checks run from the worktree root. Do not publish the experience or require credentials for local verification.

## Acceptance criteria

- [x] The package builds independently and creates `build/pocket-biome.rbxlx`.
- [x] Six pots support server-validated planting, watering, growth, and harvest for eight fixed-rarity flowers.
- [x] Garden pots, album, decorations, and progression restore across visits using the shared profile service.
- [x] Coins unlock catalog seeds; compost funds watering and a decoration sink. No paid random mechanics exist.
- [x] Players receive their own initial server plot snapshot and can visit/vote on other online gardens; duplicate and self-votes are rejected.
- [x] Game actions are rate limited, plot allocation is bounded to 50 slots, and persistence loading waits until the profile is ready or the player disconnects.
- [x] Mobile controls use readable touch targets, seed selection is clear, the initial camera frames the garden, and local procedural details preserve a visible play area.
- [x] Studio iPhone playtest verified picker and visit interactions; Mossling harvest awarded 2 compost, 4 coins, and album progress 1/8. Final scene verification showed the camera, welcome prompt, pickers, and visit list without runtime errors.
- [x] Package tests, roblox-ts compilation, and Rojo build pass. Repository checks are recorded with the commit.
- [x] The proposed Roblox listing description and public-before-private-server release blocker are documented in the package README.

## Commit

`feat(roblox): build Pocket Biome experience [30-roblox/03]`
