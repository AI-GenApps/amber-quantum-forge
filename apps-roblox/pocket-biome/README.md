# Pocket Biome

Pocket Biome is a persistent, social greenhouse for up to 50 players per server. Each garden has six pots and a collection album of eight fixed-rarity flowers: Mossling, Sunbud, Moonbell, Rosebud, Dewdrop Lily, Ember Poppy, Starbell, and Pearl Orchid. Planting and watering spend compost; harvesting adds compost and coins. Earned coins unlock seeds in the shop, and compost buys one-time garden decorations. There are no randomized seed purchases.

Players can visit the other gardens in their server and leave one bloom vote for each neighbor. Gardens, planted flowers, albums, decorations, and progression save with Roblox DataStores. The server validates garden actions, purchases, votes, and rate limits. The player list and Roblox chat remain available. Touch controls keep planting, watering, harvesting, and seed selection usable on phones; the fixed camera frames the garden while keeping player avatars visible.

The shared progression panel provides the coin shop, daily reward, and global best leaderboard. The 500-coin developer product and double-earn pass are disabled until their Roblox IDs are configured. Studio uses isolated in-memory progression data and does not write to production DataStores.

## Proposed Roblox listing

Grow a pocket greenhouse with six pots and eight collectible flowers. Choose a seed, water it to speed its growth, and harvest blooms for compost and coins. Spend compost on garden details, build your flower album, and visit other players to leave a bloom vote. Your garden and collection save between visits. Friendly touch controls make tending simple on phones.

## Build and test

From this directory, install the pinned dependencies and Rojo tool, then run the package checks:

```sh
bun install --frozen-lockfile
rokit install
PATH="$HOME/.rokit/bin:$PATH" bun run check
```

The check runs the Bun gameplay tests, compiles client/server/shared TypeScript with roblox-ts, and builds `build/pocket-biome.rbxlx` with Rojo. Open that place file in Roblox Studio to play the experience.

## Studio verification

The iPhone Studio playtest confirmed that touch pickers and the visit list opened and worked. Harvesting a Mossling in pot 2 awarded 2 compost and 4 coins and updated the album to 1/8. In a separate isolated Studio economy run, a 50-coin Moonbell purchase was refused; five harvests raised the balance to 70, one Moonbell purchase succeeded, a repeat returned already-owned, and the seed equipped and planted successfully. Spending 8 compost on a Sun Chime succeeded and stayed in the session. The final Studio scene showed the garden-focused camera, welcome prompt, seed and pot pickers, and visit list without runtime errors.

## Release checklist

- Confirm the Roblox experience owner, creator group, place ID, access settings, and target age/content questionnaire.
- Set the experience title, listing description, icon, and thumbnail.
- Playtest portrait phone, landscape phone, tablet, and desktop in Studio. Check touch controls, garden visits and votes, camera framing, and readable controls.
- Configure a production DataStore experience and verify saves with an authorized production test account. Studio data is isolated in memory.
- Set real developer product and pass IDs before enabling those purchase options.
- Review instances and packages for ownership, performance, and mobile memory use. Build the final place from the reviewed commit; publishing remains an owner action.

Roblox requires the experience to be public before private servers can be enabled. This is a release blocker if private servers are required; do not enable them during development. See [Roblox Creator Hub: Private servers](https://create.roblox.com/docs/production/monetization/private-servers).
