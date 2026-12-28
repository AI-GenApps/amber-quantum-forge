# Street Royale for Roblox

Street Royale is a server-driven coastal delivery racer. Its endless rotation includes six routes: Boardwalk Sprint, Marina Switchback, Pier Dash, Lighthouse Loop, Sea Glass Run, and Pier Festival Dash. Five cars have distinct colors, body details, and driving stats; the Coastal Coupe is free, and four cars can be bought with earned coins.

## Proposed Roblox listing

Race six delivery routes along the sunset coast. Collect parcels, steer around hazards, and chase up to four drivers from your server. Earn coins, claim a daily reward, set route records, and equip cars with different handling. Your profile saves your coins, cars, and best scores. Chat and the player list stay available for your crew.

## Controls

- Keyboard: hold W or Up for gas, S or Down for brake and reverse, A or Left to steer left, and D or Right to steer right.
- Touch: hold the larger left, right, gas, and brake buttons. Button size adjusts to the screen width.
- Drive through the amber pickup ring, then the green delivery ring. Four collisions or an expired timer ends the run.

Coins and best route scores use Roblox DataStores in live servers. Studio runs use isolated in-memory progression and do not write to live player records. Ghost racers come from active players in the same server; the game does not store or fetch cross-server ghost runs. The common leaderboard uses Roblox OrderedDataStore.

The daily reward can be claimed once per day and is saved with the player profile. The 500-coin developer product and 2× earned-coins pass are disabled until their Roblox IDs are configured; both constants are currently `0`. Live receipt processing records each purchase ID durably to prevent duplicate grants.

## Local build

```sh
bun install --frozen-lockfile
rokit install
PATH="$HOME/.rokit/bin:$PATH" bun run test
PATH="$HOME/.rokit/bin:$PATH" bun run build
PATH="$HOME/.rokit/bin:$PATH" bun run check
```

To open the project in Roblox Studio, run `bun run serve` and connect with the Rojo Studio plugin. The place file is generated at `build/street-royale.rbxlx`.

## Release checklist

- [ ] Import the generated place into the intended Roblox experience and verify ownership, title, description, icon, thumbnail, chat and player-list settings.
- [ ] Run six-route desktop and small-phone playthroughs; verify safe-area placement, readable HUD text, 44 px start target, simultaneous steering and throttle, car handling, route gates, collision feedback, and saved rewards.
- [ ] Test multiple players in one server, including 50-player load and streamed cell visibility; verify that each player sees at most four same-route rivals.
- [ ] Confirm profile saves and route bests in live servers after enabling Roblox DataStores and OrderedDataStore. Keep Studio tests isolated in memory.
- [ ] Configure and verify developer product and game pass IDs, durable receipt replay, daily-claim repeat behavior, and pass ownership before enabling purchases in the published experience.
- [ ] Roblox requires the experience to be public before private servers can be enabled; enable private servers only after public release.
- [ ] Review Roblox age guidance, privacy settings, experience access, and current platform requirements before publishing.
- [ ] Record the tested place version and complete the Roblox owner's publishing and live-server smoke checks.
