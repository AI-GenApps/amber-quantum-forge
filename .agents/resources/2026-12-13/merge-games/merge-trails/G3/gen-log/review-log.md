# G3 art review log (Merge Trails)

Every image was opened and scored against the rubric in `.agents/games/merge-trails/art-bible.md`.
Generator: Codex `image-gen` for everything; OpenArt was not needed (no slot was rejected twice).

| Slot | Round | Verdict | Reason |
|---|---|---|---|
| app-icon | r1 | accepted | Original satin tile, gold rim, five studs, frost crack; reads at small size; no text |
| icon-foreground | r1 | rejected | Tile about 6% wider than tall (680x640), not the square the icon uses |
| icon-foreground | r2 | accepted | Square tile, clean alpha, no halo |
| splash (light) | r1 | accepted | Calm frosted morning, hero cluster centred, nothing else competes |
| splash-dark | r1 | accepted | Forest-night twin of the light splash |
| key-art | r1 | accepted | Tiles, stone, ice, lock and trail studs; centre square crop still shows the whole cluster |
| board-backdrop | r1 | accepted | Narrow luminance range, no focal point, centre almost flat |
| feature-graphic | r1 | accepted | Same cluster and palette; content inside the central band |
| daily-medallion | r1 | accepted | Brass coin with sun, pines and trail studs; no text or digits; clean alpha |
| tiles-a (tiers 1-4) | r1 | rejected | Tile 3 carried gold studs and frost cracks along its rim that the other tiles lack (two candidates, same flaw) |
| tiles-a | r2 | accepted | Four identical plaques, leaf sprig motif, calm centres |
| tiles-b (tiers 5-8) | r1 | accepted | Frost crystal motif, consistent |
| tiles-c (tiers 9-12) | r1 | rejected | Tile 4 carried a frost crack and a stud arc the others lack |
| tiles-c | r2 | accepted | Four identical plaques, lantern motif, calm centres |
| tiles-d (key, stone, ice, lock) | r1 | accepted | Plain gold key tile, chipped slate stone, frosted ice with one crack, riveted brass plate; no keyhole or symbol |

Mechanical checks (see `report.json`): corner alpha is 0 for every transparent file; every opaque file reports `opaque: true`; each tier
tile centre is within 28 per channel of the palette colour (spread under 3.1) and the tier number keeps at least 4.6:1 contrast over it.
Round 1 transparent runs printed a work-dir path that did not exist (`r1/NOTE.txt`); the files were recovered from
`~/.codex/generated_images` and attributed by opening them. Round 2 asked for a transparent PNG without a save path and the wrapper
printed the right file.
