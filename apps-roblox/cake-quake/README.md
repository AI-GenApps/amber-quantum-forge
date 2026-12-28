# Wobblecake! for Roblox

Wobblecake! is a bright, one-button cake-stacking arcade game for ages 9–10.
Drop each swinging layer onto the stack, earn a crown every eight layers, and
keep climbing until the tower topples. Rival towers show the live stacks of
players in the same server.

## Controls

- Tap or click anywhere, press **Space**, or press controller **A** to drop.
- Use the large **DROP!** button when playing on touch screens.
- After a miss, replay the final drops in slow motion or start another tower.

## Local build

This is a standalone roblox-ts package. It has its own Bun lockfile and does not
join the repository root workspaces.

```sh
bun install --frozen-lockfile
PATH="$HOME/.rokit/bin:$PATH" rokit install
PATH="$HOME/.rokit/bin:$PATH" bun run check
```

The place file is generated at `build/cake-quake.rbxlx`. Run `bun run serve`
and connect with the Rojo Studio plugin to inspect the local project.

All game geometry is generated from local TypeScript modules. The experience
does not record gameplay or upload recordings. Best stack, coins, and unlocked
bakery themes use Roblox progression storage. Rival towers and shared team
landings reset with the active server. Roblox Chat and PlayerList remain enabled.

Live profiles and daily claims use Roblox DataStore; global best scores use
OrderedDataStore. The common progression service grants a 500-coin developer
product through idempotent receipt processing and supports a 2× earnings pass.
Both marketplace IDs are `0` placeholders, so configure them before release.
Studio progression stays in isolated memory and does not write to live records.
