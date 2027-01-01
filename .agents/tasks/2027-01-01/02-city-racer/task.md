# Real-city racing web game

Status: approved 2027-01-01, started the same day. City: Lower Manhattan, New York. Its own web game, not part of Thumbfoolery.

Internal id `city-racer` (packages `apps-games/city-racer`, `apps-games/city-racer-core`, site `w3games-city-racer`). The shown title is one constant so it can change; working title "Harbor Sprint".

## Map data, checked 2027-01-01
- Area: latitude 40.7000 to 40.7135, longitude -74.0190 to -74.0015.
- Buildings: NYC open data `5zhs-2jue` (footprints, `height_roof` in feet). 608 in the area, 603 with a height.
- Streets, parks, piers and shoreline: OpenStreetMap through Overpass. ODbL, visible credit needed.

## Shape
- New packages `apps-games/city-racer` and `apps-games/city-racer-core`, registered like the other web games and deployed as `w3games-city-racer`. Web only: no Android or iOS build.
- Landscape 3D, desktop and phone browsers. Keyboard, touch and gamepad.
- Reuse from Street Royale (`city-drive`): Babylon.js, Rapier car physics, input, traffic, checkpoints and the low-poly cars.

## First version
- One recognisable district of about 1-2 square km, stylised low poly, real street layout and building footprints.
- Free drive, three sprint routes, three bots, three difficulty levels, best times saved on the device.
- Targets: first load under 30 MB, 60 fps on a mid-range laptop and 30 fps on a mid-range phone. Check on real devices.

## Later, only if the first version is fun
- More districts, then online races for 2-5 players, then a link from Thumbfoolery.

## Steps
Steps 1 and 2 are the first workflow. The owner drives it on real devices before step 3 starts.

1. Map tool: download one area once, turn roads and footprints into small tiles, and commit the tool, source date and licence note. No live map service, so no per-player map cost.
2. Driving test: one street loop with one car, on a laptop and a phone. Stop here if it is not fun or too slow.
3. Races, bots and best times.
4. Landmarks, lighting, sound and menus.
5. Release checks and a public page with map credits.

## Risks
- OpenStreetMap and Overture data need a visible credit, and the processed map data may have to be shared under ODbL. Check before release.
- Building heights vary by city; missing heights need sensible guesses.
- Original title, cars and art. No real car brands, business signs or anything taken from SF Racing.

## Working notes
- Steps 1 and 2 are done and live at https://w3games-city-racer.apis.workers.dev. The owner drove it on 2027-01-01: smooth, steering sometimes too sharp (fixed), small drift reward wanted (done).
- Stage 2 done 2027-01-01 (`design-2-look-and-vehicles.md`): new look with three quality levels, Race (3 laps, three rivals, traffic, three difficulty levels) and Time Trial. Waiting for the owner's verdict on speed on a real phone, difficulty and looks.
- After that: more routes and sound. Online play later.
- Licences checked 2027-01-01. OpenStreetMap's attribution guidelines accept a game's menu or credits page, and the map file we serve is offered under the ODbL. The NYC Open Data FAQ and the city's open data law (Administrative Code 23-504) say public data sets carry no restrictions on use. The credits name both.
- The owner's second test, 2027-01-01: smooth, traffic right, looks good; played one difficulty only. Did not know how to take the sharp corners, so corner signs, lit phone buttons and an optional braking aid were added.
- Found while measuring: drifting into a sharp corner flat out and sliding along the wall is still quicker than driving it cleanly (about 50 s a lap against 54 to 61 s). Walls may need to cost more speed.
- Owner approved sound, then two more routes (2027-01-01). Sound done: engine with gears, rivals and traffic passing, tyres, wind, walls, crashes, horns, beeps and chimes. No music yet.
- Two more routes done: Hudson Run (2,355 m, fast) and Seaport Dash (2,331 m, seven sharp corners). Rivals get more pace per route (`ROUTE_PACE`): top speed on Hudson Run (Easy, Medium), cornering on Seaport Dash (Hard). One WTC and the Trinity tower were drawn off their plots and are fixed.
