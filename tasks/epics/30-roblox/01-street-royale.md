---
epic: 30-roblox
task: 01-street-royale
status: completed
commit_scope: roblox
depends_on: []
estimate: XL
owner: agent
---

# Street Royale Roblox: social Parcel Hop expansion

## Goal

Expand the Parcel Hop Roblox pilot with more data-driven routes and cars, server-local ghost rivals, durable progression, and a phone-sized HUD while keeping mission outcomes server-authoritative.

## Scope and constraints

- Keep all game changes under apps-roblox/street-royale and this task file. Do not change the shared epic STATUS file.
- Keep mission results, wallet awards, progression and best scores server-owned through the shared Roblox progression service and Roblox DataStores.
- Use only same-server rival snapshots. Keep replicated rival data bounded for 50 players. Do not add cross-server ghost records or external services.
- Keep Roblox Chat and PlayerList enabled and use the platform chat experience.
- Do not publish or edit a live Roblox experience. Document that private servers can only be enabled after the experience is public.

## Implementation checklist

- [x] Convert route rotation, HUD labels and route markers to the route catalog; add six distinct delivery routes and tests.
- [x] Add a data-driven vehicle catalog with one free car and four purchasable cars, apply the owned equipped car on the server, and test selection rules.
- [x] Award coins and record best route scores only on server-validated mission completion; add durable once-per-day claims, an idempotent 500-coin developer product, and a 2× earned-coins pass.
- [x] Broadcast bounded same-server rival snapshots every 0.25 seconds and smoothly interpolate at most four active ghost cars with one shared client frame loop.
- [x] Enable Chat and PlayerList, improve phone HUD and touch button readability, and wire action, success and miss audio cues.
- [x] Update the proposed Roblox listing description and release notes with saved progression and private-server constraints.
- [x] Add deterministic tests for route rotation, vehicle selection, right/left driving direction, ghost snapshot limits and request throttles.
- [x] Run package tests and build checks after the shared progression compile issue was resolved.

## Proposed listing description

Race six delivery routes along the sunset coast. Collect parcels, steer around hazards, and chase up to four drivers from your server. Earn coins, claim a daily reward, set route records, and equip cars with different handling. Your profile saves your coins, cars, and best scores. Chat and the player list stay available for your crew.

## Verification

Run `bun run check` from `apps-roblox/street-royale`, then run the repository `bun run check` and `bun run check:max-lines` from the repository root.

Verification passed: `bun run check` reports 22 tests and 131 assertions, then compiles with `rbxtsc` and builds the Rojo place. The repository `bun run check` passed across 3,876 files with existing warnings, and `bun run check:max-lines` passed.

Studio phone playthroughs verified by the Roblox owner: the first route completed with two stars and 64 coins; the daily reward granted 50 coins once, and a second claim granted no extra coins. An 11-input rapid burst accepted eight requests under the server input limit. Steering direction has a deterministic test: right turns advance toward positive X, and left turns toward negative X.

## Progression and commerce

Player profiles and daily claim state use Roblox DataStore. The shared best-score board uses Roblox OrderedDataStore. The 500-coin developer product and 2× earned-coins pass remain disabled until their IDs are configured; both ID constants are currently `0`. Studio uses isolated in-memory data and does not write production records. Receipt processing stores purchase IDs durably so repeated receipt delivery cannot grant the bundle twice.

## Release blocker

Before transactions are enabled, configure the product and pass IDs in the published experience and verify receipt replay, pass ownership, daily-claim repeat behavior, profile saves, and the OrderedDataStore board in live servers. Complete listing, icon, thumbnail, age guidance, privacy, and experience-access review. Roblox requires an experience to be public before private servers can be enabled, so private-server setup follows public release.
