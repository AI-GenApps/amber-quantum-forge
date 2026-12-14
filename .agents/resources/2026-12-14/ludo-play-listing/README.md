# Ludo Vortex (app.w3dev.ludo) - Google Play listing graphics

Generated 2026-12-14 by `make_graphics.py` from approved art only (no generated imagery, no text added beyond the approved wordmark).

## Files

| File | Purpose |
|---|---|
| `icon/play-icon-512.png` | Play hi-res app icon, 512x512, 32-bit PNG. Full-bleed square, no rounded corners or shadow (Play masks it). |
| `feature/feature-graphic-1024x500.png` | **Primary** feature graphic. Vortex background + centred wide wordmark. 24-bit PNG, no alpha. |
| `feature/feature-graphic-alt-emblem-left.png` | Alternate: token-orbit emblem left, wordmark right. |
| `feature/feature-graphic-alt-wide.png` | Alternate: larger lockup using the opaque approved wordmark art feathered into the vortex background. |
| `make_graphics.py` | Reproduces all of the above. |

## Sources

- Icon master: `.agents/resources/2026-09-25/ludo-vortex-art/logo/token-orbit-icon.png` (2048x2048). This is the master the shipped launcher icon was generated from: `apps-native/games/ludo/assets/branding/icon.svg` embeds it (the embedded 512px PNG is pixel-identical, mean abs diff 0.0, to a LANCZOS downscale of this master), and `scripts/games/icons.ts` rasterizes that SVG into the Android mipmaps. The Play icon therefore matches the on-device icon (the adaptive launcher uses background `#012CB6`, same royal blue as the master).
- Wordmark: `.../logo/wordmark-final-v1-transparent.png` (primary, emblem-left) and `.../logo/wordmark-final-v1.png` (wide alt).
- Background: `.../lobby/bg-b.png` (1520x2688, approved vortex B). Swirl region cropped (full width, 742px tall) and downscaled to 1024x500; light dark vignette for contrast.
- Provenance and licences: `apps-native/games/ludo/assets/art/LICENSES.md`.

## Policy checks

No prices, "free", rankings, calls to action, "King", or crown. Wordmark content sits inside the central ~80% (outside the outer 10% edges); the centre is clear for a possible video play button. Icon ring sits ~5% inside the edges so circular and rounded-square masks do not clip it.

## Verification (output of `python3 .agents/resources/2026-12-14/ludo-play-listing/make_graphics.py`)

```
.agents/resources/2026-12-14/ludo-play-listing/icon/play-icon-512.png: size=512x512 mode=RGBA format=PNG has_alpha=True file=407 KB
.agents/resources/2026-12-14/ludo-play-listing/feature/feature-graphic-1024x500.png: size=1024x500 mode=RGB format=PNG has_alpha=False file=699 KB
.agents/resources/2026-12-14/ludo-play-listing/feature/feature-graphic-alt-emblem-left.png: size=1024x500 mode=RGB format=PNG has_alpha=False file=728 KB
.agents/resources/2026-12-14/ludo-play-listing/feature/feature-graphic-alt-wide.png: size=1024x500 mode=RGB format=PNG has_alpha=False file=691 KB
```

Icon is RGBA with a fully opaque alpha channel (Play's "32-bit PNG"); feature graphics are RGB (24-bit, no alpha). All files are well under the limits (icon <= 1 MB, feature <= 15 MB).

## Regenerate

From the repo root, with Pillow available (e.g. a throwaway venv: `python3 -m venv /tmp/v && /tmp/v/bin/pip install pillow`):

```
python3 .agents/resources/2026-12-14/ludo-play-listing/make_graphics.py
```
