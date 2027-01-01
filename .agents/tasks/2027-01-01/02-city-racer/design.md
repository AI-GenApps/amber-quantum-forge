# Lower Manhattan racer: design for the map and one drivable loop

Status: settled 2027-01-01, before any product code. Scope: the map, one closed circuit, one car, a lap timer. Not in this stage: bots, a race menu, a garage, accounts, online play, phone apps, sound.

Numbers marked **measured** came from throwaway scripts run on the cached data or on the real `@city-drive/core` physics. All others are targets.

## 0. Who owns what

| Area | Owner | Files |
|---|---|---|
| Map | Agent A | `apps-games/city-racer-core/tool/**`, `src/map/**`, `test/map/**`, `content/maps/lower-manhattan.json`, `content/maps/SOURCES.md` |
| Driving and picture | Agent B | `apps-games/city-racer-core/src/{index.ts,car/**,track/**,lap/**}`, `test/{car,track,lap}/**`, `test/architecture.test.ts`, all of `apps-games/city-racer/**` |
| Shared contract | Frozen | `src/map/format.ts`, `content/maps/fixture-loop.json`, both `package.json` files, root `package.json`, `knip.json`, `bun.lock` |

- Agent A exports new map helpers from `src/map/index.ts` (`@city-racer/core/map`). Agent B exports everything else from `src/index.ts`, which already re-exports the map.
- Agent B builds against `@city-racer/core/maps/fixture-loop.json` and switches to `lower-manhattan.json` when A is done. The map address is one constant in `apps-games/city-racer/src/game/mapUrl.ts`. `?map=fixture` keeps the small one reachable in dev.
- All dependencies are installed. Nobody should need `bun install`. A change to `format.ts` needs both agents told through the orchestrator.
- `.git/info/exclude` hides both folders for now. Biome therefore skips them: format with `bunx biome check --vcs-enabled=false --write <files>`. The orchestrator removes those two lines before the first commit.

The fixture is a 730 m rounded rectangle, 260 by 120 m, driven anticlockwise, with 18 m corners, 8 buildings of several styles (one marked `woolworth`), a park, a pier, water to the south, a viaduct, trees, lamps, shade and four checkpoints.

## 1. Map

### Projection and area
- Origin latitude 40.7068, longitude -74.0102. `x = (lon + 74.0102) * 84506.34`, `north = (lat - 40.7068) * 111049.6`, `z = -north`, in metres. Over 1.5 km the error is a few centimetres.
- x is east, y up, z south. That is right-handed, like the Rapier world and Street Royale's scene, so nothing is mirrored.
- Buildings span x -704 to 731 and north -701 to 743 (**measured**). Map bounds: x and z from -900/-800 to 900/800.
- **Playable area in this stage: the circuit corridor only**, wall to wall. Its two edges are continuous smooth walls. Side streets are built and visible, but closed by race barriers. Opening the other streets is for the free-drive stage; the map already holds them.
- Natural edges for later: the Hudson, the harbour and the East River by sea wall. On land, the north edge just below Chambers Street and the east edge at the Brooklyn Bridge ramps.

### Ground
Flat. The circuit rises only about 9 m over 650 m, which is not noticeable at speed, and flat ground lets us reuse `PhysicsWorld.addGround()`.

| Surface | Drawn height |
|---|---|
| Water | -1.6 m |
| Road | 0 |
| Kerb (0.3 m pale strip), paving, park, pier | +0.05 m |
| Markings | +0.015 m, with depth offset |
| Shade | +0.07 m, with depth offset |

Physics is flat at y = 0 everywhere, so wheels sink 5 cm on a pavement. It cannot be seen, and there is no kerb to trip over.

### Streets
Drivable ways: `highway` is `trunk`, `primary`, `secondary`, `tertiary`, their `_link`s, `unclassified`, `residential` or `living_street`, and not `tunnel=yes` or `bridge=yes`. `pedestrian`, `service`, `footway`, `steps`, `cycleway` and `construction` are paving.

| Class | Road width in metres |
|---|---|
| trunk (each direction) | lanes x 3.5 + 1 |
| primary | max(11, lanes x 3.4) |
| secondary | lanes x 3.3 + 3 |
| tertiary | 12 |
| others | max(7, lanes x 3.2 + 2.5) |

Missing `lanes` counts as 1. Only 20 or so ways carry a real `width`, so it is ignored.

- **Widening.** The circuit needs none: it is at least 14.3 m from building to building everywhere (**measured**), and most of it has 20 m or more. We only move the racing line to the middle of the free space and give the car nearly all of it. No footprint is moved or cut.
- **Junctions.** Buffer every centreline with round joins and ends, then union them. Junction shapes fall out by themselves. Subtract buildings grown by 1.2 m and clip to land.
- **Pavement** is land minus road, kerb and park. **Kerb** is the road grown by 0.3 m minus the road, clipped to land minus buildings.
- **Elevated highway (FDR Drive).** Scenery only. The `bridge=yes` FDR ways become one `deck` beside South Street: 8 m wide per carriageway, deck top at 7.5 m, pillars every 18 m, ramping to the ground over 120 m at its south-west end. Pillars stay at least 1.5 m outside the circuit's right wall; drop any that do not.
- **Tunnels** are not drawn. **Brooklyn Bridge** ramps are not drawn from the data; the bridge is a hand-built landmark (section 4).

### Buildings
- 608 footprints, 9,716 points. Simplify with Douglas-Peucker at 0.6 m: 4,556 points and about 12,500 wall and roof triangles (**measured**).
- Heights are feet times 0.3048. Five records have height 0. Rule: if `height_roof` is missing or under 2.5 m, use 4 m when the footprint is under 60 m², otherwise the median height of the five nearest buildings, at most 20 m. Drop footprints under 12 m².
- Buildings start at y = 0. `ground_elevation` is ignored; two records lack it.
- Ring direction, holes and roof triangles are as `format.ts` says.

### Parks, piers, water, trees, lamps
- Coastline: the 13 `natural=coastline` ways join end to end from north-west to north-east, except one 101 m gap near (-760, -30 north). Bridge gaps under 150 m with a straight line and fail on larger ones. Close the ring through the north-east corner and clip to bounds. `shore` is that line clipped to bounds.
- Parks are `leisure=park` minus road. Piers are `man_made=pier`, plus an apron under any building outside land.
- Trees are not in the cache. Place them by seeded grid: parks at 11 m spacing with 3 m jitter, kept 2 m inside the park and 3 m from any wall; streets 14 m apart on paving at least 5 m wide, never within 1 m outside the circuit wall. At most 700. They are decoration and the source note says so.
- Lamps every 32 m, 0.8 m outside the circuit walls, alternating sides, only where the edge is not a building.

### Shade
The sun never moves, so building shade is baked: extrude each footprint away from the sun by `min(height, 400 m) / tan(24°)`, union, clip to land, remove buildings. **Measured:** 3,700 triangles, one draw call, no shadow map, under 4 s in the tool. South Street is in sun and the rest mostly in shade, which gives the lap two moods.

### Collision
Nothing is stored for it. The core derives boxes from `circuit.line/left/right` (section 3). Building walls for free drive can later come from the rings.

### Format
`apps-games/city-racer-core/src/map/format.ts`, `MAP_FORMAT = 1`: plain JSON, whole centimetres, flat number arrays. The loader throws when `format` differs. A full trial in decimetres was 285 KB, 113 KB gzipped (**measured**).

**Budget: at most 600 KB raw and 220 KB gzipped**, tested.

No tiles on disk: one small file is quicker than many. The renderer groups buildings into 200 m cells for culling. Each ground surface is one mesh.

### Tool
`bun run --filter @city-racer/core map:build -- --buildings <bld.json> --streets <osm.json>` runs `tool/build-map.ts` and writes `content/maps/lower-manhattan.json`. Parts: `tool/map/{project,streets,circuit,buildings,ground,shade,scatter,write}.ts`. Running twice on the same input gives the same bytes.

`--download` fetches the two sources fresh into a given folder with the User-Agent `map-build/1.0` and is otherwise unused. `--preview <file.svg>` draws a top view to check by eye.

Libraries: `clipper-lib` 6.4.2 (Boost licence) for union, difference and offset; `earcut` 3.2.5 (ISC) for triangles. Two traps:
- Do not set `StrictlySimple` in Clipper: the trial did not finish in two minutes with it.
- `earcut` does not promise a winding, so reorder each triangle and drop zero-area ones.

`content/maps/SOURCES.md` records dataset ids, query, dates, licences and the command. The raw files are not committed.

### Landmarks by city building number (BIN)
| `landmark` | BIN | Note |
|---|---|---|
| `one-wtc` | 1088469 | tapered glass, spire to 541 m |
| `three-wtc` / `four-wtc` | 1088797 / 1088795 | plain glass |
| `oculus` | 1089309 | white ribs |
| `woolworth` | 1087167 | setbacks, green pyramid |
| `eight-spruce` | 1087485 | rippled steel |
| `forty-wall` | 1001018 | setbacks, green pyramid, 283 m |
| `seventy-pine` | 1001007 | stepped crown and spire, 290 m |
| `twenty-exchange` | 1000830 | chamfered tower |
| `one-wall` | 1000815 | fluted limestone |
| `trinity` | 1001028 | church with spire, 84 m |
| `custom-house` | 1000042 | columns and mansard |
| `seventeen-state` | 1000020 | curved mirror glass |
| `castle-clinton` | 1077335 | low red ring |

The public name of a building is never drawn.

## 2. The circuit: "Harbor Loop"

Anticlockwise: South Street, Maiden Lane, Liberty Street, Broadway, State Street, Water Street, Whitehall Street, back to South Street. One-way rules are ignored, because the streets are closed for the race.

**Proof.** In the OSM graph (ways joined where points coincide) these streets form one closed path. Its raw length is **2,499 m**. Smoothed and centred it is **2,457 m**. Every sample is on land. Smallest room from the line: 6.8 m left, 6.5 m right; smallest sum 14.3 m, at Old Slip; Maiden Lane is 16.8 m or more. Tightest radius 15 m. All **measured**.

| Distance from the line (m) | x | z | Latitude, longitude | Where |
|---|---|---|---|---|
| 0 | -69 | 553 | 40.70182, -74.01101 | South Street, start and finish |
| 110 | 36 | 515 | 40.70217, -74.00977 | long left-hand sweep by the water |
| 300 | 186 | 402 | 40.70318, -74.00800 | Old Slip, narrowest part of the straight |
| 500 | 341 | 275 | 40.70433, -74.00617 | flat out beside the viaduct |
| 635 | 444 | 187 | 40.70512, -74.00494 | braking, 90° left, radius 15 m |
| 720 | 408 | 122 | 40.70570, -74.00537 | Maiden Lane |
| 840 | 321 | 40 | 40.70644, -74.00641 | narrow canyon |
| 960 | 236 | -45 | 40.70720, -74.00741 | onto Liberty Street |
| 1080 | 142 | -120 | 40.70788, -74.00851 | fast kinks past the plaza |
| 1290 | -20 | -254 | 40.70909, -74.01043 | 85° left, radius 16 m |
| 1420 | -97 | -159 | 40.70823, -74.01134 | Broadway, sun ahead, church on the right |
| 1700 | -246 | 78 | 40.70610, -74.01311 | flat out downtown |
| 1840 | -317 | 198 | 40.70501, -74.01395 | Bowling Green |
| 2040 | -358 | 392 | 40.70327, -74.01444 | State Street, sweeping left round Battery Park |
| 2160 | -296 | 489 | 40.70240, -74.01370 | tightening left, radius 40 m |
| 2245 | -218 | 507 | 40.70224, -74.01278 | Water Street to Whitehall, 80° right, radius 18 m |
| 2330 | -189 | 582 | 40.70156, -74.01243 | 90° left, radius 18 m, onto South Street |

- **Landmark view.** From about 90 m after the line until the braking point for Maiden Lane, the Brooklyn Bridge's Manhattan tower is unblocked and within 35° of straight ahead (**measured** line of sight). It starts about 1,120 m away and ends about 600 m away. Secondary: the church on Broadway, the curved glass tower on State Street, the harbour over Battery Park. One World Trade Center is *not* usefully visible from this loop, so the intro camera shows it.
- **Building the line** in `tool/map/circuit.ts`. Take the named ways by shortest path through these points (x, north): (-195,-570), (200,-420), (465,-170), (235,50), (80,190), (-25,265), (-200,-10), (-345,-250), (-355,-380), (-225,-485). Then:
  1. Resample at 4 m and smooth with a Gaussian of 4 m.
  2. Four passes of: shift by up to 3 m toward the middle where a wall is nearer than 9 m; smooth (11 m in the first pass, 4 m after); resample.
  3. Rotate so sample 0 is the start line.
- **Width.** Each side is `min(7.5, room - 0.6)`, or up to 9 where the radius is under 30 m. Smooth over 20 m, never exceeding the room. Result: 5.9 m or more per side. If smoothing makes neighbouring wall points cross on the inside of a corner, reduce that side.
- **Edges.** `building` when a wall is within 2.5 m outside the edge; `railing` beside park or water; otherwise `barrier`, which also closes side streets.
- **Checkpoints** at about 0, 300, 600, 960, 1,270, 1,560, 1,900 and 2,210 m.

## 3. Driving

### Reused from `@city-drive/core` by import, unchanged
`createPhysicsWorld`, `PhysicsWorld`, `createCar`, `Car`, `BASELINE_CAR` as the base of our spec, `CarInput`, `CarState`, `RespawnDetector`, `SimClock`, `FIXED_DT`, `quatFromForward`, `rotateVec`, `uprightness`, `hashNumbers`. Import the package root; there are no finer exports and the bundler drops the rest.

Reused from `@city-drive/app` by deep import, since that package has no export list. All are free of Street Royale state, and a trial build with them passed:
`src/input/index`, `src/game/loop`, `src/game/interpolate`, `src/perf/governor`, `src/render/scene`. Import nothing else from it.

### New, in `city-racer-core/src`
| File | Content |
|---|---|
| `car/spec.ts` | `RACER`: the numbers below |
| `car/racer.ts` | `Racer`: owns a `Car`, drift state, helpers. Registers on `PhysicsWorld` after the car and applies impulses through `world.world.getRigidBody(car.bodyHandle)` |
| `track/track.ts` | circuit in metres; nearest sample (searches near the last one, full search after a reset), distance along, signed side offset, direction |
| `track/walls.ts` | wall boxes |
| `lap/lap.ts` | countdown, checkpoints, lap time, wrong way |
| `sim.ts` | `RaceSim`: world, track, racer, lap; `step(input)`, `state()`, `hash()` |

### Spec
Changes from `BASELINE_CAR`: `engineForce` 12500, `topSpeedKmh` 232, `brakeForce` 20000, `frictionSlip` 3.2, `maxLateralG` 2.1, `comDrop` 0.45, `highSpeedSteerAngle` 0.02, `handbrakeGripFactor` 0.6, `handbrakeFactor` 0. Mass stays 1200 kg. Steering by speed is the existing `steerLimit`.

### Drift
The handbrake no longer locks the rear wheels; it loosens them, and the racer holds the slide.
- Starts when the handbrake is held, speed is over 43 km/h and steering is over 0.2. While drifting, the car gets `handbrake: true` even after the button is released.
- Yaw torque steers the slip angle to `steer x 0.4 rad` with the button held, or `steer x 0.28 rad` after, and at full throttle adds 8 m/s² of drive along the nose, only to win back speed the slide lost: never past the speed the drift began at, and not against a wall.
- Ends when steering is under 0.15 and slip under 8°, or under 29 km/h.

### Helpers
- **Wall glide.** Walls have friction 0 with the `Min` combine rule. Touching a wall at under 25° turns the nose parallel within 0.3 s.
- **Air.** With no wheel on the ground, damp roll and pitch rates by 4 per second and ignore steering. Add downforce of 0.3 g at 200 km/h.
- **Recovery.** `RespawnDetector` with flip 1.2 s and stuck 1.5 s (after 0.7 s held against a wall the HUD says "Hold Brake to reverse, or Reset"), plus any position below -2 m or outside the walls by over 1 m. Reset puts the car on the line at the last good sample, facing forward, 0.8 m up, with the clock still running. Same for the reset button.

### Walls
One fixed box per pair of samples per side: 0.5 m thick placed outward, 6 m tall, overlapping neighbours by 0.3 m. About 1,230 boxes. Lengths follow the left and right offset points, not the centreline.

### Lap
- Grid: 12 m behind the line, standing. Countdown 3, 2, 1, GO with one second each and input ignored. The clock starts on GO.
- A checkpoint counts when the car passes its sample within the corridor, moving forward, in order. The line counts only after all the others. Later laps are flying. Times are `ticks / 60`.
- Wrong way: speed along the track under -3 m/s for 1 s. Clears after 0.5 s forward.

### Determinism
Fixed 1/60 s step. No clock, no `Math.random`. In `src`, trigonometry uses `detSin` style helpers or plain arithmetic: compare `sin(slip)` from dot products rather than calling `asin`. `@city-drive/core` does not export `detSin`, so write the two or three lines needed. `test/architecture.test.ts` copies the forbidden-word test of Street Royale's core.

### Target numbers, each a test
| Check | Accept | Trial result |
|---|---|---|
| 0 to 100 km/h | 2.6 to 3.2 s | 2.82 s |
| 0 to 200 km/h | 6.5 to 8.5 s | 7.58 s |
| Top speed | 215 to 230 km/h | 222 |
| Brake 100 to 0 | 18 to 28 m | about 22 m with a slightly stronger brake |
| Brake 200 to 0 | 75 to 105 m | about 83 m, same note |
| Cornering at 120 km/h, full lock | 1.9 to 2.4 g, body slip under 6° | about 2.2 g, 1° |
| Turn radius at 60 km/h | 11 to 16 m | 13 m |
| Drift from 120 km/h, button 0.4 s, full steer 1.8 s | peak slip 25 to 38°, at least 70% of entry speed kept, 80 to 130° turned | 32°, 78%, 111° |
| After releasing steer in a drift | slip under 5° within 0.6 s | about 0.4 s |
| Full lock at top speed, both ways | uprightness over 0.9 | 1.0 |
| Wall at 150 km/h and 10° | at least 88% of speed after 0.5 s, nose within 6° of the wall | not tried |
| Wall at 100 km/h and 45° | 40 to 75% kept, never through | not tried |
| Flipped car | driving again within 1.5 s | not tried |
| Same inputs twice, 60 s | same `hash()` | |
| Autopilot lap on Harbor Loop | finishes with no reset in 55 to 85 s | point-mass estimate 52 to 56 s |
| CPU per step, Node, median | under 0.7 ms | |

Street Royale takes 3 to 4 s to reach 60 km/h and tops out near 110, so this is twice as fast. The trial's drift angle fades when speed runs low; that is wanted.

## 4. Look: "Copper Hour"

Late sun low over the harbour, shining from the south-west almost straight down Broadway. Warm stone, teal glass, indigo shade, peach haze. Flat-shaded low poly, with detail from code instead of photographs. It must read as an evening in New York, not as a grey city model.

### Light
- Sun from bearing 222°, 24° high. Light travels along (0.611, -0.407, -0.679). Colour `#FFC07A`, intensity 1.15.
- Sky light: hemisphere, top `#8FA6D8`, ground `#6B4A55`, intensity 0.75.
- Fog, linear: `#F0B08A`, from 220 m to 1,500 m (1,000 m on Low). Buildings far north fade into it.
- Sky: a dome with a shader, `#26356B` overhead, `#6C7FB5`, `#F2A57C`, `#FFD9A0` at the horizon, brighter around the sun with a soft disc. A few flat cloud bands `#D98A86`.

### Palette
| Thing | Colours |
|---|---|
| Road, kerb, paving | `#4A4654`, `#E6D3BC`, `#B9A698` |
| Shade overlay | `#1B1F4A` at 0.45 |
| Park, trees | `#7E9A4E`; crowns `#8FA348`, `#C98B3B`, `#B5563A`; trunks `#5B4038` |
| Water | `#2F6F7E` deep, `#F7B27A` glitter |
| Limestone, brick, sandstone | `#E8CFAE`, `#B4603F`, `#D39A68` |
| Dark brick, white stone | `#7A3F3A`, `#F1E2CC` |
| Glass: teal, blue, bronze | `#3E7C86`, `#4A6A9C`, `#8A5A44` |
| Lit window | `#FFD27A` |
| Copper roofs | `#6FA893` |
| Race barriers | `#F4EBDD` and `#FF5A36` |
| Car | body `#FF4B2E`, stripe `#FFF3DF`, glass `#1F2547` |
| Interface | ink `#1F2547`, cream `#FFF3DF`, accent `#FF5A36`, good `#5FD0A5` |

### Facades
One `StandardMaterial` with a `MaterialPluginBase` plugin for all ordinary buildings. Vertex data: position, normal, colour, and uv holding metres along the wall and metres up. A second small attribute holds style and a random seed. The shader draws:
- Floors and window bays by style: bay 1.6 to 4.5 m, floor 3.4 to 4.2 m.
- Darker recessed panes that mirror a two-colour sky gradient, and about one window in eight lit warm, chosen by hash.
- A taller shop floor with dark openings, warm light and plain coloured awnings. No words or signs.
- A cornice line at the top and a darkening toward the street over the lowest 25 m.
- Sun glint on glass walls facing the sun.
- Window detail fades to its average colour by `fwidth`, so distance does not shimmer.

| `style` | Look | The tool's rule, first match wins |
|---|---|---|
| 0 | brick walk-up | built before 1945, under 30 m, hash even |
| 1 | sandstone walk-up | built before 1945, under 30 m |
| 2 | limestone tower with piers | built before 1945 |
| 3 | white grid | 1945 to 1975 |
| 4 | bronze glass bands | 1976 to 1995 |
| 5 | blue curtain wall | after 1995, 100 m or taller |
| 6 | teal glass | after 1995 |
| 7 | dark brick | year unknown |

Pre-war towers over 90 m get two setbacks at 60% and 82% of height, scaled 0.86 and 0.7 about the footprint centre, but only where the ring is convex enough that the smaller ring stays inside. Flat roofs get one or two boxes or a water tank by seed. The renderer does both.

### Landmarks
`render/landmarks.ts`, one small function each, using the same facade material and at most 1,500 triangles each. In this stage: `seventeen-state`, `trinity`, `custom-house`, `castle-clinton`, `forty-wall`, `seventy-pine`, `twenty-exchange`, `woolworth`, `one-wtc`, `eight-spruce`. The others use the ordinary path.

**Brooklyn Bridge**, not in the map file: Manhattan tower at about (940, -145), Brooklyn tower at (1,295, 185), both in x, z. Derived by extending the OSM bridge line, so good to about 20 m. Stone towers 84 m high with twin pointed arches, drawn 1.25 times as tall, deck at 41 m, main cables and a fan of stays as thin flat strips. It ignores half the fog, so it stays clear.

### Everything else
- **Markings:** broken centre line, edge lines and zebra crossings as triangles in the `marking` surface, cream `#F3E3C8`. Start line is a chequer strip.
- **Trees:** two low-poly crowns with thin instances. **Water:** one plane with a scrolling procedural glitter toward the sun. **Skyline:** one ring of flat Brooklyn and New Jersey silhouettes at 1,700 m in two haze tones, plus a small statue silhouette toward (-2,890, 1,950), pulled in to 1,600 m and scaled to match.
- **Viaduct:** pale green steel deck and pillars.
- **Car:** original, made in code in `render/carModel.ts`. A low wedge coupe with wide rear arches, one cream stripe, round tail lights and a small ducktail, 4.3 x 1.9 x 1.2 m, about 1,200 triangles, wheels separate. No badge. The collider is Street Royale's. Blob shadow; body tint drops 30% where `circuit.shade` is 1.
- **Speed effects:** field of view 0.85 to 1.15 rad from 60 to 220 km/h, thin air streaks past 150 km/h, tyre smoke and fading skid marks in a drift, small camera shake on a hit, brake lights.
- **Camera:** chase, 6.2 m behind and 2.5 m up, looking 9 m ahead, easing back to 7.6 m at speed. In a drift it follows the direction of travel by 60%. It stays inside the track walls by a 2D test with the wall lines. Before the first lap, a 5 s skippable flyover from the harbour shows the skyline with the tapered tower.
- Honour `prefers-reduced-motion`: no shake, no streaks, no flyover.

## 5. Budgets

| | High | Low |
|---|---|---|
| Draw calls, worst pose | 110 | 70 |
| Triangles, worst pose | 220,000 | 120,000 |
| Texture memory | 24 MB | 12 MB |
| Pixel ratio cap | 2 | 1.25 |
| Trees | all | half |
| Air streaks, smoke, glint | yes | smoke only, fewer |
| View and fog | 1,500 m | 1,000 m |
| Antialiasing | yes | no |

- **Download.** The engine, physics, input and a map together came to 5.3 MB raw, about 2 MB gzipped, of which Rapier is 4.3 and 1.65 (**measured**). Budget for everything: **7 MB raw, 2.6 MB gzipped**. No image, model or font file is needed beyond an icon; use the system font stack with heavy italics for numbers.
- **Automatic choice.** Start Low when the pointer is coarse, or `deviceMemory` is 4 or less, or there are 4 or fewer cores; otherwise High. `QualityGovernor` with four steps then adapts: High, High at ratio 1.25, Low, Low at ratio 1. Antialiasing is fixed at start. Settings offers Auto, High and Low, saved.
- **Goal on real devices:** 60 fps on a mid-range laptop, 30 or better on a mid-range phone. Only the owner's test can confirm it, because this machine draws in software.

## 6. Controls and screens

| | Keyboard | Gamepad | Touch |
|---|---|---|---|
| Steer | A D or arrows | left stick | two buttons, left thumb |
| Gas | W or up | RT or A | automatic |
| Brake, reverse | S or down | LT or B | button, right thumb |
| Drift | Space | X | large button, right thumb |
| Reset | R | Y | small button, top |
| Pause | Esc or P | Start | small button, top |

- Automatic gas on touch is a setting, on by default. Brake overrides it. Buttons are at least 72 px and sit inside the safe area.
- The gamepad's Start button is new; read it in our own code. Street Royale's input stays unchanged.
- Portrait on a touch device shows "Turn your phone sideways" and pauses. Hiding the tab pauses. Resume counts 3, 2, 1.
- **HUD.** Speed bottom right; lap time and number top centre; best and last lap under it; split against the best lap at each checkpoint; small map bottom left on desktop and top left on touch, turning with the car; the street name on entering it. "Wrong way" and the countdown sit large in the centre.
- **Guidance.** The next checkpoint is a tall thin light gate across the road. Chevron boards `#FF5A36` stand outside the four tight corners, starting 60 m before.
- **Screens:** title (Drive, Settings, Credits), pause (Resume, Restart, Settings, Credits), and a short lap-finished banner that never stops the car. Keyboard and gamepad can reach every button.
- **Saved on the device**, `localStorage` key `games.city_racer.v1`: best lap with its splits per circuit id, quality, automatic gas. Bad or missing data falls back to defaults, and blocked storage does not break the game.

### Credits screen
> Map data © OpenStreetMap contributors, available under the Open Database License. openstreetmap.org/copyright
>
> Building footprints and heights: Building Footprints, NYC Open Data, City of New York, Office of Technology and Innovation. Changed for this game. The City makes no promise about its accuracy and does not endorse this game.
>
> The map file made from this data is available under the Open Database License.
>
> Made with Babylon.js (Apache 2.0), Rapier (Apache 2.0) and Preact (MIT).

"OpenStreetMap" and the licence are links. A short "© OpenStreetMap contributors" link also stays on the title and pause screens. The ODbL text says the processed map must be offered under the same licence, so the credits link to the JSON file itself. The owner should confirm this reading and the NYC terms before a public launch.

## 7. App files

```
apps-games/city-racer/src/
  main.ts  brand.ts
  game/    mapUrl.ts  load.ts  session.ts  storage.ts  quality.ts
  input/   controls.ts  pause.ts
  render/  world.ts  sky.ts  ground.ts  water.ts  buildings.ts  facade.ts  landmarks.ts
           bridge.ts  skyline.ts  trees.ts  viaduct.ts  barriers.ts  gates.ts
           carModel.ts  carView.ts  effects.ts  camera.ts  stats.ts
  ui/      App.tsx  Hud.tsx  Minimap.tsx  Touch.tsx  Screens.tsx  Credits.tsx  ui.css  format.ts
```

Dev server: `bun run city-racer:dev`, port 4070. Flags: `?fps`, `?map=fixture`, `?quality=low|high`, `?touch`, `?skipintro`, and `?auto` in dev builds only, which drives the autopilot for screenshots.

Use only deep Babylon imports. Create the scene with Street Royale's `createScene`. Show a plain message when WebGL2 is missing or the map fails to load, with a retry button.

## 8. Tests and acceptance

**Map (A), in `test/map/`:** format and size budget; whole centimetres; winding; no ring crosses itself; road, kerb, paving and park areas do not overlap by more than 0.1%; surfaces plus buildings cover land to within 1%; circuit length 2,400 to 2,500 m; closed, steps 3 to 5 m; radius at least 13 m; every wall point at least 0.3 m clear of every building and on land or pier; both sides at least 5.9 m; wall lines do not cross themselves; streets in the order of section 2; checkpoints in order; every landmark BIN found once; no drivable tunnel; same bytes when built twice (uses a small cut-out input kept in `test/fixtures/`, since the raw data is not committed).

**Core (B):** every row of the table in section 3, on flat ground or the fixture; lap rules including a skipped checkpoint, a reversed line crossing and a reset; purity. When the real map exists, the autopilot lap on it.

**App (B):** draw calls and triangles with `NullEngine` at 12 poses round the circuit, for both levels; face winding and normals of ground and walls; storage fallbacks; HUD, pause, touch and credits wording with happy-dom; only deep Babylon imports; build size from a script or test on `dist`.

**By eye:** screenshots at 1280 x 720 and 844 x 390 of the title, start line, bridge view, Maiden Lane, Liberty corner, Broadway, State Street, a drift and the credits. Ask: does it look like New York in the evening, is the road clear, would anyone call it grey boxes?

**Owner:** drives it on a laptop and a phone. The next stage waits for that.

## 9. Registration and deployment

Already done in this step: workspaces, `bun.lock`, root scripts `city-racer:{dev,build,test,typecheck}`, `knip.json`.

Still to do, after both agents finish. Re-read each file first, since another team edits some of them:

| File | Change |
|---|---|
| `scripts/games/registry-types.ts` | add `"city_racer"` after `"city_drive"`; add `"web"` to `GamePlatform` |
| `scripts/games/registry-games.ts` | entry after `city_drive`: engine `web`, rendering `babylon`, platforms `["web"]`, `identity("cityracer")`, title "Harbor Sprint" |
| `scripts/games/registry.ts` | `validateEngine` and `webEngineMessage` treat only `city_drive` as Babylon; include `city_racer`, pointing to `bun run city-racer:build` |
| `scripts/games/cloudflare.ts` | add `"city-racer"` to `slugs`; that alone creates `w3games-city-racer`. Published 2027-01-01 after the licence check in the plan. |
| `.agents/games/city-racer/README.md` | new, because the registry links to it |
| `README.md`, `docs-internal/gaming/app-source-registry.md` | one row each, port 4070, plus the README command row. Exact format is tested |
| `.github/workflows/city-racer-ci.yml` | new, like `city-drive-ci.yml`; also trigger on `city-drive/**` and `city-drive-core/**`, since we import them |
| `.git/info/exclude` | remove the two temporary lines |

Tests with fixed lists that must change with it:
- `scripts/games/cloudflare.test.ts`: count 15 becomes 16, and the test name.
- `scripts/games/registry-web.test.ts`: the exact web game list, `WEB_GAME_COUNT` and the names with counts. `city_racer` is not in `NEW_WEB_GAMES`, which expects DOM rendering and a phone app, so give it its own case.
- `scripts/games/affected.test.ts`: the full `web_apps` list, in registry order.
- `scripts/games/codegen.test.ts`: add `city_racer` to the excluded ids.
- `scripts/internal-docs.test.ts` has no list, but fails until both document rows exist.

`game-apk.yml`, `game-ios.yml`, Steam, Playgama and portal lists stay as they are: this game is web only. Pushing to `main` runs `deploy-cloudflare-games.yml`, which builds and publishes every listed site. It refuses files over 25 MB and source maps.

## 10. Open points
- Sound is left out of this stage. Driving will feel flatter without an engine note; it is the first thing to add if the owner finds it dull.
- Importing five files from `@city-drive/app` ties the two games. If Street Royale changes one, our tests must catch it; move them to a shared package if a third game needs them.
- The Brooklyn Bridge position, building styles and tree places are estimates, not survey data.
- Wall contact and recovery numbers are targets that no trial has confirmed.

## 11. Changed while building the driving and picture (2027-01-01)

- **Walls are not colliders.** A row of boxes stopped a car at 150 km/h dead on a joint (to 47 km/h in the test), and a thin mesh let it through. `track/walls.ts` now solves the four corners of the car against the wall lines in plan view, and `car/racer.ts` removes the speed into the wall.
- **Drift target** is sin 0.52 held and 0.36 let go (not 0.4 and 0.28 rad), which gives the wanted 25 to 38 degree peak.
- **Draw calls:** the flat surfaces and sea wall are one mesh, and lamp posts and heads are one mesh, to stay inside 70 on Low (worst 67 of all sampled places; 70 on High).
- **Measured:** autopilot lap on Harbor Loop 62.6 s with no reset, median step 0.06 ms, build 6.53 MB raw and 2.25 MB gzipped, no textures.

## 12. Changed while joining the map and the driving (2027-01-01)

- **Circuit street.** The map names the short stretch the design calls Water Street as State Street, which is how OpenStreetMap tags it.
- **Camera** sits 6.8 to 8.2 m back (not 6.2 to 7.6), so the whole car is on screen.
- **Light** in the canyons: sky light 0.9 (not 0.75), shade overlay 0.4 (not 0.45), and walls darken less toward the street.
- **Car:** brighter tail lights on a dark panel, and the cream stripe now shows (its faces were wound backwards).
- **Water** reflects less of the sky, so it reads as water beside the pale paving.
- **HUD** time and speed sit on a dark backing; they were lost against sunlit walls.

## 13. Changed after the owner's first drive (2027-01-01)

The owner said it runs smoothly, that steering is sometimes too sharp, and agreed that drifting should give a small reward but not pay when held all lap.

- **Steering** builds up instead of jumping to full: full lock takes 0.14 s from standstill and about 0.4 s at 200 km/h. Letting go straightens in 0.11 s. The largest steering angle is unchanged.
- **Drift** no longer wins back speed the brakes took. Holding the button for over 0.35 s without sliding drags at 3 m/s².
- **Drift exit:** a slide that turned the car more than 0.6 rad without touching a wall ends with a push of 7 m/s² for 0.6 s, up to 200 km/h. `Racer.boost` tells the picture and sound when it is on.
- Scripted lap: 59.5 s clean, 63.9 s holding Drift.
