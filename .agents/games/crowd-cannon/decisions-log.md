# Glimmerhorn — decisions log

Dated owner and design decisions with rationale. Newest section last. A change to any number or rule in the other files is a new
entry here, in the same commit as the code.

## 2026-12-16 — owner decisions (final, do not reopen)

See the table in [`product.md`](product.md) (O1 to O6).

## 2026-12-16 — milestone M1 (design, brand, scaffolds)

| # | Decision | Rationale |
|---|---|---|
| D1 | Working slug `crowd-cannon`, `GAME_ID = "crowd-cannon"` (also the API path segment and the daily seed namespace), dev port **4036** (free port from the preflight), no Capacitor | Fixed by the brief and the epic; the player-facing name is read only from `apps-games/crowd-cannon/src/brand.ts` |
| D2 | **Three candidate names** (each a one-line theme): **1. Glimmerhorn** (a brass horn-cannon blows glims, tiny lantern sprites, against the Murk); **2. Wickfire Rally** (a wick-lit cannon rallies a spark crowd up a hill); **3. Brightmarch** (a marching stream of light toppling shadow spires). **Pick: Glimmerhorn**, stored in `brand.ts` | Web searches for each exact name found no game or app of that title (Glimmerhorn, Wickfire Rally, Brightmarch; "Emberward" was also searched and rejected: it is a Steam tower-defense game). None resembles the genre leaders' names. Not a trademark clearance: the owner must run a store and trademark search before store use (Q1, Q3) |
| D3 | Theme: lantern hill versus the **Murk**; friendly units are **glims**, enemies **Murklings**, **Crawlers**, **Hulks** (brutes), **Wardens** (mini-bosses); champions are lantern-keepers' companions. World names: Mossglow Meadows, Cinder Quarry, Drowned Reach, Frostspire Crown | Fully original vocabulary and setting; no characters, art or layouts from any existing game |
| D4 | Sim is fixed-step **60 Hz**, integer / **Q8 fixed point**, arena **1000 x 1800 units**, cannon line y = 1680, tower line y = 260; no trig, `sqrt` or floats in the sim; distances compared as squared integers | Determinism across engines so the server replay matches the client; squares of Q8 coordinates stay below 2^53 |
| D5 | HP scale: one "hit" = 10 points; glim HP 10 + 2 per unit-HP level, contact damage 10; Hulk 80 HP and damage 14, Warden 200 HP and damage 20 | Brutes absorb several glims one for one (8 and 20) while unit-HP upgrades change how a glim fares against each enemy type |
| D6 | Gate kinds: `mul`, `add` (pool, refills after 180 idle ticks), `sub` (toll pool), `half`, `split`, tinted warm, cool or any, optional integer triangle-wave motion | Pool gates differ from multipliers (strong for a thin stream, weak for a big crowd) and no gate needs randomness or trig |
| D7 | **Lantern Swap** (warm and cool glims, tinted gates, 20-tick cooldown) is the original strategic hook; shape differs by tint (round versus diamond) for colour-blind players | Differentiates from the genre leaders with a mechanic we own; introduced at level 10 so the early game stays one-thumb simple |
| D8 | **Overload**: clones refused by the 400 cap convert to charge (+100 each) | The cap is deterministic and the surplus is not wasted; also keeps the renderer pool fixed |
| D9 | Charge meter 0 to 100 000 centi-points: +50 per tick, +300 per Murkling or Crawler kill, +1500 per Hulk, +4000 per Warden, +25 per gate clone; scaled by charge track and Charge Spire | A champion about every 15 to 25 s in combat, every 33 s idle at best |
| D10 | Five champions: Kiln Golem (stomp), Lumen Weaver (bloom and haste), Sunlance Knight (pierce and lance strike), Hush Bell (freeze then toll), Gale Heron (chain zap). Unlocks at levels 3, 12, 20, 33, 48 with coin prices 0, 300, 600, 1000, 1500 | Distinct verbs (area, economy, burst, control, sustained pick-off) rather than size variants |
| D11 | Input log = segments of held input `{ ticks 1..31, x 0..255, swap, release }`, packed into one 15-bit integer (3 characters with the contract codec); the client samples at 20 Hz, cap 4000 moves | Keeps a 3-minute run under 12 000 characters, so `MAX_ENCODED_LENGTH` (20 000) is respected and the server replays the exact inputs |
| D12 | Score `1000 + max(0, 7200 - ticks) + 5 x survivors + 1000 x stars + 50 x integrity`; stars: 1 win, 2 integrity >= 50 %, 3 under par and integrity >= 80 %; a loss scores 0 | Matches the brief (tower destroyed time, survivors, stars) with one integer formula |
| D13 | Economy: coins `30 + 6L` (x2 on bosses), x1.25 and x1.5 for 2 and 3 stars, replays 40 %; four upgrade tracks (level 0 to 10, ratios 1.30 to 1.34); 8 buildings x 5 levels; gems only for cosmetics | Total sinks 27 575 coins against 13 800 to 20 700 first-clear income, so replays and dailies matter; no IAP or ads |
| D14 | Daily challenge: one seeded level per UTC day, fixed shared loadout (fire 4, HP 2, crowd 3, charge 3, no buildings, champion by day), leaderboard by replay | Fair and verifiable without a player profile on the server |
| D15 | Package conventions copied from `merge-trails`: core deps only `@web-games/arcade-contract`; app deps arcade-contract, arcade-online, kit, core, firebase, preact, `pixi.js` **8.23.0** (exact pin, app only); exact-pinned devDependencies; vitest node (core) and happy-dom (app); Playwright phone and desktop projects | Same toolchain as the closest sibling; `arcade-online`, `firebase` and `arcade-contract` are declared now so later tasks never touch `bun.lock` |
| D16 | The Pixi arena is mounted through an injectable `MountArena` so unit tests never need WebGL; the e2e test proves the real canvas | happy-dom has no WebGL; the contract between UI and renderer stays testable |
| D17 | `knip.json` gets entries for both packages (unused declared deps `arcade-online`, `arcade-contract`, `firebase` and the coverage plugin are ignored until used) | Keeps the stale-code gate green |
