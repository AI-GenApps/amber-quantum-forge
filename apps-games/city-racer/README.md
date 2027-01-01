# Harbor Sprint

A 3D racing game for the browser on the streets of Lower Manhattan at sunset. The streets and buildings come from public map data; the car, art and text are original.

![Racing off South Street, the Brooklyn Bridge ahead](screenshots/south-street.png)

| Title | Maiden Lane | State Street |
|---|---|---|
| ![Title screen](screenshots/title.png) | ![Maiden Lane](screenshots/maiden-lane.png) | ![State Street](screenshots/state-street.png) |

## Modes

| | Race | Time Trial |
|---|---|---|
| Road | three rivals and city traffic | empty |
| Length | three laps | endless flying laps |
| Saved on the device | best place and total time per difficulty | best lap with splits |

Race has Easy, Medium and Hard. The rivals drive the same car as the player; the level sets how hard they drive, and they ease off or hurry a little by how far they are from you.

Places, the gap to the car ahead or behind, the last lap and the rivals on the small map are on screen. A rival close behind shows as an arrow in its colour. After the flag: the results, then Rematch, Change level or Title; after a win on Easy or Medium, the next level.

## Picture quality

Settings offers Auto, High, Medium and Low. Auto starts from the device and steps down when frames are slow. High adds bloom and shadows from all nearby vehicles, Medium shadows from the racers, Low a soft patch under each vehicle. A change made by Auto waits for the car to slow down, at most 3 s.

## Run it

From the repository root:

```bash
bun run city-racer:dev        # http://localhost:4070
bun run city-racer:typecheck
bun run city-racer:test       # both packages
bun run city-racer:build      # apps-games/city-racer/dist
```

## Controls

| | Keyboard | Gamepad | Touch |
|---|---|---|---|
| Steer | A D or arrows | left stick | left thumb buttons |
| Gas | W or up | RT or A | automatic (a setting) |
| Brake, reverse | S or down | LT or B | Brake |
| Drift | Space | X | Drift |
| Reset | R | Y | top button |
| Pause | Esc or P | Start | top button |

### Sharp corners

Steering alone does not get round the four sharp corners at speed: brake to about 90 km/h, then hold Drift and steer in. `CornerGuide` in `@city-racer/core` works out when, a sign says what to press, and on a phone the buttons to press light up. Settings can turn the signs off, or brake for the player ("Brake for me at corners", off at first).

## Routes

Three circuits on the same streets, listed in `src/game/routes.ts`: Harbor Loop, Hudson Run (long straights) and Seaport Dash (tight). Each has its own map file, made from the same source data, and only the chosen one is loaded. Picking another on the title loads the page again with `?route=<id>`, and best times are kept per route. To add one, describe it in `tool/map/config.ts` of the core package, build its file, and add it to `routes.ts`.

## Sound

Everything is made in code when the game loads (`src/audio/synth.ts`), so there are no sound files or licences. `mapping.ts` turns speed and gas into gears and revs, `stage.ts` is the Web Audio graph and `cues.ts` the beeps and chimes. It starts on the first press; M or Settings turns it off.

## Address flags

`?fps` shows frame rate, draw calls and triangles. `?quality=low|medium|high`, `?touch` and `?skipintro` force those. In the dev server only, `?map=fixture` loads a small test map and `?auto` drives the car, in a race too.

## Layout

- `apps-games/city-racer`: Babylon.js scene, Preact overlay, input and saving.
- `apps-games/city-racer-core`: the fixed-step simulation, the map format and the map tool. No Babylon, no DOM. `src/race/` holds the rivals, traffic, contacts and places.

`test/race/balance.test.ts` runs fifty seeded races with scripted players. Tune the level table in `src/race/levels.ts` against it.

It reuses car physics, input, the game loop and the scene setup from Street Royale (`city-drive`, `city-drive-core`), so check this game when changing those.

The map file and how to rebuild it are described in [`SOURCES.md`](../city-racer-core/content/maps/SOURCES.md). Map data © OpenStreetMap contributors (ODbL); building footprints from NYC Open Data.
