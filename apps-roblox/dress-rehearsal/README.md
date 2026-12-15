# Dress Rehearsal

A self-contained Roblox dress-up challenge built from the Harbour Lunch brief (`riv-01`). The flat-lay board has six slots and lets you combine the authored set-A wardrobe pieces, including the Roblox-only empty hat and accessory choices. The brief asks for total warmth of two or less and at least one shade item.

Tap a slot, choose one of its pieces, then tap **Finish Look** to see the warmth, shade, harmony, and star result. **Restart** resets your look. The server validates every choice and keeps a separate, temporary session for each player; leaving the server clears it. The screen uses built-in Roblox UI and the stage uses primitive parts, with no external assets.

## Build and test

From this directory, install the pinned dependencies and Rojo tool, then run the project checks:

```sh
bun install --frozen-lockfile
rokit install
bun run check
```

The check runs the Bun scoring tests, compiles the client/server/shared TypeScript with roblox-ts, and builds `build/dress-rehearsal.rbxlx` with Rojo. Open that place file in Roblox Studio to play the experience.
