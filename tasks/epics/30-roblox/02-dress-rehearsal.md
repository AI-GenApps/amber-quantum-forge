---
epic: 30-roblox
task: 02-dress-rehearsal
status: completed
commit_scope: roblox
depends_on: []
estimate: XL
owner: agent
---

# Dress Rehearsal Roblox: Riviera Runway

## Goal

Build the complete roblox-ts adaptation of Dress Rehearsal as a Roblox styling game. It includes six authored briefs, 33 wardrobe pieces across six slots, server-validated scoring, saved progression, and a Community Runway for the current server.

## Scope and constraints

- Keep game changes under `apps-roblox/dress-rehearsal` and this task file. Do not edit shared epic status files.
- Keep outfit validation, scoring, coin awards, purchases, saved progression, and votes server-authoritative.
- Keep runway looks and votes server-local, with at most one active look per player and one vote per look. Reject self-votes.
- Keep Roblox Chat and PlayerList enabled. Support desktop controls and touch layouts.
- Use Roblox DataStore and OrderedDataStore only. Studio uses isolated memory-only profiles.
- Do not change a live Roblox experience or live monetization settings as part of this task.

## Implementation checklist

- [x] Add six data-driven client briefs and server-authoritative scoring across the six outfit slots.
- [x] Add and validate 33 fixed wardrobe pieces, including free absence options, and connect them to the progression shop catalog.
- [x] Save the fitting, best brief stars, coins, daily claim, and owned pieces through the shared Roblox progression service.
- [x] Add a same-server Community Runway with bounded requests, one current look per player, one vote per look, and self-vote rejection.
- [x] Add responsive desktop and touch controls, the progression launcher and shop, music cues and toggle, and built-in chat/player list.
- [x] Add deterministic coverage for brief rotation, the 33-piece catalog, scoring, saved session validation, rate limits, runway votes, persistence, and receipts.
- [x] Update the proposed listing and release gates, including commerce placeholders and the public-experience requirement for private servers.

## Proposed Roblox listing

**Title:** Dress Rehearsal: Riviera Runway

**Description:** Style a Riviera look across six client briefs with 33 wardrobe pieces. Earn stars and coins, grow your closet, and share your finished outfit on the Community Runway with players in your server. Vote for other looks, save your fitting progress, and play on desktop or touch.

## Verification

From `apps-roblox/dress-rehearsal`, run `bun run check`. From the repository root, run `bun run check` and `bun run check:max-lines`.

The game package check passes with 22 tests and 386 assertions, including exact counts for all six briefs and 33 wardrobe pieces. `rbxtsc` compiles the client/server/shared code, and Rojo builds `build/dress-rehearsal.rbxlx`. Codex verified in Roblox Studio’s iPhone 17 Pro emulator: a six-piece look received three stars and 18 coins, the runway preview opened, voting for the player's own look was rejected, and the landscape shop launcher did not cover the wardrobe cards. Root `bun run check` passed on 3,876 files with 19 warnings and one info; `bun run check:max-lines` passed. No live Roblox place or monetization settings were changed.

## Progression and commerce

Profiles and daily claims use Roblox DataStore; the global best-star board uses Roblox OrderedDataStore. The 500-coin developer product and 2× earned-coins pass remain disabled because `COIN_BUNDLE_PRODUCT_ID` and `DOUBLE_EARN_PASS_ID` are both `0`. Receipt processing durably records purchase IDs to prevent duplicate grants. Configure and test live IDs before enabling purchases.

## Release gates

- Configure and verify the developer product, game pass, receipt replay, daily-claim repeat behavior, profile saves, and OrderedDataStore results in a published test experience.
- Complete the Roblox content and age questionnaire, privacy and access review, listing, icon, and thumbnails.
- Roblox requires the experience to be public before Private Servers can be enabled. Enable the Private Servers setting only after public release.
