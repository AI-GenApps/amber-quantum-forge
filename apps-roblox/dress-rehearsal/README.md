# Dress Rehearsal

A self-contained Roblox styling game set in a Riviera atelier. Players dress an original fashion doll from the authored starter wardrobe, submit a look for warmth, brief-rule, and harmony stars, then move through three rotating client briefs. Garments and scenery are built from Roblox parts; the project uses no external art assets.

Each fitting is session-based. The server keeps a player's current brief and outfit only while they remain in that server. Leaving or server shutdown resets the fitting; there is no profile, DataStore, account, or network progression.

## Build and test

From this directory, install the pinned dependencies and Rojo tool, then run the project check:

```sh
bun install --frozen-lockfile
rokit install
PATH=$HOME/.rokit/bin:$PATH bun run check
```

The check runs the scoring and challenge-rule tests, compiles the roblox-ts client/server/shared code, and builds `build/dress-rehearsal.rbxlx`. Open that place in Roblox Studio to play the experience.

## Owner release checklist

- Create the Roblox experience and place under the intended owner account, then publish this place privately from Studio.
- Set the experience title, description, genre, supported devices, privacy, and Roblox content/age questionnaire; add the experience icon and thumbnails.
- Play through all three briefs in Studio on desktop and a touch device, including a complete look, an incomplete look, reset, and brief rotation.
- Confirm the session-only reset behavior is clear for this release; outfits and challenge progress do not persist after leaving.
- Make the experience public in Creator Dashboard when the owner is ready to launch.
