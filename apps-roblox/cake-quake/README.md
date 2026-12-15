# Wobblecake! for Roblox

Wobblecake! is a bright, one-button cake-stacking arcade game for ages 9–10.
Drop each swinging layer onto the stack, build a wobbly tower, and work toward
the crown with the rest of the server.

## Controls

- Tap or click anywhere, press **Space**, or press controller **A** to drop.
- Use the large **DROP!** button when playing on touch screens.
- After a win or miss, replay the final drops in slow motion or start again.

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
does not record gameplay or upload recordings.
