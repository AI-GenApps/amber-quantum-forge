# 2 Player Games: The Challenge — Reference Capture

- **App:** 2 Player Games: The Challenge (`com.JindoBlu.TwoPlayerGamesChallengeIOS`, v7.22.2.3679)
- **Device:** Physical iPhone 12 (390×844pt logical / 1170×2532px)
- **Total mini-games captured:** **115** (103 Two-Player, 12 Single-Player)
- **Data manifest:** [`games/manifest.json`](games/manifest.json)

## App Architecture & UX Patterns

### 1. Onboarding & Home Navigation
- **Splash & ATT:** Welcome screen (`screenshots/00-initial.png`) followed by App Tracking Transparency prompt (`screenshots/01-after-welcome.png`) straight into the game grid (`screenshots/02-home-menu.png`) — zero login or paywall wall at launch.
- **Top Bar:** Settings gear (left), `2 PLAYER GAMES` title, and Country/Language flag selector (right, `screenshots/04-top-right-flag.png`).
- **Filter Tabs & Search:** `All`, `2 Players` (`screenshots/05-tab-2players.png`), `1 Player` (`screenshots/06-tab-1player.png`), plus an inline search icon (`screenshots/07-search.png`) that filters the 2-column grid live (centering a single match).
- **Persistent Scoreboard & Tournament Footer:** Red (P1) and Blue (P2) score counters flank a green `PLAY TOURNAMENT` CTA (`screenshots/08-tournament.png`, `screenshots/09-tournament-lobby.png`, `screenshots/09b-tournament-bot.png`) supporting both 2-Player pass-and-play and 1-Player vs. Bot with a continuous difficulty slider.

### 2. Per-Game Entry, Controls & Exit UX
- **Pre-game Setup Card:** Every game opens a consistent modal showing title, brief rules summary, optional `How to Play` (`screenshots/12-how-to-play.png`) and game-specific `Settings` (`screenshots/11-game-settings.png`), plus mode buttons (`Play vs Friend`, `Play vs Bot`, `Online` where supported, or `Single Player`).
- **Split-Screen 2P Convention:** Red occupies the bottom half and Blue occupies the rotated top half of the portrait screen for face-to-face table play.
- **Accidental-Exit Protection:** Two-player games place a white right-edge `EXIT` semicircle tab that requires a **long-press (~1s)** to exit, preventing accidental mid-match taps. Single-player games use a standard top-left back chevron (`<`).

### 3. Settings & Monetization
- **Global Settings (`screenshots/03-settings.png`):** Volume slider, Resolution % slider, Max FPS cap (up to 60 FPS with live preview), Vibration toggle, Targeted Ads toggle, and Language selector.
- **Monetization (`screenshots/13-remove-ads-paywall.png` & `screenshots/catalog/page-15.png`):** Free-to-play with interstitial ads and a one-time **$6.99 Remove Ads** IAP surfaced both in the catalog footer (`Remove ads $6.99`, `More Games`, `Suggest a game`, `Restore purchases`) and as a periodic `GREAT OFFER` modal.

## App-Level Walkthrough Videos

| Video | Description |
| --- | --- |
| [`videos/01-menus-settings-modes.mp4`](videos/01-menus-settings-modes.mp4) | Home menu, Settings, Flag selector, All / 2P / 1P tabs, and Search |
| [`videos/02-tournament-flow.mp4`](videos/02-tournament-flow.mp4) | Tournament entry, PvP lobby, and PvBot difficulty selection |
| [`videos/03-full-catalog-scroll.mp4`](videos/03-full-catalog-scroll.mp4) | Full scroll through the entire mini-game catalog and footer |

## App-Level Screenshots

- Core screens: `screenshots/00-initial.png` through `screenshots/13-remove-ads-paywall.png`
- Full catalog grid (15 pages): `screenshots/catalog/page-01.png` through `screenshots/catalog/page-15.png`

## Mini-Game Catalog (115 Games)

| # | Title | Mode | Setup | Gameplay | Video |
| --- | --- | --- | --- | --- | --- |
| 01 | OOPS! | 2P | [setup](games/01-oops-setup.png) | [gameplay](games/01-oops-gameplay.png) | [mp4](games/01-oops.mp4) |
| 02 | GUESS THE PERSON | 2P | [setup](games/02-guess-the-person-setup.png) | [gameplay](games/02-guess-the-person-gameplay.png) | [mp4](games/02-guess-the-person.mp4) |
| 03 | THROW | 2P | [setup](games/03-throw-setup.png) | [gameplay](games/03-throw-gameplay.png) | [mp4](games/03-throw.mp4) |
| 04 | REFLEX RACE | 2P | [setup](games/04-reflex-race-setup.png) | [gameplay](games/04-reflex-race-gameplay.png) | [mp4](games/04-reflex-race.mp4) |
| 05 | FRUIT MERGE | 1P | [setup](games/05-fruit-merge-setup.png) | [gameplay](games/05-fruit-merge-gameplay.png) | [mp4](games/05-fruit-merge.mp4) |
| 06 | BARRIER | 2P | [setup](games/06-barrier-setup.png) | [gameplay](games/06-barrier-gameplay.png) | [mp4](games/06-barrier.mp4) |
| 07 | TRIPLE | 2P | [setup](games/07-triple-setup.png) | [gameplay](games/07-triple-gameplay.png) | [mp4](games/07-triple.mp4) |
| 08 | GOLF | 2P | [setup](games/08-golf-setup.png) | [gameplay](games/08-golf-gameplay.png) | [mp4](games/08-golf.mp4) |
| 09 | ULTIMATE TIC TAC TOE | 2P | [setup](games/09-ultimate-tic-tac-toe-setup.png) | [gameplay](games/09-ultimate-tic-tac-toe-gameplay.png) | [mp4](games/09-ultimate-tic-tac-toe.mp4) |
| 10 | YAZY CLASSIC | 2P | [setup](games/10-yazy-classic-setup.png) | [gameplay](games/10-yazy-classic-gameplay.png) | [mp4](games/10-yazy-classic.mp4) |
| 11 | CUP PONG | 2P | [setup](games/11-cup-pong-setup.png) | [gameplay](games/11-cup-pong-gameplay.png) | [mp4](games/11-cup-pong.mp4) |
| 12 | MAZE PAINT | 1P | [setup](games/12-maze-paint-setup.png) | [gameplay](games/12-maze-paint-gameplay.png) | [mp4](games/12-maze-paint.mp4) |
| 13 | FIND MATCH | 2P | [setup](games/13-find-match-setup.png) | [gameplay](games/13-find-match-gameplay.png) | [mp4](games/13-find-match.mp4) |
| 14 | SNAKES | 1P | [setup](games/14-snakes-setup.png) | [gameplay](games/14-snakes-gameplay.png) | [mp4](games/14-snakes.mp4) |
| 15 | BALL RUN | 1P | [setup](games/15-ball-run-setup.png) | [gameplay](games/15-ball-run-gameplay.png) | [mp4](games/15-ball-run.mp4) |
| 16 | LINE THEM UP | 1P | [setup](games/16-line-them-up-setup.png) | [gameplay](games/16-line-them-up-gameplay.png) | [mp4](games/16-line-them-up.mp4) |
| 17 | SLOT CARS | 2P | [setup](games/17-slot-cars-setup.png) | [gameplay](games/17-slot-cars-gameplay.png) | [mp4](games/17-slot-cars.mp4) |
| 18 | ARCHERY | 2P | [setup](games/18-archery-setup.png) | [gameplay](games/18-archery-gameplay.png) | [mp4](games/18-archery.mp4) |
| 19 | ANIMAL STACK | 2P | [setup](games/19-animal-stack-setup.png) | [gameplay](games/19-animal-stack-gameplay.png) | [mp4](games/19-animal-stack.mp4) |
| 20 | TARGET PRACTICE | 2P | [setup](games/20-target-practice-setup.png) | [gameplay](games/20-target-practice-gameplay.png) | [mp4](games/20-target-practice.mp4) |
| 21 | GRAVITY RUN | 2P | [setup](games/21-gravity-run-setup.png) | [gameplay](games/21-gravity-run-gameplay.png) | [mp4](games/21-gravity-run.mp4) |
| 22 | BLOCKS | 1P | [setup](games/22-blocks-setup.png) | [gameplay](games/22-blocks-gameplay.png) | [mp4](games/22-blocks.mp4) |
| 23 | DARTS | 2P | [setup](games/23-darts-setup.png) | [gameplay](games/23-darts-gameplay.png) | [mp4](games/23-darts.mp4) |
| 24 | TENNIS | 2P | [setup](games/24-tennis-setup.png) | [gameplay](games/24-tennis-gameplay.png) | [mp4](games/24-tennis.mp4) |
| 25 | CANNON DUEL | 2P | [setup](games/25-cannon-duel-setup.png) | [gameplay](games/25-cannon-duel-gameplay.png) | [mp4](games/25-cannon-duel.mp4) |
| 26 | BACKGAMMON | 2P | [setup](games/26-backgammon-setup.png) | [gameplay](games/26-backgammon-gameplay.png) | [mp4](games/26-backgammon.mp4) |
| 27 | SOCCER POOL | 2P | [setup](games/27-soccer-pool-setup.png) | [gameplay](games/27-soccer-pool-gameplay.png) | [mp4](games/27-soccer-pool.mp4) |
| 28 | SLIDING PUZZLE | 1P | [setup](games/28-sliding-puzzle-setup.png) | [gameplay](games/28-sliding-puzzle-gameplay.png) | [mp4](games/28-sliding-puzzle.mp4) |
| 29 | SPIN WAR | 2P | [setup](games/29-spin-war-setup.png) | [gameplay](games/29-spin-war-gameplay.png) | [mp4](games/29-spin-war.mp4) |
| 30 | KNIFE THROWER | 2P | [setup](games/30-knife-thrower-setup.png) | [gameplay](games/30-knife-thrower-gameplay.png) | [mp4](games/30-knife-thrower.mp4) |
| 31 | PULL THE ROPE | 2P | [setup](games/31-pull-the-rope-setup.png) | [gameplay](games/31-pull-the-rope-gameplay.png) | [mp4](games/31-pull-the-rope.mp4) |
| 32 | MATCHING NUMBERS | 1P | [setup](games/32-matching-numbers-setup.png) | [gameplay](games/32-matching-numbers-gameplay.png) | [mp4](games/32-matching-numbers.mp4) |
| 33 | TIC TAC TOE | 2P | [setup](games/33-tic-tac-toe-setup.png) | [gameplay](games/33-tic-tac-toe-gameplay.png) | [mp4](games/33-tic-tac-toe.mp4) |
| 34 | HAND SLAP | 2P | [setup](games/34-hand-slap-setup.png) | [gameplay](games/34-hand-slap-gameplay.png) | [mp4](games/34-hand-slap.mp4) |
| 35 | MEMORY | 2P | [setup](games/35-memory-setup.png) | [gameplay](games/35-memory-gameplay.png) | [mp4](games/35-memory.mp4) |
| 36 | POOL | 2P | [setup](games/36-pool-setup.png) | [gameplay](games/36-pool-gameplay.png) | [mp4](games/36-pool.mp4) |
| 37 | ROCK PAPER SCISSORS | 2P | [setup](games/37-rock-paper-scissors-setup.png) | [gameplay](games/37-rock-paper-scissors-gameplay.png) | [mp4](games/37-rock-paper-scissors.mp4) |
| 38 | PENALTY KICKS | 2P | [setup](games/38-penalty-kicks-setup.png) | [gameplay](games/38-penalty-kicks-gameplay.png) | [mp4](games/38-penalty-kicks.mp4) |
| 39 | RACING CARS | 2P | [setup](games/39-racing-cars-setup.png) | [gameplay](games/39-racing-cars-gameplay.png) | [mp4](games/39-racing-cars.mp4) |
| 40 | TANKS | 2P | [setup](games/40-tanks-setup.png) | [gameplay](games/40-tanks-gameplay.png) | [mp4](games/40-tanks.mp4) |
| 41 | SHIP BATTLE | 2P | [setup](games/41-ship-battle-setup.png) | [gameplay](games/41-ship-battle-gameplay.png) | [mp4](games/41-ship-battle.mp4) |
| 42 | THE LAST SASHIMI | 2P | [setup](games/42-the-last-sashimi-setup.png) | [gameplay](games/42-the-last-sashimi-gameplay.png) | [mp4](games/42-the-last-sashimi.mp4) |
| 43 | WHACK A MOLE | 2P | [setup](games/43-whack-a-mole-setup.png) | [gameplay](games/43-whack-a-mole-gameplay.png) | [mp4](games/43-whack-a-mole.mp4) |
| 44 | SHURIKEN BAMBOO | 2P | [setup](games/44-shuriken-bamboo-setup.png) | [gameplay](games/44-shuriken-bamboo-gameplay.png) | [mp4](games/44-shuriken-bamboo.mp4) |
| 45 | CHECKERS | 2P | [setup](games/45-checkers-setup.png) | [gameplay](games/45-checkers-gameplay.png) | [mp4](games/45-checkers.mp4) |
| 46 | CRABBY VOLLEY | 2P | [setup](games/46-crabby-volley-setup.png) | [gameplay](games/46-crabby-volley-gameplay.png) | [mp4](games/46-crabby-volley.mp4) |
| 47 | LIGHT FINGERS | 2P | [setup](games/47-light-fingers-setup.png) | [gameplay](games/47-light-fingers-gameplay.png) | [mp4](games/47-light-fingers.mp4) |
| 48 | GUARD AND THIEF | 2P | [setup](games/48-guard-and-thief-setup.png) | [gameplay](games/48-guard-and-thief-gameplay.png) | [mp4](games/48-guard-and-thief.mp4) |
| 49 | EXPLOSIVE FESTIVAL | 2P | [setup](games/49-explosive-festival-setup.png) | [gameplay](games/49-explosive-festival-gameplay.png) | [mp4](games/49-explosive-festival.mp4) |
| 50 | ARCHERY MASTER | 2P | [setup](games/50-archery-master-setup.png) | [gameplay](games/50-archery-master-gameplay.png) | [mp4](games/50-archery-master.mp4) |
| 51 | STICKY TONGUES | 2P | [setup](games/51-sticky-tongues-setup.png) | [gameplay](games/51-sticky-tongues-gameplay.png) | [mp4](games/51-sticky-tongues.mp4) |
| 52 | DUNG BATTLE | 2P | [setup](games/52-dung-battle-setup.png) | [gameplay](games/52-dung-battle-gameplay.png) | [mp4](games/52-dung-battle.mp4) |
| 53 | KING OF THE YARD | 2P | [setup](games/53-king-of-the-yard-setup.png) | [gameplay](games/53-king-of-the-yard-gameplay.png) | [mp4](games/53-king-of-the-yard.mp4) |
| 54 | PIRANHA RUSH | 2P | [setup](games/54-piranha-rush-setup.png) | [gameplay](games/54-piranha-rush-gameplay.png) | [mp4](games/54-piranha-rush.mp4) |
| 55 | POP IT | 2P | [setup](games/55-pop-it-setup.png) | [gameplay](games/55-pop-it-gameplay.png) | [mp4](games/55-pop-it.mp4) |
| 56 | MATH QUIZ | 2P | [setup](games/56-math-quiz-setup.png) | [gameplay](games/56-math-quiz-gameplay.png) | [mp4](games/56-math-quiz.mp4) |
| 57 | LUMBER JACK | 2P | [setup](games/57-lumber-jack-setup.png) | [gameplay](games/57-lumber-jack-gameplay.png) | [mp4](games/57-lumber-jack.mp4) |
| 58 | MANCALA | 2P | [setup](games/58-mancala-setup.png) | [gameplay](games/58-mancala-gameplay.png) | [mp4](games/58-mancala.mp4) |
| 59 | HAMMER HIT | 2P | [setup](games/59-hammer-hit-setup.png) | [gameplay](games/59-hammer-hit-gameplay.png) | [mp4](games/59-hammer-hit.mp4) |
| 60 | CORNHOLE | 2P | [setup](games/60-cornhole-setup.png) | [gameplay](games/60-cornhole-gameplay.png) | [mp4](games/60-cornhole.mp4) |
| 61 | CHICKEN JUMP | 2P | [setup](games/61-chicken-jump-setup.png) | [gameplay](games/61-chicken-jump-gameplay.png) | [mp4](games/61-chicken-jump.mp4) |
| 62 | BALLGAMES PHYSICS | 2P | [setup](games/62-ballgames-physics-setup.png) | [gameplay](games/62-ballgames-physics-gameplay.png) | [mp4](games/62-ballgames-physics.mp4) |
| 63 | BROKEN TILES | 2P | [setup](games/63-broken-tiles-setup.png) | [gameplay](games/63-broken-tiles-gameplay.png) | [mp4](games/63-broken-tiles.mp4) |
| 64 | COLOR WARS | 2P | [setup](games/64-color-wars-setup.png) | [gameplay](games/64-color-wars-gameplay.png) | [mp4](games/64-color-wars.mp4) |
| 65 | TAXI RACE | 2P | [setup](games/65-taxi-race-setup.png) | [gameplay](games/65-taxi-race-gameplay.png) | [mp4](games/65-taxi-race.mp4) |
| 66 | WRESTLE | 2P | [setup](games/66-wrestle-setup.png) | [gameplay](games/66-wrestle-gameplay.png) | [mp4](games/66-wrestle.mp4) |
| 67 | SNAKES & LADDERS | 2P | [setup](games/67-snakes-ladders-setup.png) | [gameplay](games/67-snakes-ladders-gameplay.png) | [mp4](games/67-snakes-ladders.mp4) |
| 68 | SLING PUCK | 2P | [setup](games/68-sling-puck-setup.png) | [gameplay](games/68-sling-puck-gameplay.png) | [mp4](games/68-sling-puck.mp4) |
| 69 | WHEELIE | 2P | [setup](games/69-wheelie-setup.png) | [gameplay](games/69-wheelie-gameplay.png) | [mp4](games/69-wheelie.mp4) |
| 70 | HAPPY HIPPOS | 2P | [setup](games/70-happy-hippos-setup.png) | [gameplay](games/70-happy-hippos-gameplay.png) | [mp4](games/70-happy-hippos.mp4) |
| 71 | SUDOKU | 1P | [setup](games/71-sudoku-setup.png) | [gameplay](games/71-sudoku-gameplay.png) | [mp4](games/71-sudoku.mp4) |
| 72 | SUMO | 2P | [setup](games/72-sumo-setup.png) | [gameplay](games/72-sumo-gameplay.png) | [mp4](games/72-sumo.mp4) |
| 73 | AIR HOCKEY | 2P | [setup](games/73-air-hockey-setup.png) | [gameplay](games/73-air-hockey-gameplay.png) | [mp4](games/73-air-hockey.mp4) |
| 74 | CHESS | 2P | [setup](games/74-chess-setup.png) | [gameplay](games/74-chess-gameplay.png) | [mp4](games/74-chess.mp4) |
| 75 | MINI GOLF | 2P | [setup](games/75-mini-golf-setup.png) | [gameplay](games/75-mini-golf-gameplay.png) | [mp4](games/75-mini-golf.mp4) |
| 76 | PAINT FIGHT | 2P | [setup](games/76-paint-fight-setup.png) | [gameplay](games/76-paint-fight-gameplay.png) | [mp4](games/76-paint-fight.mp4) |
| 77 | UNFAIR FISHING | 2P | [setup](games/77-unfair-fishing-setup.png) | [gameplay](games/77-unfair-fishing-gameplay.png) | [mp4](games/77-unfair-fishing.mp4) |
| 78 | FATAL SIEGE | 2P | [setup](games/78-fatal-siege-setup.png) | [gameplay](games/78-fatal-siege-gameplay.png) | [mp4](games/78-fatal-siege.mp4) |
| 79 | BOWLING | 2P | [setup](games/79-bowling-setup.png) | [gameplay](games/79-bowling-gameplay.png) | [mp4](games/79-bowling.mp4) |
| 80 | RAT RACE | 2P | [setup](games/80-rat-race-setup.png) | [gameplay](games/80-rat-race-gameplay.png) | [mp4](games/80-rat-race.mp4) |
| 81 | PIZZA MEMORY | 2P | [setup](games/81-pizza-memory-setup.png) | [gameplay](games/81-pizza-memory-gameplay.png) | [mp4](games/81-pizza-memory.mp4) |
| 82 | HAPPY BIRDS | 2P | [setup](games/82-happy-birds-setup.png) | [gameplay](games/82-happy-birds-gameplay.png) | [mp4](games/82-happy-birds.mp4) |
| 83 | HOT POTATO | 2P | [setup](games/83-hot-potato-setup.png) | [gameplay](games/83-hot-potato-gameplay.png) | [mp4](games/83-hot-potato.mp4) |
| 84 | DOTS AND BOXES | 2P | [setup](games/84-dots-and-boxes-setup.png) | [gameplay](games/84-dots-and-boxes-gameplay.png) | [mp4](games/84-dots-and-boxes.mp4) |
| 85 | WATER GAME | 2P | [setup](games/85-water-game-setup.png) | [gameplay](games/85-water-game-gameplay.png) | [mp4](games/85-water-game.mp4) |
| 86 | CARROM | 2P | [setup](games/86-carrom-setup.png) | [gameplay](games/86-carrom-gameplay.png) | [mp4](games/86-carrom.mp4) |
| 87 | FLAPPY JUMP | 2P | [setup](games/87-flappy-jump-setup.png) | [gameplay](games/87-flappy-jump-gameplay.png) | [mp4](games/87-flappy-jump.mp4) |
| 88 | SPIKE ATTACKS | 2P | [setup](games/88-spike-attacks-setup.png) | [gameplay](games/88-spike-attacks-gameplay.png) | [mp4](games/88-spike-attacks.mp4) |
| 89 | 23 YAZY | 2P | [setup](games/89-23-yazy-setup.png) | [gameplay](games/89-23-yazy-gameplay.png) | [mp4](games/89-23-yazy.mp4) |
| 90 | REVERSI | 2P | [setup](games/90-reversi-setup.png) | [gameplay](games/90-reversi-gameplay.png) | [mp4](games/90-reversi.mp4) |
| 91 | ROAD DODGE | 2P | [setup](games/91-road-dodge-setup.png) | [gameplay](games/91-road-dodge-gameplay.png) | [mp4](games/91-road-dodge.mp4) |
| 92 | SHUT THE BOX | 2P | [setup](games/92-shut-the-box-setup.png) | [gameplay](games/92-shut-the-box-gameplay.png) | [mp4](games/92-shut-the-box.mp4) |
| 93 | STAMPEDE | 2P | [setup](games/93-stampede-setup.png) | [gameplay](games/93-stampede-gameplay.png) | [mp4](games/93-stampede.mp4) |
| 94 | NUTS AND BOLTS | 1P | [setup](games/94-nuts-and-bolts-setup.png) | [gameplay](games/94-nuts-and-bolts-gameplay.png) | [mp4](games/94-nuts-and-bolts.mp4) |
| 95 | TAP MATCH | 1P | [setup](games/95-tap-match-setup.png) | [gameplay](games/95-tap-match-gameplay.png) | [mp4](games/95-tap-match.mp4) |
| 96 | SEA BATTLE | 2P | [setup](games/96-sea-battle-setup.png) | [gameplay](games/96-sea-battle-gameplay.png) | [mp4](games/96-sea-battle.mp4) |
| 97 | GUESS THE ANIMAL | 2P | [setup](games/97-guess-the-animal-setup.png) | [gameplay](games/97-guess-the-animal-gameplay.png) | [mp4](games/97-guess-the-animal.mp4) |
| 98 | CRASH IT | 2P | [setup](games/98-crash-it-setup.png) | [gameplay](games/98-crash-it-gameplay.png) | [mp4](games/98-crash-it.mp4) |
| 99 | BRAINROT STACK | 2P | [setup](games/99-brainrot-stack-setup.png) | [gameplay](games/99-brainrot-stack-gameplay.png) | [mp4](games/99-brainrot-stack.mp4) |
| 100 | GOLF FOOTBALL | 2P | [setup](games/100-golf-football-setup.png) | [gameplay](games/100-golf-football-gameplay.png) | [mp4](games/100-golf-football.mp4) |
| 101 | BRICK BLAST | 2P | [setup](games/101-brick-blast-setup.png) | [gameplay](games/101-brick-blast-gameplay.png) | [mp4](games/101-brick-blast.mp4) |
| 102 | PING PONG | 2P | [setup](games/102-ping-pong-setup.png) | [gameplay](games/102-ping-pong-gameplay.png) | [mp4](games/102-ping-pong.mp4) |
| 103 | 4 IN A ROW | 2P | [setup](games/103-4-in-a-row-setup.png) | [gameplay](games/103-4-in-a-row-gameplay.png) | [mp4](games/103-4-in-a-row.mp4) |
| 104 | TRAFFIC JAM | 2P | [setup](games/104-traffic-jam-setup.png) | [gameplay](games/104-traffic-jam-gameplay.png) | [mp4](games/104-traffic-jam.mp4) |
| 105 | MONEY GRABBER | 2P | [setup](games/105-money-grabber-setup.png) | [gameplay](games/105-money-grabber-gameplay.png) | [mp4](games/105-money-grabber.mp4) |
| 106 | PINBALL | 2P | [setup](games/106-pinball-setup.png) | [gameplay](games/106-pinball-gameplay.png) | [mp4](games/106-pinball.mp4) |
| 107 | STAR CATCHER | 2P | [setup](games/107-star-catcher-setup.png) | [gameplay](games/107-star-catcher-gameplay.png) | [mp4](games/107-star-catcher.mp4) |
| 108 | MINI SOCCER | 2P | [setup](games/108-mini-soccer-setup.png) | [gameplay](games/108-mini-soccer-gameplay.png) | [mp4](games/108-mini-soccer.mp4) |
| 109 | DISCO BATTLE | 2P | [setup](games/109-disco-battle-setup.png) | [gameplay](games/109-disco-battle-gameplay.png) | [mp4](games/109-disco-battle.mp4) |
| 110 | FRUIT DUEL | 2P | [setup](games/110-fruit-duel-setup.png) | [gameplay](games/110-fruit-duel-gameplay.png) | [mp4](games/110-fruit-duel.mp4) |
| 111 | BEACH BALL | 2P | [setup](games/111-beach-ball-setup.png) | [gameplay](games/111-beach-ball-gameplay.png) | [mp4](games/111-beach-ball.mp4) |
| 112 | BASKET BALL | 2P | [setup](games/112-basket-ball-setup.png) | [gameplay](games/112-basket-ball-gameplay.png) | [mp4](games/112-basket-ball.mp4) |
| 113 | SWORD THROWER | 2P | [setup](games/113-sword-thrower-setup.png) | [gameplay](games/113-sword-thrower-gameplay.png) | [mp4](games/113-sword-thrower.mp4) |
| 114 | SOLITAIRE | 1P | [setup](games/114-solitaire-setup.png) | [gameplay](games/114-solitaire-gameplay.png) | [mp4](games/114-solitaire.mp4) |
| 115 | FROZEN BEAKS | 2P | [setup](games/115-frozen-beaks-setup.png) | [gameplay](games/115-frozen-beaks-gameplay.png) | [mp4](games/115-frozen-beaks.mp4) |
