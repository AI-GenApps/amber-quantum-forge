# Glimmerhorn — content plan

60 handcrafted levels in 4 worlds of 15. Each world adds mechanics; a level adds at most one new rule. Levels are data (gates, wave
script, tower hits, par time, tint on or off) in `apps-games/crowd-cannon-core/src/levels/`, each with a **reference input log** that wins it
(`bun run verify:levels` replays all 60 and fails on any that cannot be won; until task 02 it is a placeholder that reports the TODO count).

## Worlds

| # | World | Levels | Theme and backdrop | Mechanics introduced | Boss |
|---|---|---|---|---|---|
| 1 | Mossglow Meadows | 1 to 15 | Dusk meadow, fireflies, moss-covered spire | x2, x3 and +N gates; Murklings; Hulks (L5); charge meter and Kiln Golem (L3); Lantern Swap with tinted positive gates (L10); Lumen Weaver (L12) | L15 **Moss Warden** (a Warden, 2 phases) |
| 2 | Cinder Quarry | 16 to 30 | Ember-lit quarry, basalt, rail carts, forge spire | Toll gates (-N) and halving (/2); Crawlers; moving gates; tinted tolls; Sunlance Knight (L20) | L30 **Quarry Crusher** (two Wardens, 3 phases) |
| 3 | Drowned Reach | 31 to 45 | Marsh with stilt walkways, reflected lights, tide spire | Prism splitters; burrows (flank spawners); Hush Bell (L33); gate chains; shielded tower (L40) | L45 **Tidecaller** (Warden, burrows, shielded tower, 3 phases) |
| 4 | Frostspire Crown | 46 to 60 | Snow ridge, aurora, crown-shaped spire | Barriers; Gale Heron (L48); everything combined | L60 **The Hollow Crown** (4 phases, shield, burrows, Wardens) |

## Difficulty curve (formulas)

For level L (1 to 60), boss levels are 15, 30, 45 and 60:

- Tower hits = `12 + 5 x (L - 1) + floor(L^2 / 30)`, x1.5 on boss levels (rounded). Tower HP = hits x 10. A shielded tower makes each glim count as half a hit.
- Enemy budget (total enemy HP of the wave script, in hits) = `6 + 3 x L + floor(L^2 / 40)`.
- Gate slots (max gates in a level) = `min(8, 2 + floor(L / 6))`.
- Par time = `3600 + 60 x L` ticks (61 s at level 1 up to 120 s at level 60); the Chronometer adds up to 15 %.
- First-clear coins = `30 + 6 x L`, x2 on boss levels (see `economy.md`).
- Wave pacing: waves arrive every 240 to 600 ticks early in a world and every 120 to 300 ticks at its end; bosses add phase waves at 66 %, 33 % tower HP.
- Each world's last three levels before the boss are "exam" levels that combine the world's mechanics without teaching anything new.
- Solver gate (task 02): a scripted bot at the expected upgrade level of that level (see `economy.md`) wins every level in under the run cap, and a
  bot with no upgrades wins levels 1 to 10; 3 stars must be achievable with the expected upgrades.

## Level table

Generated from the formulas above (hand-tuned numbers in the level data may differ by one or two hits; the `levels` test records them).

| Lvl | World | Tower hits | Enemy budget (hits) | Gate slots (max) | Par (s) | First clear coins | New mechanic or focus |
|---|---|---|---|---|---|---|---|
| 1 | 1 | 12 | 9 | 2 | 61 | 36 | Tutorial: slide and shoot, one x2 gate, grunts only |
| 2 | 1 | 17 | 12 | 2 | 62 | 42 | Two x2 gates side by side, first small waves |
| 3 | 1 | 22 | 15 | 2 | 63 | 48 | Charge meter tutorial; Kiln Golem unlocked free |
| 4 | 1 | 27 | 18 | 2 | 64 | 54 | Introduces the +N pool gate |
| 5 | 1 | 32 | 21 | 2 | 65 | 60 | First Hulk (brute) walks down the middle |
| 6 | 1 | 38 | 24 | 3 | 66 | 66 | x3 gate and gates in series |
| 7 | 1 | 43 | 28 | 3 | 67 | 72 | Choose a lane: narrow x3 against wide x2 |
| 8 | 1 | 49 | 31 | 3 | 68 | 78 | Grunt rush waves, charge timing |
| 9 | 1 | 54 | 35 | 3 | 69 | 84 | Two Hulks, Golem used to clear them |
| 10 | 1 | 60 | 38 | 3 | 70 | 90 | Lantern Swap introduced: warm and cool tinted positive gates |
| 11 | 1 | 66 | 42 | 3 | 71 | 96 | Tinted x2 pairs, feed the right gate |
| 12 | 1 | 71 | 45 | 4 | 72 | 102 | Lumen Weaver unlocked; Weaver tutorial |
| 13 | 1 | 77 | 49 | 4 | 73 | 108 | Mixed waves with tint choices |
| 14 | 1 | 83 | 52 | 4 | 74 | 114 | Endurance: long wave script, few gates |
| 15 | 1 | 134 | 56 | 4 | 75 | 240 | BOSS Moss Warden (first Warden, 2 phases) |
| 16 | 2 | 95 | 60 | 4 | 76 | 126 | Toll gates (-N pool) introduced, one safe lane |
| 17 | 2 | 101 | 64 | 4 | 77 | 132 | Halving gate (/2) introduced |
| 18 | 2 | 107 | 68 | 5 | 78 | 138 | Pick the lane that avoids the toll |
| 19 | 2 | 114 | 72 | 5 | 79 | 144 | Crawlers (fast enemies) introduced |
| 20 | 2 | 120 | 76 | 5 | 80 | 150 | Sunlance Knight unlocked; Lance tutorial |
| 21 | 2 | 126 | 80 | 5 | 81 | 156 | First moving gate |
| 22 | 2 | 133 | 84 | 5 | 82 | 162 | Moving gate with a toll beside it |
| 23 | 2 | 139 | 88 | 5 | 83 | 168 | Crawler swarm, defend the cannon line |
| 24 | 2 | 146 | 92 | 6 | 84 | 174 | Tinted toll: a toll only taxes its own tint |
| 25 | 2 | 152 | 96 | 6 | 85 | 180 | Hulk stampede |
| 26 | 2 | 159 | 100 | 6 | 86 | 186 | Two moving gates at different speeds |
| 27 | 2 | 166 | 105 | 6 | 87 | 192 | Toll and halving in series, feed with the right tint |
| 28 | 2 | 173 | 109 | 6 | 88 | 198 | Warden escort: Warden with crawlers |
| 29 | 2 | 180 | 114 | 6 | 89 | 204 | Gauntlet: six gates, mixed enemies |
| 30 | 2 | 281 | 118 | 7 | 90 | 420 | BOSS Quarry Crusher (two Wardens, 3 phases) |
| 31 | 3 | 194 | 123 | 7 | 91 | 216 | Prism splitter gates introduced |
| 32 | 3 | 201 | 127 | 7 | 92 | 222 | Burrows (side spawners) introduced |
| 33 | 3 | 208 | 132 | 7 | 93 | 228 | Hush Bell unlocked; Bell tutorial |
| 34 | 3 | 215 | 136 | 7 | 94 | 234 | Burrows plus splitters |
| 35 | 3 | 222 | 141 | 7 | 95 | 240 | Warden mini-boss with burrow crawlers |
| 36 | 3 | 230 | 146 | 8 | 96 | 246 | Gate chains: x2, then /2, then x4 |
| 37 | 3 | 237 | 151 | 8 | 97 | 252 | Fast moving gates |
| 38 | 3 | 245 | 156 | 8 | 98 | 258 | Burrow crawlers pressure the flanks |
| 39 | 3 | 252 | 161 | 8 | 99 | 264 | Splitter into toll lanes |
| 40 | 3 | 260 | 166 | 8 | 100 | 270 | Shielded tower introduced (glims deal half; champions ignore it) |
| 41 | 3 | 268 | 171 | 8 | 101 | 276 | Shielded tower, Lance Knight is the answer |
| 42 | 3 | 275 | 176 | 8 | 102 | 282 | Shielded tower with burrows |
| 43 | 3 | 283 | 181 | 8 | 103 | 288 | Two Wardens and a moving gate maze |
| 44 | 3 | 291 | 186 | 8 | 104 | 294 | Tint-heavy: every gate is tinted |
| 45 | 3 | 449 | 191 | 8 | 105 | 600 | BOSS Tidecaller (Warden, burrows, shielded tower, 3 phases) |
| 46 | 4 | 307 | 196 | 8 | 106 | 306 | Barriers (static blockers that absorb glims) introduced |
| 47 | 4 | 315 | 202 | 8 | 107 | 312 | Barriers between gates, find the lane |
| 48 | 4 | 323 | 207 | 8 | 108 | 318 | Gale Heron unlocked; Heron tutorial |
| 49 | 4 | 332 | 213 | 8 | 109 | 324 | Barriers with a moving gate behind them |
| 50 | 4 | 340 | 218 | 8 | 110 | 330 | Tint, toll and moving gates together |
| 51 | 4 | 348 | 224 | 8 | 111 | 336 | Barrier maze, splitters to reach the gaps |
| 52 | 4 | 357 | 229 | 8 | 112 | 342 | Double Warden push |
| 53 | 4 | 365 | 235 | 8 | 113 | 348 | All mechanics rush |
| 54 | 4 | 374 | 240 | 8 | 114 | 354 | Shielded tower with barriers |
| 55 | 4 | 382 | 246 | 8 | 115 | 360 | Endurance: three minutes of pressure |
| 56 | 4 | 391 | 252 | 8 | 116 | 366 | Gauntlet remix A: tolls and barriers |
| 57 | 4 | 400 | 258 | 8 | 117 | 372 | Gauntlet remix B: moving gates and Wardens |
| 58 | 4 | 409 | 264 | 8 | 118 | 378 | Gauntlet remix C: burrows and shields |
| 59 | 4 | 418 | 270 | 8 | 119 | 384 | Gauntlet remix D: everything, tight par time |
| 60 | 4 | 641 | 276 | 8 | 120 | 780 | FINAL BOSS The Hollow Crown (4 phases, shield, burrows, Wardens) |

## Daily challenge

- **One seeded level per UTC day, the same for everyone.** The seed is `dailySeed("YYYY-MM-DD")` (`fnv1a("crowd-cannon:daily:<date>")` through
  `@web-games/arcade-contract`); the date comes from the UTC clock injected by the app, never from the core.
- **Generator** (pure function of the seed, in the core, `levels/daily.ts`): picks the world (`1 + draw(4)`, which sets the backdrop, the enemy mix,
  the gate mechanics and the enemy-budget scale of 100, 70, 50 and 45 %), tower hits = 1100 + (0..400) (60 % of that when the tower is shielded: world 3 on, one
  day in three), three first-row lane gates (one of them a toll or a halving gate from world 2 on, so there is always a good lane) plus 2 to 4 wider bonus
  gates (5 to 7 in all; moving and prism gates by world), and a wave script of three flank-weighted rows of Murklings, Crawlers or burrows with an enemy
  budget of 220 + (0..60) hits before the world's scale. The generator is **checked, not hoped**: a layout the sweeping bot cannot clear with the daily
  loadout is thrown away and the next one derived from the same seed is tried (up to 8 times), so every day is winnable.
- **Fixed shared loadout** so the leaderboard is fair and the server can replay without a profile: fire level 4, unit HP level 2,
  starting crowd level 3, charge level 3, no buildings, champion = the day's champion (`1 + seed % 5`), all five are available to everyone on the daily.
- **Score** = the core score (`game-design.md` section 8): `1000 + max(0, 7200 - ticks) + 5 x survivors + 1000 x stars + 50 x integrity`
  (tower destroyed time, survivors and stars). Only finished winning runs are submitted; a loss or an abandoned run is not.
- **Leaderboard:** top 50 per day plus your own rank, validated server-side by replaying the input log with the same core; the server
  rejects a log that does not replay to the submitted score. Local best per day is kept offline.
- **Rewards:** coins `100 + 20 x min(streak, 7)` (100 to 240, x Greenhouse bonus), gems per `economy.md`. The daily unlocks after clearing level 5.
- **Streak:** consecutive UTC days with at least one completed (won) daily; missing a day resets it to 1.
