# Dress Rehearsal — Riviera Runway

A Roblox styling game set in a Riviera atelier. Players build six-piece outfits for six authored client briefs, earn stars for meeting each brief, and unlock fixed wardrobe pieces with earned coins. The closet has 33 data-driven garments across six outfit slots.

The server validates each choice and score. A player's current brief, outfit, best star tier for each brief, coin balance, and owned pieces save through Roblox DataStores in the shared progression service. Studio uses isolated memory-only data and does not write production DataStores.

Players can open the Community Runway to browse the latest completed look from each player in the current server and cast one vote per look. The runway and votes are server-local and clear when a look is replaced, its owner leaves, or the server closes. The experience supports the built-in Roblox chat and player list, desktop controls, and touch-sized buttons. Earned coins unlock fixed items directly; there are no paid random rewards.

## Proposed Roblox listing

**Title:** Dress Rehearsal: Riviera Runway

**Description:** Style a Riviera look across six client briefs with 33 wardrobe pieces. Earn stars and coins, grow your closet, and share your finished outfit on the Community Runway with players in your server. Vote for other looks, save your fitting progress, and play on desktop or touch.

## Progression and commerce

Profiles and daily claims use Roblox DataStore, and the global best-star board uses Roblox OrderedDataStore. The 500-coin developer product and 2× earned-coins pass stay disabled while `COIN_BUNDLE_PRODUCT_ID` and `DOUBLE_EARN_PASS_ID` are `0`. Receipt processing records purchase IDs durably to prevent duplicate grants. No live place or monetization settings were changed for this implementation.

## Build and test

From this directory, install the pinned dependencies and Rojo tool, then run the project check:

```sh
bun install --frozen-lockfile
rokit install
PATH=$HOME/.rokit/bin:$PATH bun run check
```

The check runs the game-rule, wardrobe, persistence, rate-limit, and runway-voting tests, including the six-brief and 33-piece catalog checks. It compiles the roblox-ts client/server/shared code and builds `build/dress-rehearsal.rbxlx`.

## Owner release checklist

- Create the Roblox experience and place under the intended owner account, then publish this place privately from Studio.
- Set the experience title, listing description, genre, supported devices, privacy, and Roblox content/age questionnaire; add the experience icon and thumbnails.
- Play all six briefs on desktop and touch. Check all 33 catalog pieces, scoring, retrying a brief, persistence after rejoin, and voting for another player's look.
- Verify a crowded server remains readable with up to 50 players and that each player has one active runway look.
- Configure the place to be public before enabling Private Servers. Roblox requires an experience to be public before Private Servers can be enabled, so private-server rollout is blocked until the public launch.
- Configure and verify the 500-coin developer product, the 2× earned-coins pass, receipt replay, daily-claim repeat behavior, profile saves, and OrderedDataStore results before enabling purchases.
- Product and pass IDs remain zero placeholders; purchases stay disabled until the owner configures and tests live IDs.

## Private-server blocker

[Roblox Creator Hub: Private Servers](https://create.roblox.com/docs/production/monetization/private-servers) requires the experience to be public before Private Servers can be enabled. Keep the Private Server setting off until the owner publishes the experience publicly.
