# Street Royale for Roblox

Street Royale is an independent roblox-ts and Rojo delivery-driving pilot. It builds a sunset boardwalk district, a generated sports coupe, and one-player city cells. Parcel Hop runs are server-authoritative and rotate through three routes: Boardwalk Sprint (80 seconds), Marina Switchback (78), and Pier Dash (74).

## Controls

- Keyboard: hold W or Up for gas, S or Down for brake/reverse, A or Left to steer left, and D or Right to steer right.
- Touch: hold the on-screen left/right, gas, and brake buttons. Button size adapts to the device width.
- Drive through the amber pickup ring, then the green delivery ring. Four collisions or an expired timer ends the run.

The HUD shows speed, route, timer, hits, and session coins. Coins and scores are not saved; they reset when you leave the server. The game has no DataStore integration or external asset dependencies.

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

- [ ] Set the Roblox place maximum to one player per server at launch. Each player creates a city cell and car, so multiple players increase scene replication and server setup work. The server currently hard-caps cell allocation at 32 slots; verify server performance and streaming behavior in Studio before raising the launch player count.
- [ ] Import the generated place into the intended Roblox experience and verify ownership, place settings, player count, title, description, icon, and thumbnail.
- [ ] Play through all three routes in Studio on desktop and on a small phone; verify safe-area placement, simultaneous steering and throttle, wheel motion, route gates, collision feedback, and reward feedback.
- [ ] Test two or more players in one server and confirm their cells, routes, coins, and HUDs remain isolated.
- [ ] Decide whether live progression remains session-only. If coins or scores must persist, add and verify server-owned DataStore handling before promising saved progress.
- [ ] Review Roblox age guidance, privacy settings, chat policy, and experience access before publishing.
- [ ] Record the tested place version and complete the Roblox owner’s publishing and live-server smoke checks.
