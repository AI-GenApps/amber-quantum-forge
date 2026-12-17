# Glimmerhorn — product

## Pitch

You are the keeper of the Glimmerhorn, a brass horn-cannon on a lantern hill. Each blast is a stream of glims, tiny lantern
sprites. Slide the horn left and right; steer the stream through light-gates that multiply it, dodge the gates that tax it,
and meet the Murk (shadow creatures) coming down the hill. Every glim cancels one Murk. When the charge meter fills, call a
champion. Topple the Murk spire at the top of the field before the Murk reaches your horn.

## Audience

Casual to mid-core mobile and web players (age 9+), 2 to 6 minute sessions, one-thumb play, no reading needed after the
tutorial levels. Players who like lane-defence and number-gate games and want a game with a campaign, a base to grow and a daily
leaderboard rather than endless ads.

## Pillars

1. **One-thumb, one idea per level.** The only skill is where the cannon stands; every level adds one new rule (see
   `content-plan.md`).
2. **Read the maths at a glance.** Gates show their effect in plain numbers; a glim's colour (warm or cool) is always visible; 400 live
   units stay readable because they are flat, bright shapes on a dark, low-detail field.
3. **Fair and replayable.** The simulation is deterministic: the same input log gives the same result everywhere, so a daily
   leaderboard can be verified by replay and a run can never be "unlucky" beyond the seeded spread.
4. **Generous and offline.** No ads, no IAP, no analytics, no timers that block play. Everything is earned with play; online is
   optional.
5. **Original.** Own names, world, look, sound, levels and rules (see below).

## What makes it original (versus the genre leaders)

The genre (stream units through number gates, beat an enemy tower) is shared; everything concrete here is our own:

| Area | Glimmerhorn |
|---|---|
| Setting | A lantern hill against the Murk; glims, horn, spires. No crowd of stick-figures, no soldiers, no castles |
| **Lantern Swap** | The cannon switches between warm and cool light. Every glim keeps the colour it was fired with and only gates of that colour (or colourless gates) affect it. You choose which gate to feed, and a toll of the other colour cannot hurt you. This is the core strategic hook; it is not part of the genre leaders |
| Gate maths | Multiply gates, **pool** gates (+N: a bonus pool that refills when idle) and **toll** gates (-N pool), halving gates, **prism splitters** (spread, no gain). Gates are tinted and some move on a deterministic wave |
| **Overload** | When the crowd cap (400) is reached, gates that would add glims convert the surplus into charge instead of wasting it |
| Champions | Five champions with distinct abilities (stomp, bloom, pierce, freeze and toll, chain zap); none is a "bigger soldier" |
| Meta | A **Lantern Isle**: eight small buildings with five levels each that give small passive bonuses, no IAP |
| Daily | One seeded level per UTC day with a fixed shared loadout, scored on time, survivors, integrity and stars, verified by replay |
| Look | Dusk indigo field with amber and teal light, flat shapes with thick rim light; hand-designed palette in `brand.ts` |

Rules of engagement for all art, copy and levels: never use the name, characters, art, UI, level layouts, sounds or look of
"Mob Control" (Voodoo) or any other existing game; do not copy gate sprites, unit shapes or colours from a store listing; names
were checked against store and web search (see `decisions-log.md` D2).

## Owner decisions (final, do not reopen)

| # | Decision |
|---|---|
| O1 | Rendering: PixiJS (WebGL) for the arena only; Preact + kit UI for all other screens. Must hold 60 fps on a mid phone with about 400 live units (pooled sprites, no per-frame allocation) |
| O2 | Scope: offline v1 (60 levels in 4 worlds, cannon upgrades, 5 champions, coins, light base-building meta that spends coins, daily challenge) PLUS online: optional Firebase guest to Google or Apple, cloud save sync and a daily leaderboard validated by replaying the input log. Fully playable offline |
| O3 | No ads, no IAP, no analytics |
| O4 | Name: M1 proposed three original names and picked the first, Glimmerhorn (decisions-log D2, open-questions Q1). **The owner confirmed Glimmerhorn on 2026-12-16** |
| O5 | Delivery: web only, registered for the Cloudflare static deploy, one PR against main, never merged by the workflow |
| O6 | Graphics priority: 1) Codex subagent, 2) agy (Antigravity) subagent, 3) MCP image tools; a code-drawn fallback for every slot; never stock or downloaded images; no text, logos or watermarks in generated art |

## Look and feel

- **Mood:** dusk on a lantern hill; calm, bright, readable; Murk is violet ink, never gory.
- **Palette** (tokens in `brand.ts`): night `#0F1230`, night raised `#1A1F4A`, ink `#070920`, warm light `#FFB84D`, cool light `#4DD8D0`, Murk violet
  `#7A4DCB`, danger `#FF5A6E`, text `#F4F1FF`, muted text `#B7B4D9`.
- **Readability:** every unit sprite must read at 24 px (single bold silhouette, rim light, max two colours). Warm and cool glims
  differ by colour AND by shape (warm is a round glim, cool a diamond glim) for colour-blind players.
- **Controls:** drag anywhere in the arena (or arrow keys / A and D) to slide the cannon, tap the Swap button (or Space) to swap light, tap the champion button
  (or Enter) when charged.
- **Audio:** original synthesised sounds (no downloaded assets), a soft pad loop per world; all optional.
- **Accessibility:** colour plus shape for tints, reduced-motion mode (no screen shake, simpler particles), high-contrast gate frames,
  haptics optional, all menus keyboard reachable.

## Modes

| Mode | Description |
|---|---|
| Campaign | 60 levels, 3 stars each, in 4 worlds; spends your upgrades and buildings |
| Daily Challenge | One seeded level per UTC day, same for everyone, fixed loadout, leaderboard (online, from the replayed input log of a won scored try) and a local best |
| Lantern Isle | The meta screen: build and upgrade the eight buildings, upgrade the cannon, choose a champion and a cannon skin |
