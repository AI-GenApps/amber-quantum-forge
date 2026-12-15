# Glimmerhorn — assets and evidence index

## Code and planning

| What | Path | Milestone |
|---|---|---|
| Epic plan and decisions | `tasks/epics/32-crowd-cannon/` | M1 |
| App (Preact, Vite, PixiJS arena) | `apps-games/crowd-cannon` (`@web-games/crowd-cannon`) | M1 scaffold, tasks 03 to 07 |
| Headless rules, levels, economy, contract core | `apps-games/crowd-cannon-core` (`@web-games/crowd-cannon-core`) | M1 scaffold, task 02 |
| Shared contract and online client | `apps-games/arcade-contract`, `apps-games/arcade-online` | existing |
| Backend and legal pages | `packages/api/src/games/arcade`, `apps/web/app/arcade` | task 06 |
| Registry entry and Cloudflare deploy | `scripts/games/registry-games.ts`, `scripts/games/cloudflare.ts` | M6 (done) |
| Internal docs | `docs-internal/gaming/crowd-cannon.md` | M6 |
| Evidence root | `.agents/resources/2026-12-16/crowd-cannon/<milestone>/` | all |
| Brand (name, tagline, palette) | `apps-games/crowd-cannon/src/brand.ts` | M1 |

## Art slots

Generator priority (owner decision O6): **1) Codex subagent, 2) agy (Antigravity) subagent, 3) MCP image tools** (Higgsfield, Figma image
generation). Every slot has a **code-drawn fallback** (Pixi `Graphics` shapes, kit CSS) so the game ships and tests pass with zero generated art. Rules: never stock or downloaded images; no text,
logos or watermarks in generated art; no look-alike of any existing game; small sprites must read at 24 px (warm = round, cool = diamond,
so colour is never the only cue). Direction: dusk indigo field, amber and teal light, flat bright shapes with a thick rim light, violet Murk.
Status after the art milestone: **all 47 slots accepted** (0 placeholders). Every slot was produced by Codex in round 1; agy and the MCP image tools were
not needed (provider order Codex, agy, MCP: the first provider succeeded for every batch, so no fallback provider was used). The code-drawn fallbacks stay
in the app and are used whenever a file fails to load. Rubric and palette: [`art-bible.md`](art-bible.md).

| Slot id | Slot | Generated size | Ship size | Format | Alpha | Fallback | Status | Provider, round | Shipped file |
|---|---|---|---|---|---|---|---|---|---|
| `app-icon` | App icon (opaque). Horn-cannon with a warm glim stream; no text | 1024x1024 | 1024x1024 PNG | PNG | opaque | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/resources/icon.png` |
| `icon-foreground` | Adaptive icon foreground. Same motif, safe zone 66 % | 1024x1024 | 1024x1024 PNG, motif in central 62 % | PNG | transparent | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/resources/icon-foreground.png` |
| `key-art` | Key art. Hill, horn, glims, spire in the Murk; no text | 1600x1000 | 1600x1000 WebP | WebP | opaque | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/key-art.webp` |
| `backdrop-w1` | Arena backdrop, world 1 (Mossglow Meadows). Low detail, dark centre so units stay readable; no lines in the lane area | 1080x1920 | 1080x1920 WebP | WebP | opaque | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/backdrop-w1.webp` |
| `backdrop-w2` | Arena backdrop, world 2 (Cinder Quarry). Low detail, dark centre so units stay readable; no lines in the lane area | 1080x1920 | 1080x1920 WebP | WebP | opaque | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/backdrop-w2.webp` |
| `backdrop-w3` | Arena backdrop, world 3 (Drowned Reach). Low detail, dark centre so units stay readable; no lines in the lane area | 1080x1920 | 1080x1920 WebP | WebP | opaque | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/backdrop-w3.webp` |
| `backdrop-w4` | Arena backdrop, world 4 (Frostspire Crown). Low detail, dark centre so units stay readable; no lines in the lane area | 1080x1920 | 1080x1920 WebP | WebP | opaque | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/backdrop-w4.webp` |
| `unit-glim-warm` | Player unit, warm glim. Round glim; reads at 24 px | 256x256 | 128x128 atlas frame (max, aspect kept) | PNG | transparent | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/atlas-arena.png + .json, frame `unit-glim-warm`` |
| `unit-glim-cool` | Player unit, cool glim. Diamond glim; reads at 24 px | 256x256 | 128x128 atlas frame (max, aspect kept) | PNG | transparent | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/atlas-arena.png + .json, frame `unit-glim-cool`` |
| `enemy-murkling` | Enemy unit, Murkling. Violet ink blob, two eyes; reads at 24 px | 256x256 | 128x128 atlas frame (max, aspect kept) | PNG | transparent | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/atlas-arena.png + .json, frame `enemy-murkling`` |
| `enemy-crawler` | Enemy, Crawler (fast). Low spiky silhouette | 256x256 | 128x128 atlas frame (max, aspect kept) | PNG | transparent | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/atlas-arena.png + .json, frame `enemy-crawler`` |
| `enemy-hulk` | Brute, Hulk. Big, slow, heavy silhouette | 384x384 | 192x192 atlas frame (max, aspect kept) | PNG | transparent | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/atlas-arena.png + .json, frame `enemy-hulk`` |
| `enemy-warden` | Mini-boss, Warden. Crowned Murk, armoured | 512x512 | 256x256 atlas frame (max, aspect kept) | PNG | transparent | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/atlas-arena.png + .json, frame `enemy-warden`` |
| `champion-kiln-golem` | Champion, Kiln Golem. Distinct silhouette; reads at 48 px | 512x512 | 256x256 atlas frame (max, aspect kept) | PNG | transparent | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/atlas-arena.png + .json, frame `champion-kiln-golem`` |
| `champion-lumen-weaver` | Champion, Lumen Weaver. Distinct silhouette; reads at 48 px | 512x512 | 256x256 atlas frame (max, aspect kept) | PNG | transparent | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/atlas-arena.png + .json, frame `champion-lumen-weaver`` |
| `champion-sunlance-knight` | Champion, Sunlance Knight. Distinct silhouette; reads at 48 px | 512x512 | 256x256 atlas frame (max, aspect kept) | PNG | transparent | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/atlas-arena.png + .json, frame `champion-sunlance-knight`` |
| `champion-hush-bell` | Champion, Hush Bell. Distinct silhouette; reads at 48 px | 512x512 | 256x256 atlas frame (max, aspect kept) | PNG | transparent | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/atlas-arena.png + .json, frame `champion-hush-bell`` |
| `champion-gale-heron` | Champion, Gale Heron. Distinct silhouette; reads at 48 px | 512x512 | 256x256 atlas frame (max, aspect kept) | PNG | transparent | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/atlas-arena.png + .json, frame `champion-gale-heron`` |
| `cannon-brass` | Cannon skin, Brass. Top-down three-quarter horn; same muzzle point on all skins | 512x512 | 256x256 atlas frame (max, aspect kept) | PNG | transparent | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/atlas-arena.png + .json, frame `cannon-brass`` |
| `cannon-verdigris` | Cannon skin, Verdigris. Top-down three-quarter horn; same muzzle point on all skins | 512x512 | 256x256 atlas frame (max, aspect kept) | PNG | transparent | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/atlas-arena.png + .json, frame `cannon-verdigris`` |
| `cannon-moonsilver` | Cannon skin, Moonsilver. Top-down three-quarter horn; same muzzle point on all skins | 512x512 | 256x256 atlas frame (max, aspect kept) | PNG | transparent | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/atlas-arena.png + .json, frame `cannon-moonsilver`` |
| `tower-w1` | Enemy tower, world 1 (moss spire). Base width spans x 320 to 680 of the arena | 768x768 | 384x384 atlas frame (max, aspect kept) | PNG | transparent | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/atlas-arena.png + .json, frame `tower-w1`` |
| `tower-w2` | Enemy tower, world 2 (forge spire). Base width spans x 320 to 680 of the arena | 768x768 | 384x384 atlas frame (max, aspect kept) | PNG | transparent | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/atlas-arena.png + .json, frame `tower-w2`` |
| `tower-w3` | Enemy tower, world 3 (tide spire). Base width spans x 320 to 680 of the arena | 768x768 | 384x384 atlas frame (max, aspect kept) | PNG | transparent | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/atlas-arena.png + .json, frame `tower-w3`` |
| `tower-w4` | Enemy tower, world 4 (crown spire). Base width spans x 320 to 680 of the arena | 768x768 | 384x384 atlas frame (max, aspect kept) | PNG | transparent | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/atlas-arena.png + .json, frame `tower-w4`` |
| `gate-positive-warm` | Gate frame, positive, warm. Amber frame, empty centre for the code-drawn label | 1024x256 | 512x128 atlas frame (max, aspect kept) | PNG | transparent | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/atlas-arena.png + .json, frame `gate-positive-warm`` |
| `gate-positive-cool` | Gate frame, positive, cool. Teal frame, empty centre | 1024x256 | 512x128 atlas frame (max, aspect kept) | PNG | transparent | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/atlas-arena.png + .json, frame `gate-positive-cool`` |
| `gate-negative-warm` | Gate frame, negative, warm. Amber frame with violet hazard stripe | 1024x256 | 512x128 atlas frame (max, aspect kept) | PNG | transparent | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/atlas-arena.png + .json, frame `gate-negative-warm`` |
| `gate-negative-cool` | Gate frame, negative, cool. Teal frame with violet hazard stripe | 1024x256 | 512x128 atlas frame (max, aspect kept) | PNG | transparent | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/atlas-arena.png + .json, frame `gate-negative-cool`` |
| `gate-neutral` | Gate frame, any tint. White frame | 1024x256 | 512x128 atlas frame (max, aspect kept) | PNG | transparent | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/atlas-arena.png + .json, frame `gate-neutral`` |
| `barrier` | Barrier block. World 4 obstacle | 256x128 | 256x128 atlas frame (max, aspect kept) | PNG | transparent | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/atlas-arena.png + .json, frame `barrier`` |
| `building-lantern-forge` | Base building, Lantern Forge. One sprite per building; 5 levels are drawn in code as a glow and pip count | 512x512 | 256x256 atlas frame (max, aspect kept) | PNG | transparent | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/atlas-meta.png + .json, frame `building-lantern-forge`` |
| `building-muster-hall` | Base building, Muster Hall. One sprite per building; 5 levels are drawn in code as a glow and pip count | 512x512 | 256x256 atlas frame (max, aspect kept) | PNG | transparent | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/atlas-meta.png + .json, frame `building-muster-hall`` |
| `building-charge-spire` | Base building, Charge Spire. One sprite per building; 5 levels are drawn in code as a glow and pip count | 512x512 | 256x256 atlas frame (max, aspect kept) | PNG | transparent | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/atlas-meta.png + .json, frame `building-charge-spire`` |
| `building-bulwark-wall` | Base building, Bulwark Wall. One sprite per building; 5 levels are drawn in code as a glow and pip count | 512x512 | 256x256 atlas frame (max, aspect kept) | PNG | transparent | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/atlas-meta.png + .json, frame `building-bulwark-wall`` |
| `building-coin-mint` | Base building, Coin Mint. One sprite per building; 5 levels are drawn in code as a glow and pip count | 512x512 | 256x256 atlas frame (max, aspect kept) | PNG | transparent | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/atlas-meta.png + .json, frame `building-coin-mint`` |
| `building-chronometer` | Base building, Chronometer. One sprite per building; 5 levels are drawn in code as a glow and pip count | 512x512 | 256x256 atlas frame (max, aspect kept) | PNG | transparent | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/atlas-meta.png + .json, frame `building-chronometer`` |
| `building-greenhouse` | Base building, Greenhouse. One sprite per building; 5 levels are drawn in code as a glow and pip count | 512x512 | 256x256 atlas frame (max, aspect kept) | PNG | transparent | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/atlas-meta.png + .json, frame `building-greenhouse`` |
| `building-beacon-tower` | Base building, Beacon Tower. One sprite per building; 5 levels are drawn in code as a glow and pip count | 512x512 | 256x256 atlas frame (max, aspect kept) | PNG | transparent | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/atlas-meta.png + .json, frame `building-beacon-tower`` |
| `icon-coin` | Coin icon. Reads at 24 px | 256x256 | 128x128 atlas frame (max, aspect kept) | PNG | transparent | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/atlas-meta.png + .json, frame `icon-coin`` |
| `icon-gem` | Gem icon. Reads at 24 px | 256x256 | 128x128 atlas frame (max, aspect kept) | PNG | transparent | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/atlas-meta.png + .json, frame `icon-gem`` |
| `isle-backdrop` | Lantern Isle backdrop. Where the buildings sit | 1080x1920 | 1080x1920 WebP | WebP | opaque | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/isle-backdrop.webp` |
| `tile-w1` | World tile, world 1 (Mossglow Meadows). Level-select card art | 800x600 | 800x600 WebP | WebP | opaque | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/tile-w1.webp` |
| `tile-w2` | World tile, world 2 (Cinder Quarry). Level-select card art | 800x600 | 800x600 WebP | WebP | opaque | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/tile-w2.webp` |
| `tile-w3` | World tile, world 3 (Drowned Reach). Level-select card art | 800x600 | 800x600 WebP | WebP | opaque | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/tile-w3.webp` |
| `tile-w4` | World tile, world 4 (Frostspire Crown). Level-select card art | 800x600 | 800x600 WebP | WebP | opaque | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/src/art/files/tile-w4.webp` |
| `feature-graphic` | Feature graphic (store and share). Optional; same art as key art | 1024x500 | 1024x500 PNG | PNG | opaque | code-drawn | **accepted** | Codex (gpt-6.2-sol), round 1 | `apps-games/crowd-cannon/resources/feature-graphic.png` |

**47 slots.** Work files (prompts, logs, every round) live outside the repo in `/Users/ashutosh/Dev/W3DevMobile/aqf-art-inbox/crowd-cannon/`; accepted
prompts and a manifest are copied to the evidence folder of the art task. Shipped files go under `apps-games/crowd-cannon/src/art/` (hashed by Vite) and
`apps-games/crowd-cannon/resources/` (icons, key art).

## Evidence

| Folder | Content |
|---|---|
| `.agents/resources/2026-12-16/crowd-cannon/M1/` | Boot screen screenshots (phone 390x844, desktop 1280x800) with the Pixi canvas, command log |
| `.agents/resources/2026-12-16/crowd-cannon/M2/` | Core test, coverage, typecheck and build logs, `verify-levels` output and the level difficulty table |
| `.agents/resources/2026-12-16/crowd-cannon/M3/` | Screens at 390 and 1280 wide (home, map, loadout, shop, base, champions, daily, settings, battle, win sheet, stress), e2e and perf logs |
| `.agents/resources/2026-12-16/crowd-cannon/M4/` | Arcade API, contract and core test output for the crowd-cannon registry entry |
| `.agents/resources/2026-12-16/crowd-cannon/M5/` | Online screens at 390 and 1280, full e2e log (54 specs) |
| `.agents/resources/2026-12-16/crowd-cannon/M6/` | Registry, CI workflow and Cloudflare test output, the Cloudflare site build, repo-wide check results (`checks.md`) |

## Art milestone result (2026-12-16)

### Shipped files

| File | Content | Size |
|---|---|---|
| `apps-games/crowd-cannon/src/art/files/atlas-arena.png` + `.json` | Pixi spritesheet, 24 frames: both glims, Murkling, Crawler, Hulk, Warden, 5 champions, 3 cannon skins, 4 towers, 5 gate frames, barrier. 1536x1120, RGBA8888 | 326 KB |
| `apps-games/crowd-cannon/src/art/files/atlas-meta.png` + `.json` | Pixi spritesheet, 10 frames: 8 buildings, coin, gem. 1536x510 | 149 KB |
| `apps-games/crowd-cannon/src/art/files/*.webp` | `key-art`, `backdrop-w1..w4`, `isle-backdrop`, `tile-w1..w4` | 20 to 82 KB each |
| `apps-games/crowd-cannon/resources/` | `icon.png` (309 KB), `icon-foreground.png` (101 KB), `feature-graphic.png` (141 KB) | each under 400 KB |

Atlas total 475 KB (budget 1.5 MB); every file is under 400 KB. Frame names equal the slot ids. Atlas frames are shipped **downscaled** (the generated
originals are 1254 px or larger) because the biggest on-screen size is far smaller than the slot size on a 3x phone; a slot's generated size column above
is the creative brief, "Ship size" is what is in the repo.

### Frame anchors (Pixi `anchor` in the JSON)

| Frames | Anchor | Note |
|---|---|---|
| glims, enemies, champions, barrier, gates, coin, gem | 0.5, 0.5 | centred |
| towers, buildings | 0.5, 1 | bottom centre: the base sits on the tower line / plot |
| cannon skins | 0.5, 0.5 | the three skins share one crop box, so the muzzle (top centre of the frame) is at the same point on every skin |
| gates | 0.5, 0.5 | all five share one crop box (512x128 max); the empty dark centre is where code draws the label |

### Review notes

- Rubric (art-bible.md) checked by opening every accepted image: style, 24 px readability, team distinction, no text, no pure black or white (largest share
  0.16 % of opaque pixels on `cannon-moonsilver`), real alpha, originality. See `readability-24px-and-grayscale.png` in the evidence folder: warm (round) and cool (diamond)
  glims stay distinct in grayscale; the Murk is dark violet and spiky.
- Known compromises: buildings use violet roofs (the Murk colour) for visual harmony; they only appear on the meta screen. Sprites are drawn front-three-quarter rather than strictly top-down;
  the style is consistent across all slots. Backdrops are cropped from 1024x1536 to a 1080x1920 cover, which trims about 16 % of the width at the edges, where the props are.
- Process note: in the first batch the Codex child re-encoded its transparent PNGs and destroyed the alpha (outline only). The untouched originals from
  `~/.codex/generated_images/` were used instead for those six slots (same provider, still round 1); later batches told the child to copy byte for byte. One extra
  generation (an ornate lantern, not a slot) was discarded.
- Provenance: `accepted.tsv` in the evidence folder lists provider and round per slot; briefs and prompts are in `briefs/` and `slots.tsv`; the packing and validation scripts are saved as
  `process-art.ts.txt` and `validate-art.ts.txt`. Work files live in `/Users/ashutosh/Dev/W3DevMobile/aqf-art-inbox/crowd-cannon/` (round-1/codex holds every generated file).

### Evidence

| Folder | Content |
|---|---|
| `.agents/resources/2026-12-16/crowd-cannon/Art/` | `contact-sprites.png`, `contact-gates.png`, `contact-scenes.png`, `contact-backdrops.png`, `readability-24px-and-grayscale.png`, `validation.log`, `accepted.tsv`, briefs |
