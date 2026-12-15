# Street Royale for Roblox

This standalone roblox-ts pilot recreates one Street Royale delivery mission: Parcel Hop. The server builds a small, private blockout city for each player, manages driving, pickup and drop-off checks, the 80-second clock, collision damage, stars and session coins. All scenery and the car use generated Roblox Parts; the project has no asset IDs, data stores, HTTP calls or credentials.

## Controls

- Keyboard: W or Up to accelerate, S or Down to brake/reverse, A or Left to steer left, D or Right to steer right.
- Touch: use the on-screen gas, brake, left and right buttons.
- Follow the amber parcel marker, then drive through the green delivery marker. A four-part damage limit or the timer ends the run.

Each player has an isolated city cell and server-owned run state. Coins and scores last only for the current server session.

## Local commands

```sh
bun install --frozen-lockfile
rokit install
bun run test
bun run build
bun run check
```

To attach the project in Roblox Studio, run `bun run serve` and connect with the Rojo Studio plugin. `bun run build` writes `build/street-royale.rbxlx`.
