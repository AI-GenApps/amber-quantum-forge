# Harbor Sprint, stage 2: richer look, rivals and traffic

Status: settled 2027-01-01, before the product code. Builds on [design.md](design.md). Steering and drift values in `car/spec.ts` and `car/racer.ts` stay as they are.

**Measured** means it came from a throwaway trial on the real map, physics or renderer. Everything else is a target. This machine draws in software, so no number here says how fast a real phone is.

Trial code, for reference only (not reviewed, may be deleted at any time): `/tmp/claude-1002/-home-ashutosh-PROJECTS-AI-GenApps-mobile-games/c98baa7f-f84b-4073-8b87-868467aad07b/scratchpad/racer.yABf`. Look: `app/src/render/{city,groundShader,facadeShader,smoothCar}.ts`, pictures in `p3/` and `p4/`. Racing: `contact.ts`, `race.ts`, `lib.ts`. Nothing below depends on it.

## 1. What looks cheap today

From 20 screenshots at 1280 x 720: title, grid, and 20, 150, 300, 480, 600, 720, 840, 960, 1080, 1270, 1420, 1560, 1700, 1840, 2040, 2160, 2245 and 2330 m. Worst first.

| # | What you see | Cause |
|---|---|---|
| 1 | The car fills the middle of every frame and is a stack of boxes: no curve, no reflection, wheels like drums, four octagon lamps | `carModel.ts`: flat-shaded loft, one matt material |
| 2 | Half the frame is one flat grey or navy polygon | `ground.ts`: one colour per surface |
| 3 | Walls are card with squares pasted on. Windows have no depth, frame or sill; each shop is a black or orange rectangle | `facade.ts` paints flat colour |
| 4 | Light does not touch the walls. A street is either all lit or all dull, and no shadow edge crosses a building | shade is a ground overlay only |
| 5 | The car floats on an octagon that ignores the sun | `carModel.ts` blob |
| 6 | The streets are empty: no parked cars, signs, people or planting, only identical lamps | nothing places them |
| 7 | Nothing reflects or glows. Glass towers look like painted board | no environment map, no bloom |
| 8 | Trees are two stacked diamonds; grass is flat lime | `trees.ts`, `ground.ts` |
| 9 | Pavement and quay are one pale empty sheet running into flat green water | `ground.ts` |
| 10 | Clouds are two hard pink lozenges; there is no visible sun | `sky.ts` |
| 11 | The viaduct is a plain slab on square sticks; the far skyline is a row of boxes | `street.ts`, `skyline.ts` |
| 12 | Barriers flip between clean red and dull red in blocks, like a toy track | `street.ts` |

Keep: the peach and indigo sunset, the bridge, the canyon streets, the clear racing edge, and the speed.

## 2. Look: "Copper Hour", richer

### Order of work
Each step leaves the game working. Take a screenshot at 150, 720 and 2040 m after each. If time runs short, stop at the end of a step, never in the middle.

1. Light: shade heights, tone mapping, environment cubes, shared material plugin.
2. Player car, its shadow and its wheels.
3. Road and pavement.
4. Facades.
5. Rival and traffic models (section 6). The other agent needs these to judge the race, so they come before decoration.
6. Street furniture, parked vehicles, trees.
7. Sky, water, skyline, viaduct, bloom.
8. Effects.

### Light and shade
All surfaces use `StandardMaterial` with one shared plugin, `render/cityPlugin.ts`. No PBR materials: they cost more per pixel and need a prefiltered map.

| Item | Value |
|---|---|
| Sun colour, intensity | `#FFA861`, 1.0, same direction as today |
| Sky light from above / below | (0.54, 0.55, 0.70) / (0.42, 0.33, 0.34), times 0.95 |
| Lit surface before tone mapping | at most about 1.1; only lamps, glints and lit rooms go to 1.6, and every material clamps there |
| Tone mapping | Khronos PBR Neutral, exposure 1.2, contrast 1.18. ACES was tried and washed the sunset out to grey |
| Vignette | weight 1.2, High and Medium |
| Fog | as today |
| Bloom | High only: threshold 0.9, weight 0.3, kernel 48, scale 0.5 |
| Ambient occlusion | baked in the shaders, no screen-space pass. It would need a second geometry pass |

**Shade heights** (`render/shadeMap.ts`). This replaces the flat shade overlay and is the largest single gain. One texture says how high the shade reaches above every point of the city.
- At load, build one mesh from the map's buildings: each roof at its height `h`, plus for each wall edge a quad from the roof edge down to where its shadow ends on the ground, `h / tan(24 degrees)` down-sun.
- Draw it once from above with no camera matrix: clip x and y are world x / 900 and z / 800, and depth puts the highest surface in front. Write `min(h, 320) / 320` into a 2048 x 2048 single-channel texture (4 MB); 1024 (1 MB) on Low. Then drop the mesh.
- A point is sunlit when its own height is above the stored value, softened over 3 m. Look it up 1.8 m out along the normal: at 0.6 m the wall picks up its own roof as vertical streaks (**seen in the trial**).
- It works on walls, road, cars, trees and furniture alike. Add the viaduct deck to the same mesh as a second layer only if its road shadow is missed; otherwise give it a dark strip on the ground.
- `map.surfaces.shade` is no longer drawn. Leave it in the map file, along with `circuit.shade`, which still tints far cars and picks the cube.

**Sun and sky in the shader.** In Babylon a plugin key that starts with `!` is a pattern replaced in the final shader. Replace `diffuseBase+=info.diffuse*shadow;` with the same times `citySun`. This hits every light, so remove the hemisphere light and add the sky term in the plugin at `CUSTOM_FRAGMENT_BEFORE_FOG`.

**Environment cubes** (`render/environment.ts`). Two `ReflectionProbe`s, 128 px, with mipmaps: one by the water at (-69, 6, 553), one on Maiden Lane at (321, 6, 40). They see sky, skyline, bridge, ground, buildings and water. Each is drawn once. Cars, road and glass blend between them by `citySun`. Roughness picks the mip. Low uses only the first cube.

**Traps found in the trial**
- A probe read only by our own shader is never drawn and stays black. Push `probe.cubeTexture` into `scene.customRenderTargets`.
- Draw the shade map first, then the cubes, and only when their materials are ready. A `refreshRate` of 0 spends its one draw even if a shader is still compiling, so use `scene.executeWhenReady`, and redraw all of them after a lost context comes back.
- `MaterialPluginBase`'s constructor calls `getCustomCode` before the subclass has its fields. Pass `addToPluginList = false`, then add the plugin yourself.
- Declare the facade varyings in the fragment shader too.
- Vertex alpha is free to carry a material id on opaque meshes, but write `alpha = 1.0` at the end.

**Moving shadows** (`render/shadows.ts`). One `ShadowGenerator`, 1024, 3 x 3 filtered, covering 60 x 60 m centred 15 m ahead of the camera and snapped to whole texels. Cars and traffic within it cast; ground and barriers receive. It only ever darkens the sun term, so a car in a shaded street casts nothing extra. Under every vehicle there is also a soft contact patch, a quad with a smooth radial falloff, drawn as one instanced mesh. Medium: 512, racers only. Low: contact patch only.

### One noise texture
`render/noise.ts` makes one tiling 512 x 512 RGBA texture with mipmaps (1.4 MB) at load, seeded: R fine grain, G medium blotches, B broad blotches, A cell edges for cracks. Every surface reads it at different scales. Anisotropy 8 on High, 4 on Medium, 1 on Low. No image files.

### Road (`render/groundShader.ts`)
- Base tone 0.34, slightly warm, with grain at 2.3 and 0.45 repeats per metre and broad stains at 0.061 and 0.0093.
- Repair patches: rectangles about 4 x 5 m in 14% of 7 x 11 m cells, 28% darker, smoother, with a tar line round them.
- Cracks from channel A at 0.19 repeats per metre, in about a quarter of the area, 35% darker. Larger than that looks like a dry lake bed (**tried**).
- Two darker, smoother tyre lanes 1.6 m apart follow the circuit. Carry distance and offset along the circuit as a vertex attribute on road triangles within 12 m of the line, and fade them out at the edge.
- Skid marks before the five tight corners, baked as dark streaks in the same attribute space. Drain covers and manholes as small quads, about 60.
- Sheen: roughness 0.34 to 0.62 from the stain channels; reflect the cube by Fresnel `0.03 + 0.62 (1 - v)^4`, plus a sun streak. Strongest looking toward the sun on Broadway. It is dry, not wet.
- Markings get wear from the noise down to 30% in patches, a doubled centre line on South Street and Broadway, lane arrows, and stop lines. No words.

### Pavement, kerb, park, quay
- Slabs 1.5 m, joints 12 mm that fade by `fwidth`, tone +-8% per slab, darker within 1 m of walls. On the quay use planks or setts 0.3 x 2.4 m instead.
- Kerb is a real step: top at 0.14 m and a front face, outside the barrier only.
- Grass mixes `#5C7A3A`, `#7E9448` and dry `#A79A58` by noise, with a worn edge at paths. On High add 600 instanced tufts within 25 m of the road.

### Facades (`render/facade.ts`, `render/facadeShader.ts`)
Depth comes from arithmetic in the shader, not triangles. Styles keep their numbers.

| Style | Bay x floor (m) | Recess | Wall |
|---|---|---|---|
| 0, 7 brick, dark brick | 2.4 x 3.4, 2.2 x 3.4 | 0.28 | bricks 0.46 x 0.16 near, stone lintels and sills |
| 1 sandstone | 2.8 x 3.6 | 0.28 | brick courses, arched top floor |
| 2 limestone tower | 2.0 x 3.8 | 0.40 | blocks 1.6 x 0.8, piers between bays |
| 3 white grid | 3.2 x 3.5 | 0.28 | precast frame |
| 4 bronze bands | 4.5 x 3.7 | 0.15 | continuous strips |
| 5, 6, 8 curtain wall | 1.6 x 4.0, 2.0 x 3.9, 1.6 x 3.9 | 0.05 to 0.08 | thin fins, spandrel every floor |
| 9 landmark stone | 3.0 x 3.4 | 0.28 | blocks |

- **Recess:** move the sample by the view ray times the depth. Where it leaves the opening, draw the reveal at half the wall tone. Shade the top and the up-sun side of the pane by the same arithmetic with the sun direction.
- **Frame:** one mullion and one transom, faded out with distance. Sash windows on 0, 1 and 7.
- **Ledges:** sill light strip with a shadow below, a string course over the shop, a cornice 0.7 m deep with a 0.6 m shadow.
- **Glass:** cube reflection by Fresnel plus the style's mirror value, with each pane tilted by up to 2 degrees so a wall does not reflect as one sheet. Sun glint on lit glass only.
- **Lit rooms:** about 20% of windows and 70% of shops. High traces the ray into a box room (walls, ceiling, back wall with shelves) in warm `#FFBD70`, one in five cooler. Medium draws a flat gradient. Blinds at varied heights in 45% of windows. About one window in eight glows fully; the rest are dim.
- **Base:** shops 4.8 m high with glass, stall riser, door every third bay, and a plain coloured fascia. No lettering, logos or brand colours. Doors and stone surrounds on office towers.
- **Real geometry** for the 77 buildings within 40 m of the line (**measured**: 708 wall edges): cornice, string course and base plinth as boxes 0.35, 0.2 and 0.15 m deep, at most 26,000 triangles; sloped awnings 1.2 m deep on a third of the shops, at most 250. These break the silhouette where it shows.
- Setbacks, roof boxes and tanks stay. Add parapets 0.9 m high, a second roof box, and thin masts on towers over 150 m with a small red light.

### Street life (`render/furniture.ts`, `render/parked.ts`, `render/trees.ts`)
Seeded placing along the circuit, 1.2 to 3.5 m outside the barrier, only on paving, never inside a building ring or within 0.5 m of a wall front. All thin instances.

| Thing | Number | Triangles each |
|---|---|---|
| Lamp posts with arm, warm glow sprite and a light pool on the ground | 65, at the map's places | 120 |
| Traffic lights on a mast arm at side streets | 24 | 140 |
| Plain street signs: blank blue, green and white plates, arrows only | 60 | 30 |
| Hydrants, bins, bollards, benches, planters | 260 | 40 to 90 |
| Parked vehicles from section 6, at kerbs and behind barriers closing side streets | 70 | far models |
| Steam from grates | 8 | 2 |
| Coloured bunting and blank banner boards on barriers by the start | 12 | 60 |

- **Barriers:** rounded concrete profile, bays of 4 m, painted red and cream with scuffs and a dark foot; the same light everywhere. Wire fence above it in front of the harbour.
- **Trees:** trunk, two branches and 7 to 9 crossed leaf cards with a generated leaf mask, soft normals pointing out from the crown centre, sunlight shining through from behind. 220 triangles near, and the far half use 24. Colours as today plus `#6F7F3A`. Alpha test, not blending. Keep the 700 places, and add planters so Liberty Street and Maiden Lane are not bare.
- **People are left out.** Still figures at this speed read as cardboard, and good moving ones are a stage of their own.

### Sky, water, far view
- Sky keeps its four colours. Sun disc 1.2 degrees with a wide glow, and a low bank of haze around it. Clouds: two layers of stretched noise, thin and streaked, lit orange on the sun side and mauve on the other. Drawn with the noise texture, no hard edges. They drift at 0.3 degrees a minute.
- Water: two scrolling noise normals, cube reflection by Fresnel, a broken gold path to the sun, darker `#1F4F5C` in the troughs, foam along the sea wall. Two ferries and six moored boats as silhouettes with lights.
- Skyline: three haze layers instead of two, stepped tops, and a scatter of lit windows from a hash. It must not copy any one recognisable tower.
- Viaduct: girders, cross-beams every 6 m, round columns with caps, a railing and lamps on top.

### The player's car (`render/carModel.ts`, `render/carShapes.ts`)
Our own design, a low rounded coupe: long roof falling to a small fixed lip, full rear hips, round arches, short nose. Not modelled on any real car, and no badge.
- Body is one smooth skin through 45 cross-sections of 19 points with averaged normals. The lower edge rises into real wheel arches of radius 0.43. The cabin is a second skin of 19 x 13. The trial car took about 2,500 triangles and read as a real car at once.
- Budget 7,000 triangles for the player, wheels included. 4.35 x 1.92 x 1.16 m. The collider does not change.
- Paint `#D9221A` with a faint orange flake, cream stripe. Coat reflection 0.06 to 0.8 by Fresnel. Glass 0.45 to 0.9: at 0.22 it looked black (**tried**). A dark cabin with two seats and a wheel shows through by the recess trick.
- Shut lines for doors, bonnet and boot as thin dark strips; side skirts, diffuser with five fins, twin round pipes, mirrors, grille.
- **Lights:** a thin full-width red bar above two round lamps each side. Running level 0.55, braking 1.6 plus a red glow on the road on High. White lamps in front, reversing lamps when going backwards.
- **Wheels:** 24-sided tyre with a rounded shoulder, a five-spoke rim with depth, a disc and a red caliper that steers but does not spin. Above 90 km/h swap to a blurred rim. They already turn and steer; fix how far they stand out of the arches (the 1.16 in `carView.ts` becomes 1.07).
- The body leans 2 degrees in corners and dips 1.2 degrees under braking, in the picture only.

### Effects (`render/effects.ts`)
- Smoke: soft round billboards from the noise texture, tinted by the light, 48, 32 or 16 of them.
- Sparks: 24 short orange streaks on a hit over 4 m/s, and along a wall scrape. Dust from the kerb edge. Small exhaust flick when `Racer.boost` starts.
- Speed: streaks as today, plus a slight darkening of the frame edge above 160 km/h. No motion blur pass.
- Reduced motion turns off streaks, lean, shake and the edge effect.

## 3. Speed on phones

| | High | Medium | Low |
|---|---|---|---|
| Draw calls, main view, worst pose with 4 racers and 10 traffic vehicles | 150 | 110 | 80 |
| Draw calls, shadow pass | 14 | 6 | 0 |
| Triangles, main view | 350,000 | 190,000 | 110,000 |
| Full-screen passes | 5 (scene copy, bloom, image) | 0 | 0 |
| Textures, not counting the screen's own buffers | 20 MB | 14 MB | 6 MB |
| Texture reads per pixel, worst material | 12 | 8 | 4 |
| Pixel ratio cap, then pixel cap | 1.5, 3.7 M | 1.25, 2.1 M | 1, 1.3 M |
| Antialiasing | 4 samples | canvas | none |
| View distance | 1,500 m | 1,300 m | 1,000 m |
| Trees, furniture, parked | all | 60% | 30%, no parked beyond 120 m |
| Facade | rooms, recess, brick | recess, flat rooms | windows and frames without recess |
| Reflections | two cubes | two cubes | one, paint and glass only |
| Car shadows | 1024 | 512, racers | contact patch |

Today is 24 to 63 draws and 48,000 to 66,000 triangles in the same places (**measured**), so there is room. The old budget of 110 / 220,000 and 70 / 120,000 in `test/render.test.ts` changes to this table because the design changes.

- Medium and Low do tone mapping inside each material, so they have no post-processing at all. Only High attaches the pipeline. Check that High without bloom and Medium have the same colours.
- **Shader variants** use plugin defines, not branches on a uniform, so Low never pays for High.
- **Automatic choice.** Low: memory 4 GB or less, or 4 or fewer cores. Otherwise Medium on a touch device, and High on a mouse device. iPhones and iPads do not report memory and land on Medium.
- **Steps for the existing `QualityGovernor`:** High 1.5, High 1.0, Medium 1.25, Medium 1.0, Low 1.0, Low 0.8. Slow frames (over 33 ms at the 90th percentile for 2 s) go down one step. A touch device never climbs above Medium 1.25 by itself; that is the governor's `ceiling`. Settings shows Auto, High, Medium, Low.
- A change of level may compile shaders, so do it during the countdown or a pause when possible. Otherwise hold the change until the car is under 60 km/h or 3 s have passed. Reset the governor's window after a change.
- **Memory:** everything that leaves with a level is disposed (pipeline, shadow map), not just hidden.
- **Download:** hard limit 8 MB gzipped. Target 3 MB. It is 2.25 MB today, and the trial with all of this section's engine parts was 2.36 MB (**measured**). `test/build.test.ts` rises to 8.5 MB raw and 3.2 MB gzipped; do not raise it to 8 without a reason in writing.
- **Loading:** the notice becomes a bar with real steps: map (bytes received), physics, city, light. Yield to the browser between steps so it moves. `buildWorld` took 0.33 to 0.47 s here in the trial, so expect 2 to 3 s on a phone. Below 300 ms in total, show no bar.

## 4. Vehicles: the race

### Modes
The title shows two large choices, **Race** and **Time Trial**. Race has Easy, Medium and Hard under it; the last choice is remembered.

| | Race | Time Trial |
|---|---|---|
| Road | 3 rivals and city traffic | empty, as today |
| Length | 3 laps, about 3 minutes | endless flying laps |
| Saved | best finish and best total time per difficulty | best lap, with splits (unchanged key and data) |

Laps in a race do not change the Time Trial record, because traffic and slipstream differ.

### Files in `city-racer-core/src`
| File | Content |
|---|---|
| `race/types.ts` | Done: the shared types |
| `race/racingLine.ts` | line offset per sample |
| `race/driver.ts` | pace, choice of lane, steering; replaces nothing in `autopilot.ts` |
| `race/levels.ts` | the difficulty table |
| `race/traffic.ts` | traffic |
| `race/contact.ts` | contacts between vehicles |
| `race/standings.ts` | places, gaps, finish |
| `race/random.ts` | seeded generator, whole-number arithmetic |
| `sim.ts` | `RaceSim.create(map, setup?)`; without a setup it is a time trial exactly as today |

`RaceState` keeps its fields and gains `rivals: RivalState[]`, `traffic: TrafficState[]`, `standings: Standing[]`, `contacts: ContactEvent[]` and `finished: boolean`. In a time trial they are empty.

`RaceSim.restart(setup?)` changes mode, level or seed without loading the page again. The same input in a time trial must give the same `hash()` as before this stage.

### Racing line
Least-bending offset within the road, 2.0 m from each wall, 400 passes over steps of 8, 4, 2 and 1 samples. It takes 45 to 140 ms in Node (**measured**), so compute it once per map and keep it; on phones do it during loading.

Use **half** the width (share 0.5), not all of it. Lap times from the trial, one car, flying lap:

| Corner grip, braking (m/s2), top speed (m/s) | Centre of the road | Half line | 70% line |
|---|---|---|---|
| 0.9 g, 8, 48 | not tried | not tried | 65.4 s |
| 1.0 g, 9, 50 | 69.7 s | 63.9 s | 63.2 s |
| 1.25 g, 10, 56 | 65.3 s | 60.1 s | 59.3 s |
| 1.5 g, 11, 64 | 62.3 s | 57.3 s | 56.6 s |
| 1.7 g, 12, 64 | 60.4 s | 56.0 s | 55.3 s |
| 1.9 g, 13, 64 | 58.8 s | 55.0 s | 54.3 s |

None of these touched a wall. The half line was tried with 1.5 m kept from the walls and the 70% line with 2.0 m, so expect small differences. A full-width line 1.5 m from the walls did, and got stuck in one run.

### Rivals
Each rival is a full `Car` with a `Racer`: same spec, grip, engine and drift code as the player. It only gets a `CarInput`. Four of them cost 0.11 ms a step against 0.05 ms for one (**measured**).

Driving, every step:
1. Speed limit at each sample from the corner and braking numbers of its level, looking 0.25 s ahead.
2. Lane: score nine offsets across the road plus the racing line. A point costs 0.5 per metre from the racing line and 0.35 per metre from where it is now, and much more if a vehicle is there within `8 m` or `2.4 s x closing speed + 6 m`, whichever is more. The offset moves at most 4.5 m/s. Room wanted beside another vehicle: 0.55 m.
3. If every lane is blocked, match the speed of the one ahead, leaving 2 m.
4. Aim at the point `6 + 0.3 v` metres ahead, as the autopilot does.
5. Off its line it goes up to 12% slower. It gives the player the same room as anyone.

Three characters, always in this order on the grid: **Vesper** (quick, smooth, few mistakes), **Juno** (late braker, takes chances), **Marlow** (steady, holds the inside).

| Level | Corner g / braking / top speed (m/s) for Vesper, Juno, Marlow | One mistake about every |
|---|---|---|
| Easy | 0.90/8/46, 0.84/8/45, 0.78/7.5/44 | 35 s |
| Medium | 1.06/9/51, 1.00/9/50, 0.94/8.5/49 | 60 s |
| Hard | 1.34/11/60, 1.28/11/58.5, 1.22/10.5/57 | 120 s |

A mistake is one of: brakes 6 to 12 m late, runs 1 m wide, or lifts for 0.5 s. It is chosen by the seed, happens only in the last 80 m before a corner, and never when another car is within 6 m beside it.

**Catch-up.** Only the pace changes, never the engine, grip or position. More than 20 m ahead of the player, a rival drives up to 7% slower, full effect at 140 m. Behind, up to 3% faster, 2% on Hard. It changes by at most 1% a second, so nobody sees a car surge. It is off in the last 300 m of the race.

**Slipstream.** For everyone, above 120 km/h, 3 to 22 m behind another racer, bus or truck and within 1.1 m sideways: up to 1.5 m/s2 of extra push, built up over 1 s, never past the car's own top speed. Not in Time Trial.

### Grid and start
Four slots, 8 m apart, 2.2 m left and right of the line in turn, the first 12 m behind the start. The player starts last and has three cars to pass. Same countdown. Rivals react 0.10 to 0.35 s after GO by seed. Traffic is at least 250 m ahead of the line and 150 m behind the grid at the start.

### Traffic
Light traffic that circulates **the whole time**. Every vehicle stays on the closed loop for the full race, so nothing ever appears or vanishes, near or far, and the cost never changes. The player passes one roughly every 10 s.

- Number: 6 on Easy, 8 on Medium, 10 on Hard. Kinds in turn by seed: taxi, saloon, van, taxi, truck, saloon, bus, taxi, van, saloon. At most one bus and two trucks.
- All go the way of the race. Cruising speed 47 to 52 km/h; 32 km/h round the tight corners, judged from the curve. Each holds at least 60 m from the next by slowing, so they never bunch up or sit side by side.
- Lane: 2.9 m right of the line. Every fourth one keeps 2.9 m left. On corners they hold their lane.
- **Never blocks the road.** The narrowest place is 12.97 m between walls (**measured**). A bus at 2.9 m still leaves 7.5 m on its free side, two racing cars wide. Because of the 60 m rule only one vehicle is in any cross-section. Test this at every sample.
- A vehicle is a place on the track, an offset, a speed and a small sideways and turning push. It has no Rapier body, so wheels cannot climb it.
- Brake lights when slowing. It does not swerve for racers, which would be worse. It eases off if something slow is within 12 m ahead, and stops behind a standing car. A sideways racer that leaves no lane is passed after the reset rules below clear it.

| Kind | Length x width x height (m) | Mass used in a hit |
|---|---|---|
| Taxi, saloon | 4.6 x 1.8 x 1.45 | 1,400 kg |
| Van | 5.2 x 2.0 x 2.2 | 2,000 kg |
| Truck | 6.8 x 2.3 x 2.9 | 3,000 kg |
| Bus | 10.5 x 2.5 x 3.1 | 3,000 kg |

### Contacts
**Do not use Rapier contacts between vehicles.** In the trial a 180 into 120 km/h nudge left the front car facing backwards at 104 km/h, and an offset one rolled a car onto its roof.

Put all car colliders in a collision group that only meets the ground, and solve contacts in plan view after each physics step, as the walls do:
- Boxes 1.8 x 4.3 m for racers. Separating-axis test on the four box directions.
- Push apart along the least overlap, shared by mass, at most 0.05 m a step once cars are resting on each other.
- Impulse along that direction with a bounce of 0.15. Nothing is ever pushed up or down, tipped or rolled.
- Turning effect is 35% of the real one and at most 0.7 rad/s per hit.
- Sliding friction between cars is zero, so a rub costs almost nothing.
- Solve in a fixed order (player, rivals, traffic), then apply the walls again, so nobody is pushed out of the road.

| Trial with this method | Result after 1 s (measured) |
|---|---|
| 180 km/h into the back of 120 | 147 and 156, both straight |
| Same, 0.9 m to one side | 146 and 154, both straight |
| Rub at 150 km/h and 8 degrees | 146 and 152 |
| Square into a 50 km/h saloon at 200 | 108, saloon pushed to 129 |
| Square into a 40 km/h bus at 200 (4,000 kg in the trial) | 62 |
| 100 km/h into a standing car side-on | 22 |

A vehicle knocked by more than 3 m/s flashes its hazards for 4 s, returns to its lane at 1.2 m/s and to speed at 3 m/s2. Hitting anything ends the drift reward, as walls do.

### Stuck, slow and lost cars
The trial showed two rivals can pin each other to a wall for good, so this is needed.
- A rival under 8 km/h for 1.5 s after GO reverses for 0.8 s with the wheel turned away from the nearest wall, then goes on.
- Still under 8 km/h 3 s later, upside down, or outside the road: it is reset.
- **Reset** for anyone: on the line at the last good sample, or further back in 6 m steps until no vehicle is within 12 m ahead, 8 m behind or arriving within 2 s. Facing forward, at rest. It is a ghost (see-through, touches nothing) for 1.5 s, and for longer if it still overlaps something.
- Two slow cars that stay in contact for 2 s: the one further back becomes a ghost until they part. The player never turns into a ghost without a reset.
- Going the wrong way, a rival turns round by reset after 2 s. The player gets today's warning only.
- A reset never improves a place: distance is counted from the new position.

### Places, finish and results
- Distance raced is laps and checkpoints passed plus distance along. Cutting a checkpoint does not count, as today. Ties go to the one ahead last step.
- Gap to the car ahead and behind in seconds: the time since that car passed the same point, from a log every 10 m.
- The race ends for the player on crossing the line after lap 3. The car then drives itself gently for 3 s and the results appear. Rivals race on for up to 20 s behind the panel. After that their times are worked out from distance and average speed and marked with "about".
- Results: place, total time, best lap, and a list of four. Buttons: **Rematch** (new seed, same level), **Change level**, **Title**.
- After a win on Easy or Medium the primary button becomes "Try Medium" or "Try Hard", with Rematch beside it.
- No dead end: if the player stops, rivals finish and the race stays open until the player finishes or leaves.

### Balance
Scripted players that use the same lane choice as rivals. None gets catch-up.

| Player | Line, grip / braking / top speed | Flying lap alone |
|---|---|---|
| Steady: clean, no tricks | centre, 1.25 / 10 / 56 | 65 s |
| Quick | half, 1.35 / 10.5 / 60 | about 59 s |
| Expert | 70%, 1.75 / 12.5 / 64 | about 55 s |

Trial, 3 laps, 8 traffic vehicles, seeds 1 and 2 (1 to 4 on Hard), before mistakes, slipstream and reset rules existed (**measured**):

| | Easy | Medium | Hard (trial pace 1.42 / 1.33 / 1.24 g) |
|---|---|---|---|
| Steady | 1st by 3 to 4 s | 3rd, 2 s behind the winner | 4th by 15 s |
| Quick | 1st | 1st by 10 to 12 s | 2nd to 4th; 1 to 3 s behind in the clean runs |
| Expert | 1st | 1st by 17 to 19 s | 2nd by 0.6 s in two runs; 3rd or worse when cars jammed |

The Hard table above is slightly slower than that trial, so that an expert can win. That final pace has not been run yet.

**Test, 10 fixed seeds each. Tune only the level table and catch-up to meet it:**
- Steady on Easy: 1st in at least 9, never below 2nd.
- Steady on Medium: within 6 s of the winner in at least 8, and 1st in 1 to 6.
- Quick on Hard: on the podium in at least 5, 1st in at most 3.
- Expert on Hard: 1st in at least 5, never lower than 3rd.
- Steady on Hard: never 1st.
- Standing still: rivals finish all three laps.

## 5. Core acceptance

| Check | Accept |
|---|---|
| CPU per step, full race with 10 traffic, Node | median under 0.3 ms, 95th percentile under 0.8 ms. Trial with 8: 0.12 and 0.25 (**measured**) |
| Same setup, seed and inputs, 3 laps, twice | same `hash()`, which now covers rivals and traffic |
| Different seed | different `hash()` |
| Time trial, recorded inputs | `hash()` equal to the value before this stage |
| The contact table in section 4 | each speed within 15 km/h, both cars within 25 degrees of the road, height never over 1.1 m once the grid drop is over, uprightness over 0.95 |
| 10 seeds on each level | every rival finishes; none under 8 km/h for over 6 s; at most 2 resets per race; none outside the walls by over 0.3 m; no lasting overlap over 0.2 m for 1 s outside ghosts |
| Free width at every sample with a bus or truck there | at least 5 m on one side |
| Traffic spacing in all those races | never two within 30 m, even after knocks |
| Rival inputs | always a valid `CarInput`; the spec is the same object as the player's |
| Catch-up | pace always 0.93 to 1.03 of the level's own |
| Purity | `test/architecture.test.ts` unchanged and passing |
| Existing handling, wall and lap tests | pass unchanged |

## 6. Vehicle looks

Built with the same skin tool as the player's car. Every shape is ours; nobody should be able to name a real model.

| Rival | Shape | Colours | Tail lights |
|---|---|---|---|
| Vesper | low, long-tailed fastback, covered rear wheels, no wing | teal `#0FA3A0`, black roof | one thin line, turned up at the ends |
| Juno | short open two-seater with a hoop behind the seats and a big flat wing | violet `#6B3FE0`, white nose | two tall bars |
| Marlow | upright boxy hatchback with wide arches and a roof spoiler | lime `#A8D42A`, charcoal bonnet | four squares |

Red, teal, violet and lime stay apart from each other, from yellow taxis and from the barriers. Shape and tail lights differ too, so colour is not the only clue. Vesper, Juno and Marlow: 4,500 triangles each near, 1,200 beyond 45 m.

| Traffic | Look | Paint choices |
|---|---|---|
| Taxi | rounded saloon, plain lit roof box, chequer band | `#E9A820` |
| Saloon | three-box family car | slate, silver, deep green, maroon |
| Van | tall one-box, sliding-door line | white, sand, blue |
| Truck | separate cab, plain box body with ribs | cream, rust, teal box |
| Bus | flat front, long glass band, lit inside | cream over blue |

- No words, numbers or emblems. 1,600 triangles near for cars and vans, 2,200 for truck and bus; 400 to 600 far. Head and tail lights always on, brake lights at 1.6, amber hazards.
- **Drawing:** one thin-instanced mesh per kind and distance level, with colour and a light state as instance attributes. Windows, paint, rubber and lamps are vertex ids in one material. Wheels of all vehicles are one more instanced mesh. Expected 12 draws for all vehicles. Parked vehicles use the far meshes.
- A ghost is drawn with a screen-door pattern, not blending.
- Traffic has smooth motion between steps: the app keeps the last two states and blends.

## 7. On-screen information

Checked at 844 x 390 with touch buttons showing. Nothing may cover the middle third of the screen between 25% and 85% of its height, apart from the countdown, wrong way and short messages.

| Where | Race | Time Trial |
|---|---|---|
| Top centre | lap "2/3" and race time. Gap line: "Vesper +0.8 s" to the car ahead; when leading, "Juno -1.2 s" behind | as today |
| Top left | place, large: "2nd" with a small "of 4", beside the map on touch | nothing |
| Map | rivals as dots in their colours with a dark ring; traffic as small grey dots within 220 m; rivals outside it sit on the rim. Next checkpoint as today | as today |
| Lower right | speed | speed |
| Centre, short | "2nd place" when it changes and holds for 0.7 s, "Final lap", "Wrong way", countdown | as today |

- Split times do not show in a race; there is no room and the gap says more. Street names stay, for 2 s.
- Warning of a car close behind: a small arrow at the bottom edge in the rival's colour when one is within 12 m. No name tags in the 3D view.
- Results are a panel on the left, 360 px wide, with the camera circling the car. All of it fits 390 px of height without scrolling.
- Words for people who do not see colour: each rival's dot has its letter V, J or M on screens over 1,000 px wide, and the gap line always uses the name.
- The title shows the best finish on the chosen level, for example "Best: 2nd, 3:12.40".
- Keyboard and gamepad reach every button. Place changes, final lap and results go to the `aria-live` area; gaps do not.
- OpenStreetMap credit stays on title, pause and results.

Saved data, added to the same key `games.city_racer.v1`: `mode`, `difficulty`, and `races[circuit][difficulty] = { place, time }`. Missing or bad values fall back as today. Old saves keep their best laps.

## 8. Who owns what

| Area | Agent | Files |
|---|---|---|
| Graphics | **A** | all of `apps-games/city-racer/src/render/**`, `src/game/quality.ts`, `test/render.test.ts`, `test/build.test.ts`, new `test/quality.test.ts`, `screenshots/**` |
| Vehicles and rules | **B** | all of `apps-games/city-racer-core/src/**` and `test/**`, `apps-games/city-racer/src/{main.ts,game/session.ts,game/storage.ts,game/load.ts,ui/**,input/**}`, `index.html`, `test/{session,ui}.test.*`, `README.md` |
| Shared | frozen | `city-racer-core/src/race/types.ts`, the types in `render/vehicles.ts`, `content/maps/**`, `package.json` files |

Already in the code, so both can start at once:
- `race/types.ts`, exported from `@city-racer/core`.
- `render/vehicles.ts`: `VehiclesView` with `update(rivals, traffic)` and `sparks(x, z, speed)`. It draws nothing yet. `world.vehicles` exists.
- `QualitySetting` includes `"medium"`. Until A and B do their parts it cannot be chosen.

How they meet:
- **A** fills in `buildVehicles` without changing its types. A keeps `world.car.update(pose, braking, shaded)`, `world.setDetail(DETAIL[level])`, `world.effects`, `world.camera`, `world.gates` and `quality.tier` working all the time, because `main.ts` uses them. `DETAIL` gains `medium`; `tier.level` may be `"medium"`.
- **A** draws made-up vehicles from a test or the dev console to check models: `__race.world.vehicles.update(...)`. But `main.ts` will call it each frame once B is ready, so tell the orchestrator rather than edit `main.ts`.
- **B** calls `world.vehicles.update` every frame and `sparks` for each contact over 4 m/s. Until A is done B checks the race with tests and the small map.
- **B** makes loading show steps and accepts `?quality=medium`. If A needs `buildWorld` to become async, A adds `prepareWorld(world): Promise<void>` for the shade map, cubes and shader compiling, and B awaits it before the title. A exports it early, even if empty.
- **B** adds dev flags `?mode=race|trial`, `?level=easy|medium|hard` and `?seed=`, and keeps `?auto`, `?fps`, `?skipintro`.
- Either one that needs a frozen file changed asks the orchestrator first.

Neither touches Street Royale, the two-player packages, `apps/duo-worker`, `packages/duo-protocol` or `docs-internal`. No new dependency. No outside asset is planned; if one is used after all it must be CC0 and recorded in `apps-games/city-racer/SOURCES.md` and `public/third-party-licences.txt`. Ports: A 4071 to 4074, B 4075 to 4079.

## 9. Acceptance

**A, by test**
- The budget table of section 3 on all three levels, at every fourth sample, with 4 racers and 10 traffic vehicles within 200 m. Count shadow casters separately.
- Textures: the "uses no textures" test becomes a list of allowed names and their total size per level.
- Ground and wall winding test still passes. Every merged mesh keeps finite normals of length 1.
- Shade: the texture's maths, done on the CPU for 20 known points, agrees with `circuit.shade` for at least 95% of samples at ground level.
- No furniture, tree or parked vehicle inside the circuit walls or a building.
- Rival and traffic models: inside the sizes given, within triangle budgets, wheels under the arches.
- Quality: choice by device, the six steps, the touch ceiling, one drop after slow frames, and no climb back within the lock-out time.
- Build size. Only deep Babylon imports.

**A, by eye, at 1280 x 720 on High and 844 x 390 on Low**
- Before and after at 20, 150, 480, 720, 960, 1420, 2040 and 2160 m, plus the car from behind, the side and the front, and all eight vehicle types in a row.
- Ask of each pair: would a stranger pick the new one in one second? Does any wall still look like card? Is the road the clearest thing in the frame? Is it still sunset in New York? Is any shaded street too dark to read? Nothing outside lamps and glints may be pure white, and the road in shade keeps a brightness of at least 35 of 255.
- No shader error or warning in the browser console on any level. Switch between all levels while driving, and lose and restore the context once.

**B, by test**
- Everything in section 5 and the balance list in section 4.
- Session: mode and level choice, 3 laps then results, rematch uses a new seed, restart and pause in a race, time trial unchanged, records saved and old saves read.
- Screens: title, race HUD, results and settings wording; gap sign when ahead and behind; every button reachable by keyboard.

**B, by eye, at 1280 x 720 and 844 x 390 with touch**
- Grid, first corner, overtaking traffic, a three-car fight, final lap, results on each level. No overlapping text, nothing under the thumb buttons.
- One whole race with `?auto` on each level in the browser with no console error.

**Together**
- `bun run city-racer:typecheck`, `city-racer:test` and `city-racer:build` pass. Biome passes on changed files.
- README, screenshots and the plan are brought up to date. The credits still show.
- The owner plays both modes on a laptop and a phone. Real frame rate, feel and fairness are only settled there.

## 10. Risks
- **Shader cost on cheap phones** is the main unknown. Medium has no post-processing and Low no recess, but only a real device can confirm it. If Medium is slow, cut in this order: cubes on the road, brick joints, car shadow map.
- **Look drift.** Strong contrast can make shaded streets too dark. The trial's canyons were near that limit; raise the sky light before adding lamps.
- **Scripted players are not people.** The balance test protects the order of the levels, not the fun. Expect to retune the level table once after the owner plays.
- **Trial limits.** It had no mistakes, slipstream, ghosts or reset rules, and the picture trial had no furniture, traffic, new trees, water or sky.
- **Sound** is still missing, and a race will feel it more. It is the next thing to plan.

## 11. As built: vehicles and rules

Parts C and E are built. The level table in `race/levels.ts` replaces the one in section 4; it was tuned against the balance list with ten seeds each.

| Level | Corner g / braking / top speed (m/s) for Vesper, Juno, Marlow |
|---|---|
| Easy | 0.88/8/45.5, 0.82/8/44.5, 0.76/7.5/43.5 |
| Medium | 0.95/9/48, 0.89/9/47, 0.83/8.5/46 |
| Hard | 1.26/11/58.2, 1.2/11/56.7, 1.14/10.5/55.2 |

Changes found by testing:
- Lanes keep 2 m from the walls (aim point), and a lane on the racing line is judged where the line will be when the car gets there.
- Steering is damped by excess turn rate, and a driver sees far enough to stop (up to 180 m). Without these it weaved or ran into traffic at speed.
- Scripted and gentle drivers back out when held, as rivals do.
- Car wheels see only the ground, so no car can climb another, ghosts included.
- The bus contact case keeps more speed than the table (about 84 km/h after 1 s, not 62) because the bus weighs 3,000 kg, not the trial's 4,000.

The loading bar and holding a quality change were added when the two halves were joined.

## 12. As built: joined

- Loading shows a bar with four real steps, only if it takes over 300 ms. The title appears once the light is ready.
- A quality change from the governor waits until the car is under 60 km/h, a menu is up, or 3 s.
- Medium has canvas antialiasing.
- Rivals lay tyre smoke and marks, show reversing lamps, and throw sparks off walls, as the player does (`RivalState.hit`).
- Title, pause and settings stand the camera to one side so the panel does not cover the car. The HUD is hidden on pause.
- Result buttons ignore presses for 0.9 s, so a thumb or Space still racing cannot restart or leave.
- Not built from sections 2 and 3: seats seen through the glass, exhaust flick, kerb dust, steam from grates, the harbour wire fence, the arched sandstone top floor, doubled centre and stop lines, a viaduct layer in the shade map, and fewer furniture pieces on lower levels.
