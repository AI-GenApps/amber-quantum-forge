# Solitaire pack — art direction (original)

Brand: Hearthfold (confirmed by the owner on 2026-12-14). This direction is original and must not imitate any existing solitaire
product: no green baize with bouncing-card victory cascade, no stock card faces, no familiar card-back
patterns, no borrowed sound or animation. Reference points are a lamplit study, linen, brass and paper,
not any shipped game.

## Mood

A quiet evening table: warm lamplight, deep teal cloth, ink-dark spades and ember-red hearts on warm
paper, brass details. Calm, tactile and focused. Motion is soft and short; nothing flashes.

## Palette (hex)

| Role | Name | Hex |
|---|---|---|
| App and table base (default theme) | Deep Teal | `#0F2E35` |
| Table raised surface | Teal Cloth | `#174651` |
| Table edge and panels | Teal Shadow | `#0A2026` |
| Card face | Parchment | `#FBF5E6` |
| Card face shade | Parchment Shade | `#EADFC4` |
| Card edge | Card Edge | `#C9BC9C` |
| Ink (spades, clubs, text on paper) | Ink | `#1E2230` |
| Ember (hearts, diamonds, alerts of warmth) | Ember | `#C8432F` |
| Brass (accent, frames, focus) | Brass | `#D9A441` |
| Brass highlight | Brass Light | `#F0CB7A` |
| Text on dark | Linen | `#F2EBDD` |
| Muted text on dark | Mist | `#A9BDBF` |
| Success | Moss | `#7FC8A0` |
| Danger | Rust | `#FF8F7A` |
| Selection and drop target | Tide | `#6FD3D0` |

Four-colour suit option (always paired with the suit glyph): spades Ink `#1E2230`, hearts Ember
`#C8432F`, diamonds Tide Blue `#2F6FB0`, clubs Moss Green `#2E7D5B`.

Table themes (accent swatches; each theme also carries a code-drawn gradient fallback):

| Theme | Base | Raised | Stars |
|---|---|---|---|
| Lamplit Teal (default) | `#0F2E35` | `#174651` | 0 |
| Plum Velvet | `#2A1636` | `#3F2552` | 15 |
| Slate Linen | `#1F262E` | `#313B46` | 40 |
| Walnut Dusk | `#2B1D14` | `#43301F` | 80 |
| Paper Day (light, accessibility) | `#E9E1CF` | `#F6F0E2` | 0 |

Every text-on-surface pair must reach WCAG AA contrast (4.5:1 body, 3:1 large and UI); tests in M3
check the tokens.

## Typography (OFL, self-hosted woff2 with OFL.txt)

| Use | Family | Notes |
|---|---|---|
| Display (titles, daily, win screen, court-card letters) | Young Serif | One weight; character without being a fantasy face |
| Body and UI | Figtree | Variable 400 to 700, tabular numerals for HUD |
| Card indices (rank) | Figtree 700 | Large, high x-height, tabular, distinguishable 6/9 and 3/8 |

All subsets are Latin, each woff2 at most 120 KB, loaded with `font-display: swap` and preloaded for the
display and body files only. No rendered text may fall back to a platform font.

## Cards (code-drawn SVG)

- Proportion 5:7, corner radius 7 percent of width, 1 px Card Edge outline, a soft two-layer shadow on
  the table (none for reduced-motion contrast mode).
- Corner indices at top-left and bottom-right (rotated): rank over a small suit glyph, readable at the
  smallest tableau overlap (rank visible in the top 20 percent of the card). Large-index setting enlarges
  rank by 25 percent and drops the small suit under the rank.
- Suits are original glyphs: heart with a slightly flattened cleft and tapered point, diamond as a soft
  rhombus with a lengthened lower tip, spade with a leaf-like body and short stem, club as three overlapping
  discs with a flared foot. Drawn on a shared 24 x 24 grid.
- Pips use the conventional count and arrangement for rank 2 to 10 (a rule, not an artwork), drawn with
  the original glyphs at three sizes. Aces carry one large glyph in a brass ring.
- Court cards (J, Q, K) are original **emblem courts**, not portraits: mirrored heraldic marks in suit
  colour and brass. King: three-point crown over a mantle bar; Queen: tiara with a fan of five lines;
  Jack: plume and shield. Each sits in a diamond-cornered cartouche with the suit glyph twice.
- Card backs are generated art (5 designs, below) with a code-drawn fallback: Brass Lattice drawn as
  a repeating SVG lozenge grid in Brass on Deep Teal.
- Face styles: Parchment (default), Ink and Ember (white `#FFFFFF` card, pure two-colour for contrast),
  Four-colour suits.

## Table and layout feel

- Table: base colour with a subtle linen weave (SVG feTurbulence or a generated backdrop WebP) and a soft
  vignette. Foundations and free cells are drawn as engraved brass-outline slots with a faint suit glyph.
- Phone portrait: tableau fills the width; cards overlap with a smaller offset for face-down than face-up
  cards; HUD on top, controls on the bottom. Desktop: centred table at a maximum width with side panels
  for stats and hints.
- Selection and drop targets glow in Tide with a 2 px outline, never colour alone.

## Motion

Cards move on a short 140 to 200 ms ease-out; a flip is a 120 ms scale on the x axis; no bouncing.
Reduced motion replaces moves with a 60 ms fade.

## Original win celebration: "The Unfolding"

When the last card lands the four foundation stacks fan open like a paper fan. Each card lifts, loses its
face to a warm ember (a small brass-tinted glow with a short spark trail) and drifts upward and inward, while
the table dims; the embers gather into a brass medallion that carries the result (moves, time, stars, daily
streak). No cards are thrown, smeared or bounced across the screen. Reduced motion shows the medallion
with a 200 ms fade and no drift.

## Generated art slots (Codex subagent; no text, logos or watermarks)

| Slot | Description | Fallback |
|---|---|---|
| App icon | A folded card corner forming a small hearth flame in brass on deep teal; centred, bold at 48 px | SVG of a brass folded corner on teal |
| Card backs (5) | Brass Lattice, Moth Wing, Tidepool, Quilt, Constellation: symmetric, medium contrast, edge-safe borders | SVG patterns |
| Table backdrops (4 plus light) | One per theme: linen weave and soft light, no objects near the play area | CSS gradients with feTurbulence |
| Key art | Lamplit table with scattered cards, warm light, empty centre for the logo (placed by code) | Gradient with card fan |
| Variant tiles (3) | Klondike, Spider, FreeCell: each a still life of its mood (patience layout, web strands, open cells) | Code-drawn icons |
| Daily medallion | Brass disc with a calendar-leaf motif, six streak tiers drawn by code on top | Code-drawn disc |
| Store feature graphic | 1024 x 500, lamplit table with card fan and the brand wordmark added by code afterwards | Code-composited |

Generated images contain no text; wordmarks are composited in code from Young Serif. Provenance (prompt,
model, date, reviewer) per file goes to `assets-index.md`.
