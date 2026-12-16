# Glimmerhorn — economy and progression

Two currencies, both **earned by playing**: coins (power) and gems (cosmetics). There are no ads, no IAP, no timers, no energy.
The numbers are implemented in `apps-games/crowd-cannon-core/src/economy.ts` (task 02) with a test that fails when this file and
the constants disagree; change both in the same commit and log it in `decisions-log.md`.

## Coins per level

`base(L) = 30 + 6 x L` for level L (36 at level 1, 390 at level 60); boss levels (15, 30, 45, 60) pay **x2**.

| Result | Coins |
|---|---|
| First win, 1 star | base |
| First win, 2 stars | base x 1.25 |
| First win, 3 stars | base x 1.50 |
| Improving stars on a replay | the difference to the new star tier (for example 1 to 3 stars pays 0.5 x base) |
| Any other winning replay | **40 %** of base |
| Loss | 0 |

All payouts are rounded down to integers and then multiplied by (100 + Coin Mint bonus) / 100. Total first-clear income of the
campaign: **13 800** coins at 1 star per level, **20 700** at 3 stars per level (before the Mint and replays).

## Gems

| Source | Gems |
|---|---|
| First 3-star clear of a level | 1 (max 60) |
| First clear of a world boss | +5 (4 bosses, 20) |
| Daily challenge | 1 per day, **+2 on every 7th streak day** |

Gems buy only cosmetics: cannon skin **Brass** (free, default), **Verdigris** 30 gems, **Moonsilver** 60 gems. Gems never buy power.

## Cannon upgrades (coins)

Four tracks, levels 0 to 10. The cost to go from level n to n+1 is `round5(base x ratio^n)` (rounded to the nearest 5):

| Track | Effect at level n | Base | Ratio | Costs for n = 0..9 | Track total |
|---|---|---|---|---|---|
| Fire rate | fire interval in tenths of a tick: 100, 95, 90, 85, 80, 75, 70, 65, 60, 55, 50 (n = 0..10; 10 ticks down to 5, half a tick per level) | 50 | 1.32 | 50 65 85 115 150 200 265 350 460 610 | 2350 |
| Unit HP | glim HP = 10 + 2n (10 to 30) | 40 | 1.34 | 40 55 70 95 130 175 230 310 415 555 | 2075 |
| Starting crowd | glims at tick 0 = 6 + 2n (6 to 26) | 30 | 1.30 | 30 40 50 65 85 110 145 190 245 320 | 1280 |
| Charge speed | meter gains x (100 + 8n) % (100 % to 180 %) | 45 | 1.33 | 45 60 80 105 140 185 250 330 440 585 | 2220 |

All four tracks together cost **7925** coins. Upgrades are applied in the campaign only; the daily challenge uses a fixed loadout.

## Champions

| Champion | Unlock | Coins |
|---|---|---|
| Kiln Golem | clear level 3 | 0 |
| Lumen Weaver | clear level 12 | 300 |
| Sunlance Knight | clear level 20 | 600 |
| Hush Bell | clear level 33 | 1000 |
| Gale Heron | clear level 48 | 1500 |

Total **3400** coins. One champion is equipped at a time (changeable on the Lantern Isle).

## Lantern Isle: base-building meta (8 buildings)

Each building has 5 levels. The cost of level k (1 to 5) is `unlockBase x [1, 2, 4, 7, 11][k - 1]` (so a building costs 25 x base in total).
A building is available once its unlock level is cleared. Bonuses are **small and passive**; the sum of all of them is worth far less
than the cannon tracks.

| Building | Effect per level (max at level 5) | Unlock (clear level) | Base cost | Costs L1 to L5 | Total |
|---|---|---|---|---|---|
| Lantern Forge | +2 % fire rate (max +10 %), applied as extra fire accumulation | 2 | 80 | 80 160 320 560 880 | 2000 |
| Muster Hall | +1 starting crowd (max +5) | 4 | 70 | 70 140 280 490 770 | 1750 |
| Charge Spire | +3 % charge gains (max +15 %) | 6 | 90 | 90 180 360 630 990 | 2250 |
| Bulwark Wall | +1 cannon integrity (max 12 to 17) | 8 | 100 | 100 200 400 700 1100 | 2500 |
| Coin Mint | +4 % coins from every win and daily (max +20 %) | 10 | 80 | 80 160 320 560 880 | 2000 |
| Chronometer | +3 % par time (max +15 %), makes the third star easier | 18 | 60 | 60 120 240 420 660 | 1500 |
| Greenhouse | +15 % daily challenge coins (max +75 %); at level 5 +1 gem per daily | 6 | 60 | 60 120 240 420 660 | 1500 |
| Beacon Tower | start each run with +4 % charge (max +20 %) | 30 | 110 | 110 220 440 770 1210 | 2750 |

All eight buildings together cost **16 250** coins. Building and track bonuses do not apply to the daily challenge.

## Balance targets

- Total coin sinks: 7925 (tracks) + 3400 (champions) + 16 250 (buildings) = **27 575**.
- Income: 13 800 to 20 700 from first clears, plus 40 % replays (a 3-star replay of a level-30 level pays 0.4 x 210 = 84), plus
  daily coins (about 100 to 240 per day). Everything is reachable, but maxing needs a few weeks of replays and dailies, so there is always a next goal.
- A player who buys nothing can clear levels 1 to 10 (tuned by the solver and a scripted bot in task 02). From level 11 the first upgrades are expected;
  by level 30 about 5 upgrade levels per track; level 60 is tuned for roughly 8 levels per track plus half the buildings.
- Spending order shown on the Isle screen: cheapest next upgrade first (a "next best" hint, no pressure).

## Save shape (synced to the cloud)

`{ version, coins, gems, stars[60], bestScore[60], tracks{fire,hp,crowd,charge}, buildings{8}, champions[5], equippedChampion, skin, skins[3], dailyStreak, lastDailyDate, dailyBestByDate, settings }`.
Coins and gems are client-authoritative (offline first); only the daily leaderboard is server-verified (by replay), so nothing
of monetary value depends on trusting the client.
