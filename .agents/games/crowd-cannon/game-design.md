# Glimmerhorn — game design (rules and numbers)

Every number here is implemented in `apps-games/crowd-cannon-core` and mirrored by a test that fails when code and this file
disagree (`economy-sync` style); change both in the same commit and add a line to `decisions-log.md`. Constants already in code
(`src/constants.ts`): tick rate, arena size, fixed point, cannon line, run cap, level counts, unit caps.

## 1. Simulation model

| Item | Value |
|---|---|
| Tick rate | **60 Hz** fixed step; the sim never reads a clock. One tick = 1/60 s |
| Math | Integers only. Positions and velocities are **Q8 fixed point** (1 arena unit = 256 sub-units). No `Math.sin`, `cos`, `sqrt`, `random`, `Date` or floats in the sim; direction tables are integer literals; distances compare squared integers (exact below 2^53) |
| Randomness | Seeded `mulberry32` from `@web-games/arcade-contract` (`rngFrom`, `rngNext`, kept inside the state as one integer). Draws are used for the glim spread, the enemy spawn x and drift, burrow spawn heights and the daily generator; levels are handcrafted data with fixed wave scripts |
| Arena | **1000 x 1800 units**, origin top-left, y grows downward. Cannon line y = **1680**; tower hit line y = **260**; enemies spawn at y = 280, at an x drawn from each wave's own range (60 to 940, flank rows 60 to 330 and 670 to 940); gate zone y 420 to 1300 |
| Camera | Static: the whole arena is always visible, letterboxed to the screen (scale = min(w/1000, h/1800), centred). The renderer interpolates between the previous and the current state with alpha = accumulator / tick |
| Run cap | 10 800 ticks (3 minutes); not won by then = lost |
| Unit caps | 400 live glims, 200 live enemies (the renderer pools exactly these) |
| Collision grid | Cell 32 units; rebuilt each tick into typed arrays; friendly-versus-enemy only (glims never collide with each other) |
| Order | Each tick, in this order: input, cannon move and fire, wave spawns, gate motion, unit move, gate crossings (gates by ascending id, glims by ascending id), contacts (glims by ascending id, ties to the lowest enemy id), tower and cannon line, champion update, charge, win and lose checks |

## 2. Units

Hit points use a scale where **one "hit" = 10 points**: a glim deals 10 on contact, so a 10-point grunt dies to one glim.

| Unit | Side | HP | Contact damage | Radius | Speed (units/tick) | Notes |
|---|---|---|---|---|---|---|
| Glim | friendly | 10 + 2 x unit-HP level (10 to 30) | 10 | 9 | 5.0 straight up (+ spread) | Carries a tint, warm or cool, fixed at firing time |
| Murkling | enemy | 10 | 10 | 10 | 2.0 down | The basic enemy; small drift of +-0.5 units/tick at spawn |
| Crawler | enemy | 10 | 10 | 8 | 3.5 down | Fast; world 2 on |
| Hulk (brute) | enemy | 80 | 14 | 26 | 1.25 down | **Absorbs 8 glims**; a level-0 glim dies to it in one touch |
| Warden | enemy (mini-boss) | 200 | 20 | 36 | 0.9 down | World 1 boss on; absorbs 20 glims |

Travel times: a glim crosses the 1400 units from cannon to tower in 280 ticks (4.7 s); a Murkling takes 700 ticks (11.7 s),
a Crawler 400, a Hulk 1120, a Warden 1556.

## 3. Collision rules

- A glim and an enemy touch when `dx^2 + dy^2 <= (r1 + r2)^2` (Q8 squared, exact).
- On contact **both lose the other's contact damage**: `glim.hp -= enemy.dmg`, `enemy.hp -= glim.dmg`. Units cancel one for
  one; a Hulk (80 HP) stops 8 glims; a Warden stops 20.
- A glim that survives a contact (unit-HP upgrade) is **spent for 12 ticks**: it cannot hit or be hit, so one overlap is one exchange.
- Kills of an enemy by a glim feed the charge meter (section 7).
- Each glim resolves at most one contact per tick; each enemy can be hit by any number of glims in one tick (that is how a Hulk melts
  under a stream).
- An enemy that reaches the cannon line (y >= 1680) is **removed** and damages the cannon (section 9).
- A glim that reaches the tower hit line (y <= 260) is **consumed** and deals 10 to the tower (5 when the tower is shielded).
  A glim that reaches y <= 40 off the tower side is consumed too (no damage).

## 4. Cannon

| Item | Value |
|---|---|
| Position | x in [60, 940] units, y = 1680 |
| Input | Target x quantised to `aimX` 0..1023 (`AIM_MAX`); world x = 60 + floor(aimX x 880 / 1023). The cannon moves toward the target at up to **16 units/tick** (about one full sweep in 1 s) |
| Fire rate | One glim every **fireInterval** ticks from (x, 1650). Base 10 ticks (6 per second). Upgrade table in `economy.md`: 10, 9.5, 9, 8.5, 8, 7.5, 7, 6.5, 6, 5.5, 5 ticks for levels 0 to 10 (stored as tenths of a tick, 100 to 50), so every purchase is a real speed-up |
| Spread | Each glim gets a lateral velocity drawn uniformly from {-0.5, -0.25, 0, +0.25, +0.5} units/tick (-128, -64, 0, 64, 128 in Q8) using the seeded generator; over a full crossing it drifts at most 140 units |
| Starting crowd | Glims already on the field at tick 0, spread in two rows above the cannon: 6 + 2 x level (6 to 26); half warm, half cool when the level uses tint |
| Integrity | 12 hit points of "cannon integrity" (+1 per Bulwark Wall level); lose condition below |
| Lantern Swap | Toggles the cannon light between warm (0) and cool (1). 20-tick cooldown. Glims keep the colour they had when fired. Levels before level 10 have no tinted gates and the Swap button is hidden |
| Skins | 3 cosmetic skins, no gameplay effect |

## 5. Gates

A gate is a horizontal bar: `y` (centre), `x0`..`x1` (width 160 to 460), a tint (warm, cool or any), a kind, and an optional
motion. A glim **crosses** a gate on the tick its y passes the gate centre (previous y > gate y >= new y) while its x is inside
the gate's current span. A gate only acts on glims whose tint matches (or on any glim if the gate tint is "any"); other glims pass untouched. Each glim crosses a gate at most once.

| Kind | Label | Effect on each crossing glim | Notes |
|---|---|---|---|
| `mul k` | x2, x3, x4 | Spawns **k - 1** clones beside it (offsets +-6 units, same velocity) | The strongest, always safe |
| `add n` | +4 to +40 | While the pool > 0: spawns 1 clone and pool -= 1. The pool **refills to n after 180 idle ticks** (3 s with no crossing) | A fixed bonus; best for a thin stream |
| `sub n` | -4 to -40 | While the pool > 0: the glim **dies** and pool -= 1. Refills to n after 180 idle ticks | A toll; after n glims it lets the rest through |
| `half` | /2 | Every second matching crossing glim dies (a parity counter starting at "lives") | Never refilled; permanent halving |
| `split` | prism | **No clone, no gain**: the gate alternates the crossing glims left (vx = -0.75 units/tick) and right (+0.75), starting left (parity counter per gate) | World 3 on; spreads the stream |

- **Crowd cap and Overload:** if a clone would exceed 400 live glims it is not created and instead adds 100 (1.0 pt) to the charge
  meter.
- **Moving gates:** the gate's x offset is the integer triangle wave
  `off(t) = floor(|((t + phase) mod P) - P/2| x 4A / P) - A`, amplitude A (40 to 200 units), period P (240 to 720 ticks), phase 0..P-1. No trigonometry.
- **Barriers (world 4):** a static block `x0..x1`, 24 units thick, with 30 HP. A glim that touches it dies and deals 10 to it; at 0 HP
  it is gone. Enemies walk around it (they ignore it, it only absorbs glims).
- **Tint:** warm gates are drawn with an amber frame, cool with a teal frame, "any" with a white frame; negative gates have a violet
  hazard stripe on top of the tint frame. Labels are always plain text numbers.

## 6. Enemies, waves and the tower

- **Wave script:** each level is data: a list of `{ at tick, type, count, spacing ticks, x from, x to }` spawns (x is drawn in the
  range deterministically from the seeded generator) plus optional **burrows** (flank spawners at x = 60 or 940, y 600 to 900, world 3 on).
- **Phases:** bosses add extra spawn lists that trigger when the tower HP falls to 66 % and 33 % (and 15 % for the final boss).
- **Tower:** HP = tower hits x 10 (see `content-plan.md`, 12 hits at level 1 to 641 at level 60). It never regenerates. A
  **shielded tower** (world 3 level 40 on) takes only 5 per glim; champions ignore the shield.

## 7. Charge meter and champions

| Item | Value |
|---|---|
| Meter | 0 to **100 000** (centi-points), shown as a ring on the champion button |
| Passive | +50 per tick (33 s to fill on its own) |
| Kills | +300 per Murkling or Crawler killed by a glim, +1500 per Hulk, +4000 per Warden |
| Gates | +25 per clone created by a gate; +100 per clone lost to the crowd cap (Overload) |
| Scaling | All gains x (100 + 8 x charge-speed level + building bonus) / 100, integer arithmetic |
| Release | When the meter is full the champion button lights; tapping it (move flag `fireChampion`) spawns the champion at the cannon x and resets the meter to 0 (the Beacon Tower gives a head start at level start). Only one champion can be alive at once; the meter keeps filling and holds at full |

Champions are 5 distinct units; HP and damage use the same point scale as units.

| Champion | Unlock | Body | Ability (all automatic after release) |
|---|---|---|---|
| **Kiln Golem** | free at level 3 | HP 600, radius 34, walks up at 2.0 units/tick, contact damage 20 to each touched enemy every 12 ticks | **Quake**: every 90 ticks, a stomp of radius 150 deals 30 to every enemy in range (Murklings and Crawlers die, Hulks lose 30). At y <= 300 it stops and pounds the tower: 20 every 12 ticks plus Quake 30 on the tower |
| **Lumen Weaver** | level 12, 300 coins | Hovers over the cannon for 360 ticks, cannot be hit | **Bloom**: instantly adds **40 glims** in a fan (half warm, half cool; capped at 400), and for the 360 ticks the fire interval is halved (min 4) |
| **Sunlance Knight** | level 20, 600 coins | HP 250, radius 22, charges up at 8.0 units/tick, **pierces**: hits each enemy once for 40 and keeps going, taking the enemy's contact damage once | **Lance strike**: on reaching the tower it deals **1200** (120 hits, ignores the shield) and vanishes. If it dies first, nothing |
| **Hush Bell** | level 33, 1000 coins | Rises to y = 1000 at the cannon's x and holds for 300 ticks, cannot be hit | **Hush**: every enemy within 320 units is frozen (speed 0) for 300 ticks; when the bell tolls at the end, all of them take **20** |
| **Gale Heron** | level 48, 1500 coins | Hovers over the cannon for 480 ticks, cannot be hit | **Chain zap**: every 10 ticks the three enemies nearest the cannon line (highest y, ties to the lowest id) take **20** each; up to 2880 damage over the duration |

## 8. Win and lose

- **Win:** tower HP reaches 0. The run ends on that tick; the glims alive at that tick are the *survivors*.
- **Lose:** cannon integrity <= 0, or the run cap (10 800 ticks) is reached without a win.
- **Leaks:** an enemy crossing the cannon line removes integrity: Murkling 1, Crawler 1, Hulk 4, Warden 6.
- **Stars:** 1 = win; 2 = win with integrity at least 50 % of its maximum; 3 = win under the level's par time **and** integrity at
  least 80 %. A lost run scores 0.
- **Score** (also the leaderboard value of the daily): `score = 1000 + max(0, 7200 - ticks) + 5 x survivors + 1000 x stars + 50 x integrity`.
  Maximum about 13 800. `best` (the contract's second number) is the tower-destroyed tick count (lower is better, 0 when lost).

## 9. Replay and input log

The core's `Move` is a **segment of held input**: `{ ticks 1..31, aimX 0..1023, swap, fireChampion }`. `applyMove` runs `ticks` simulation ticks
with that input (the swap and champion taps apply on the first tick of the segment); a run that ends early inside a segment is
over and any later move is `move_after_end`. A move is packed into one integer
`(ticks - 1) + aimX x 32 + swap x 2^15 + fireChampion x 2^16` (below 2^17: 17 bits, so at most **4 characters** with the contract codec,
which writes 5 bits per character). A move without a tap is below 2^15 and takes 3 characters (an aim below 32 with no tap takes 2); a tap adds a fourth. The client samples input at most once every 3 ticks (20 Hz) and starts a new segment only when the
quantised aim, a tap or the 31-tick limit says so, so a 3-minute run is at most 10 800 / 3 = 3600 segments. The replay cap is **4000 moves**
(longer logs are refused with `too_long`): 4000 x 4 = 16 000 characters at the very worst, under `MAX_ENCODED_LENGTH` (20 000). A typical
bot run of a campaign level is 120 to 1800 moves, about 3 characters each (`difficulty-table.md`).
Options replayed with the log: `{ mode, level, fireLevel, hpLevel, crowdLevel, chargeLevel, champion }` (integers and strings
only); the daily uses a fixed loadout (see `content-plan.md`).

## 10. Rendering contract (for task 03)

- Pixi draws from a read-only snapshot of the sim state (`prev`, `curr`, alpha); the sim never imports Pixi.
- Pooled sprites: 400 glim sprites, 200 enemy sprites, one `ParticleContainer`-style batch per kind, no per-frame allocation
  (typed arrays for positions; sprites reused by index).
- Target: 60 fps with 400 glims and 200 enemies on a mid phone; the renderer drops particle effects before it drops frames.
