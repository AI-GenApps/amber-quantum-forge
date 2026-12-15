# Glimmerhorn — assets and evidence index

## Code and planning

| What | Path | Milestone |
|---|---|---|
| Epic plan and decisions | `tasks/epics/32-crowd-cannon/` | M1 |
| App (Preact, Vite, PixiJS arena) | `apps-games/crowd-cannon` (`@web-games/crowd-cannon`) | M1 scaffold, tasks 03 to 07 |
| Headless rules, levels, economy, contract core | `apps-games/crowd-cannon-core` (`@web-games/crowd-cannon-core`) | M1 scaffold, task 02 |
| Shared contract and online client | `apps-games/arcade-contract`, `apps-games/arcade-online` | existing |
| Backend and legal pages | `packages/api/src/games/arcade`, `apps/web/app/arcade` | task 06 |
| Registry entry and Cloudflare deploy | `scripts/games/registry-games.ts`, `scripts/games/cloudflare.ts` | task 07 |
| Evidence root | `.agents/resources/2026-12-16/crowd-cannon/<milestone>/` | all |
| Brand (name, tagline, palette) | `apps-games/crowd-cannon/src/brand.ts` | M1 |

## Art slots

Generator priority (owner decision O6): **1) Codex subagent, 2) agy (Antigravity) subagent, 3) MCP image tools** (Higgsfield, Figma image
generation). Every slot has a **code-drawn fallback** (Pixi `Graphics` shapes, kit CSS) so the game ships and tests pass with zero generated art. Rules: never stock or downloaded images; no text,
logos or watermarks in generated art; no look-alike of any existing game; small sprites must read at 24 px (warm = round, cool = diamond,
so colour is never the only cue). Direction: dusk indigo field, amber and teal light, flat bright shapes with a thick rim light, violet Murk.
Status of every slot is **pending** until task 05.

| Slot id | Slot | Size | Format | Alpha | Fallback | Status |
|---|---|---|---|---|---|---|
| `app-icon` | App icon (opaque). Horn-cannon with a warm glim stream; no text | 1024x1024 | PNG | opaque | code-drawn | pending |
| `icon-foreground` | Adaptive icon foreground. Same motif, safe zone 66 % | 1024x1024 | PNG | transparent | code-drawn | pending |
| `key-art` | Key art. Hill, horn, glims, spire in the Murk; no text | 1600x1000 | WebP | opaque | code-drawn | pending |
| `backdrop-w1` | Arena backdrop, world 1 (Mossglow Meadows). Low detail, dark centre so units stay readable; no lines in the lane area | 1080x1920 | WebP | opaque | code-drawn | pending |
| `backdrop-w2` | Arena backdrop, world 2 (Cinder Quarry). Low detail, dark centre so units stay readable; no lines in the lane area | 1080x1920 | WebP | opaque | code-drawn | pending |
| `backdrop-w3` | Arena backdrop, world 3 (Drowned Reach). Low detail, dark centre so units stay readable; no lines in the lane area | 1080x1920 | WebP | opaque | code-drawn | pending |
| `backdrop-w4` | Arena backdrop, world 4 (Frostspire Crown). Low detail, dark centre so units stay readable; no lines in the lane area | 1080x1920 | WebP | opaque | code-drawn | pending |
| `unit-glim-warm` | Player unit, warm glim. Round glim; reads at 24 px | 256x256 | PNG | transparent | code-drawn | pending |
| `unit-glim-cool` | Player unit, cool glim. Diamond glim; reads at 24 px | 256x256 | PNG | transparent | code-drawn | pending |
| `enemy-murkling` | Enemy unit, Murkling. Violet ink blob, two eyes; reads at 24 px | 256x256 | PNG | transparent | code-drawn | pending |
| `enemy-crawler` | Enemy, Crawler (fast). Low spiky silhouette | 256x256 | PNG | transparent | code-drawn | pending |
| `enemy-hulk` | Brute, Hulk. Big, slow, heavy silhouette | 384x384 | PNG | transparent | code-drawn | pending |
| `enemy-warden` | Mini-boss, Warden. Crowned Murk, armoured | 512x512 | PNG | transparent | code-drawn | pending |
| `champion-kiln-golem` | Champion, Kiln Golem. Distinct silhouette; reads at 48 px | 512x512 | PNG | transparent | code-drawn | pending |
| `champion-lumen-weaver` | Champion, Lumen Weaver. Distinct silhouette; reads at 48 px | 512x512 | PNG | transparent | code-drawn | pending |
| `champion-sunlance-knight` | Champion, Sunlance Knight. Distinct silhouette; reads at 48 px | 512x512 | PNG | transparent | code-drawn | pending |
| `champion-hush-bell` | Champion, Hush Bell. Distinct silhouette; reads at 48 px | 512x512 | PNG | transparent | code-drawn | pending |
| `champion-gale-heron` | Champion, Gale Heron. Distinct silhouette; reads at 48 px | 512x512 | PNG | transparent | code-drawn | pending |
| `cannon-brass` | Cannon skin, Brass. Top-down three-quarter horn; same muzzle point on all skins | 512x512 | PNG | transparent | code-drawn | pending |
| `cannon-verdigris` | Cannon skin, Verdigris. Top-down three-quarter horn; same muzzle point on all skins | 512x512 | PNG | transparent | code-drawn | pending |
| `cannon-moonsilver` | Cannon skin, Moonsilver. Top-down three-quarter horn; same muzzle point on all skins | 512x512 | PNG | transparent | code-drawn | pending |
| `tower-w1` | Enemy tower, world 1 (moss spire). Base width spans x 320 to 680 of the arena | 768x768 | PNG | transparent | code-drawn | pending |
| `tower-w2` | Enemy tower, world 2 (forge spire). Base width spans x 320 to 680 of the arena | 768x768 | PNG | transparent | code-drawn | pending |
| `tower-w3` | Enemy tower, world 3 (tide spire). Base width spans x 320 to 680 of the arena | 768x768 | PNG | transparent | code-drawn | pending |
| `tower-w4` | Enemy tower, world 4 (crown spire). Base width spans x 320 to 680 of the arena | 768x768 | PNG | transparent | code-drawn | pending |
| `gate-positive-warm` | Gate frame, positive, warm. Amber frame, empty centre for the code-drawn label | 1024x256 | PNG | transparent | code-drawn | pending |
| `gate-positive-cool` | Gate frame, positive, cool. Teal frame, empty centre | 1024x256 | PNG | transparent | code-drawn | pending |
| `gate-negative-warm` | Gate frame, negative, warm. Amber frame with violet hazard stripe | 1024x256 | PNG | transparent | code-drawn | pending |
| `gate-negative-cool` | Gate frame, negative, cool. Teal frame with violet hazard stripe | 1024x256 | PNG | transparent | code-drawn | pending |
| `gate-neutral` | Gate frame, any tint. White frame | 1024x256 | PNG | transparent | code-drawn | pending |
| `barrier` | Barrier block. World 4 obstacle | 256x128 | PNG | transparent | code-drawn | pending |
| `building-lantern-forge` | Base building, Lantern Forge. One sprite per building; 5 levels are drawn in code as a glow and pip count | 512x512 | PNG | transparent | code-drawn | pending |
| `building-muster-hall` | Base building, Muster Hall. One sprite per building; 5 levels are drawn in code as a glow and pip count | 512x512 | PNG | transparent | code-drawn | pending |
| `building-charge-spire` | Base building, Charge Spire. One sprite per building; 5 levels are drawn in code as a glow and pip count | 512x512 | PNG | transparent | code-drawn | pending |
| `building-bulwark-wall` | Base building, Bulwark Wall. One sprite per building; 5 levels are drawn in code as a glow and pip count | 512x512 | PNG | transparent | code-drawn | pending |
| `building-coin-mint` | Base building, Coin Mint. One sprite per building; 5 levels are drawn in code as a glow and pip count | 512x512 | PNG | transparent | code-drawn | pending |
| `building-chronometer` | Base building, Chronometer. One sprite per building; 5 levels are drawn in code as a glow and pip count | 512x512 | PNG | transparent | code-drawn | pending |
| `building-greenhouse` | Base building, Greenhouse. One sprite per building; 5 levels are drawn in code as a glow and pip count | 512x512 | PNG | transparent | code-drawn | pending |
| `building-beacon-tower` | Base building, Beacon Tower. One sprite per building; 5 levels are drawn in code as a glow and pip count | 512x512 | PNG | transparent | code-drawn | pending |
| `icon-coin` | Coin icon. Reads at 24 px | 256x256 | PNG | transparent | code-drawn | pending |
| `icon-gem` | Gem icon. Reads at 24 px | 256x256 | PNG | transparent | code-drawn | pending |
| `isle-backdrop` | Lantern Isle backdrop. Where the buildings sit | 1080x1920 | WebP | opaque | code-drawn | pending |
| `tile-w1` | World tile, world 1 (Mossglow Meadows). Level-select card art | 800x600 | WebP | opaque | code-drawn | pending |
| `tile-w2` | World tile, world 2 (Cinder Quarry). Level-select card art | 800x600 | WebP | opaque | code-drawn | pending |
| `tile-w3` | World tile, world 3 (Drowned Reach). Level-select card art | 800x600 | WebP | opaque | code-drawn | pending |
| `tile-w4` | World tile, world 4 (Frostspire Crown). Level-select card art | 800x600 | WebP | opaque | code-drawn | pending |
| `feature-graphic` | Feature graphic (store and share). Optional; same art as key art | 1024x500 | PNG | opaque | code-drawn | pending |

**47 slots.** Work files (prompts, logs, every round) live outside the repo in `/Users/ashutosh/Dev/W3DevMobile/aqf-art-inbox/crowd-cannon/`; accepted
prompts and a manifest are copied to the evidence folder of the art task. Shipped files go under `apps-games/crowd-cannon/src/art/` (hashed by Vite) and
`apps-games/crowd-cannon/resources/` (icons, key art).

## Evidence

| Folder | Content |
|---|---|
| `.agents/resources/2026-12-16/crowd-cannon/M1/` | Boot screen screenshots (phone 390x844, desktop 1280x800) with the Pixi canvas, command log |
