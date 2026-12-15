# Pocket Biome

A small six-pot terrarium for the authored Mossling species. Tap an empty pot and choose **Plant Mossling**. Its stem and leaves grow visibly in the world over ten seconds. When the pot is ready, harvest for two compost and an album entry. **Restart** clears the active session.

The server owns pot timing and validates planting and harvesting; each player has a temporary private session that ends when they leave. The UI is touch friendly, and the terrarium is built from Roblox parts and UI without external assets.

## Build and test

From this directory, install the pinned dependencies and Rojo tool, then run the project checks:

```sh
bun install --frozen-lockfile
rokit install
bun run check
```

The check runs the Bun fake-time gameplay tests, compiles the client/server/shared TypeScript with roblox-ts, and builds `build/pocket-biome.rbxlx` with Rojo. Open that place file in Roblox Studio to play the experience.
