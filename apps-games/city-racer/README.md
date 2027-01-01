# Harbor Sprint

A 3D racing game for the browser: one lap of Lower Manhattan at sunset, against the clock. The streets and buildings come from public map data; the car, art and text are original.

![On South Street, the Brooklyn Bridge ahead](screenshots/south-street.png)

| Title | Maiden Lane | State Street |
|---|---|---|
| ![Title screen](screenshots/title.png) | ![Maiden Lane](screenshots/maiden-lane.png) | ![State Street](screenshots/state-street.png) |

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

## Address flags

`?fps` shows frame rate, draw calls and triangles. `?quality=low|high`, `?touch` and `?skipintro` force those. In the dev server only, `?map=fixture` loads a small test map and `?auto` drives the car.

## Layout

- `apps-games/city-racer`: Babylon.js scene, Preact overlay, input and saving.
- `apps-games/city-racer-core`: the fixed-step simulation, the map format and the map tool. No Babylon, no DOM.

It reuses car physics, input, the game loop and the scene setup from Street Royale (`city-drive`, `city-drive-core`), so check this game when changing those.

The map file and how to rebuild it are described in [`SOURCES.md`](../city-racer-core/content/maps/SOURCES.md). Map data © OpenStreetMap contributors (ODbL); building footprints from NYC Open Data.
