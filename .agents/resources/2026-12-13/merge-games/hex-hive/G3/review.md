# Hex Hive art review (G3)

Every image was opened and scored against the rubric in `.agents/games/hex-hive/art-bible.md`. Generator for every accepted file: Codex `image-gen` (gpt-6-luna). OpenArt was not needed.

| Slot | Round | Verdict | Notes |
|---|---|---|---|
| app-icon | 1 | accept | Single amber honey-glass hexagon on comb brown, one wing sparkle, no text, fills the square, reads at 48 px (see contact sheet) |
| icon-foreground | 1 | accept | Real alpha, transparent corners, tile and wing inside the central 66 percent adaptive safe zone, no ground shadow |
| splash (light) | 1 | accept | Wax cream (not white) ground, small centred tile, upscaled 2.2x (smooth) |
| splash-dark | 1 | accept | Comb brown ground, small centred tile, upscaled 2.2x |
| key-art | 1 | reject | 8 tiles in two loose rows with gaps, did not read as a honeycomb and not the real board shape |
| key-art | 2 | accept | 19 interlocking tiles in 3-4-5-4-3 columns, three plum tiles, two wing sparkles, calm margins |
| board-backdrop | 1 | accept | Dark comb outline pattern, narrow luminance range, no focal point; tiles stand out in the app screenshot |
| tiles 1 to 9, 11 to 13 | 1 | accept | One sheet, one rendering: same shape and lighting, calm centres, clean alpha (corner alpha 0) |
| tiles 10 and 14 | 1 | reject | Tier 10 looked like tier 3 and tier 14 like tier 1 or 2 (pale yellow) |
| tiles 10 and 14 | 2 | accept | Queen: thick cream rim with six studs; Golden hive: deeper gold core, double rim and a soft golden halo. Both still have calm centres |
| daily-medallion | 1 | accept | Wax-seal coin with a dotted ring and the tile, transparent outside the circle, no text or numbers |
| feature-graphic | 1 | accept | Banner chain of 11 tiles ramping pollen to plum, wings, calm side margins; cropped from 2:1 to 2.048:1 |

Checks on all images: no text, letters, numbers, logos or watermarks; no pure black or white fields (backgrounds are #2B1A06 and cream); no stray speckle or fringe (alpha at or below 24 zeroed, corner alpha 0 verified in `verify-art.txt`); nothing resembling an existing game or brand
(honey-glass hexagons with a wing glint; no mascot bee, no known honey or puzzle-game look).

Known limits: the wing sparkle is a stylised veined wing and can read slightly leaf-like at a glance; tiles 10 and 14 have a heavier rim than the rest on purpose (the milestone tiers). Splash and backdrop are upscaled from the generator's native size.
