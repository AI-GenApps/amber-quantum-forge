# Pocket Biome

Pocket Biome is a cozy, session-based greenhouse garden. Pick from four flowers, plant them in six hand-painted pots, spend compost to water a growing plant, and harvest each bloom for more compost and an album entry. A fresh sip shortens growth by four seconds. Mosslings are free to plant; Sunbuds, Moonbells, and Rosebuds cost two, three, and four compost. Compost rewards scale with each flower.

The server owns each private garden session and validates planting, watering, growth, and harvest rewards. A session ends when its player leaves; progress is not saved between visits. There is no reset button, so a growing garden cannot be erased by an accidental tap. The garden uses original procedural Roblox parts and UI without external art assets.

## Build and test

From this directory, install the pinned dependencies and Rojo tool, then run the project checks:

```sh
bun install --frozen-lockfile
rokit install
PATH="$HOME/.rokit/bin:$PATH" bun run check
```

The check runs the Bun gameplay tests, compiles the client/server/shared TypeScript with roblox-ts, and builds `build/pocket-biome.rbxlx` with Rojo. Open that place file in Roblox Studio to play the experience.

## Release checklist

- Confirm the Roblox experience owner, creator group, place ID, and public access settings.
- Set the experience title, description, icon, thumbnail, and age/content questionnaire.
- Playtest portrait phone, landscape phone, tablet, and desktop in Studio. Check touch pot selection, seed choice, watering, harvest feedback, camera framing, and readable controls.
- Confirm the session-only progress behavior is acceptable for the launch; no cross-visit save service is configured.
- Review every instance and package for external asset ownership, performance, and mobile memory use.
- Build the final place file from the reviewed commit and keep the live publish and store decision with the experience owner.
