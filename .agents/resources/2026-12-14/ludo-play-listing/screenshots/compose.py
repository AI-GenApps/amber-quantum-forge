#!/usr/bin/env python3
"""Compose captioned Google Play phone screenshots for Ludo Vortex.

Reads the uncaptioned raw captures from ../raw/ (written by the capture test
apps-native/games/ludo/test/store_screenshots/store_screenshots_test.dart),
puts each on a deep royal blue frame with a short gold headline in LilitaOne,
and writes 1080x1920 (9:16) 24-bit RGB PNGs (no alpha) next to this script.

Needs Pillow only (see build.sh, which makes a venv for it).
"""

from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
RAW = HERE.parent / "raw"
REPO = HERE.parents[4]
FONT = REPO / "apps-native/games/ludo/assets/fonts/LilitaOne/LilitaOne-Regular.ttf"

W, H = 1080, 1920
BAND_H = 290  # caption band height
SHOT_W = 876  # raw 1080x1920 scaled to 876x1557
SHOT_H = SHOT_W * 1920 // 1080
RADIUS = 56

# Brand colours (lib/src/theme/ludo_theme_tokens.dart).
DEEP_BLUE = (0x0B, 0x1E, 0x4A)
MID_BLUE = (0x14, 0x30, 0x6E)
ROYAL = (0x1B, 0x3F, 0x93)
GOLD = (0xFF, 0xC9, 0x3C)
GOLD_DEEP = (0xC9, 0x86, 0x0B)
CREAM = (0xFF, 0xF8, 0xE7)
OUTLINE = (0x1A, 0x10, 0x30)

# (output file, raw file, headline). Recommended Play order.
SHOTS = [
    ("01-roll-race-and-win.png", "02-board-four-players.png", "Roll, race, and win"),
    ("02-choose-how-you-play.png", "01-home-lobby.png", "Choose how you play"),
    ("03-play-vs-computer.png", "03-vs-computer-setup.png", "Play vs Computer"),
    ("04-pass-and-play.png", "04-pass-and-play-handover.png", "Pass & Play with family"),
    ("05-invite-friends-with-a-code.png", "05-friends-room-code.png", "Invite friends with a code"),
    ("06-see-who-finishes-first.png", "06-results.png", "See who finishes first"),
]


def vertical_gradient(size, top, bottom):
    w, h = size
    img = Image.new("RGB", size, top)
    px = ImageDraw.Draw(img)
    for y in range(h):
        t = y / max(h - 1, 1)
        px.line([(0, y), (w, y)], fill=tuple(round(a + (b - a) * t) for a, b in zip(top, bottom)))
    return img


def fit_font(draw, text, max_w, start=104, minimum=72):
    size = start
    while size > minimum:
        font = ImageFont.truetype(str(FONT), size)
        if draw.textlength(text, font=font) <= max_w:
            return font
        size -= 2
    return ImageFont.truetype(str(FONT), minimum)


def compose(raw_path: Path, headline: str) -> Image.Image:
    # Backdrop: deep blue at the top easing to royal blue at the bottom.
    frame = vertical_gradient((W, H), DEEP_BLUE, ROYAL)

    # Caption band: darker blue with a gold rule along its lower edge.
    band = vertical_gradient((W, BAND_H), DEEP_BLUE, MID_BLUE)
    frame.paste(band, (0, 0))
    d = ImageDraw.Draw(frame)
    d.rectangle([0, BAND_H - 10, W, BAND_H - 4], fill=GOLD)
    d.rectangle([0, BAND_H - 4, W, BAND_H], fill=GOLD_DEEP)

    # Headline, centred in the band above the rule, gold with a dark outline.
    font = fit_font(d, headline, W - 120)
    bbox = d.textbbox((0, 0), headline, font=font, stroke_width=8)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    tx = (W - tw) // 2 - bbox[0]
    ty = (BAND_H - 10 - th) // 2 - bbox[1] + 8
    d.text((tx, ty + 6), headline, font=font, fill=OUTLINE, stroke_width=8, stroke_fill=OUTLINE)
    d.text((tx, ty), headline, font=font, fill=GOLD, stroke_width=8, stroke_fill=OUTLINE)
    d.text((tx, ty), headline, font=font, fill=GOLD)

    # The raw screen, scaled, with rounded corners, a soft shadow and a gold edge.
    shot = Image.open(raw_path).convert("RGB").resize((SHOT_W, SHOT_H), Image.LANCZOS)
    x, y = (W - SHOT_W) // 2, BAND_H + (H - BAND_H - SHOT_H) // 2
    mask = Image.new("L", shot.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, SHOT_W - 1, SHOT_H - 1], RADIUS, fill=255)

    shadow = Image.new("L", (W, H), 0)
    ImageDraw.Draw(shadow).rounded_rectangle(
        [x, y + 14, x + SHOT_W, y + SHOT_H + 14], RADIUS, fill=150
    )
    shadow = shadow.filter(ImageFilter.GaussianBlur(22))
    frame.paste(Image.new("RGB", (W, H), (0, 0, 0)), (0, 0), shadow)

    d = ImageDraw.Draw(frame)
    d.rounded_rectangle(
        [x - 6, y - 6, x + SHOT_W + 5, y + SHOT_H + 5], RADIUS + 6, fill=GOLD
    )
    frame.paste(shot, (x, y), mask)
    return frame


def verify(paths) -> int:
    ok = True
    print(f"{'file':40} {'size':>10} {'mode':>5} {'alpha':>6} {'bytes':>9}")
    for p in paths:
        with Image.open(p) as im:
            w, h = im.size
            alpha = "yes" if im.mode in ("RGBA", "LA", "PA") or "transparency" in im.info else "no"
            size = p.stat().st_size
            fine = (
                im.mode == "RGB"
                and alpha == "no"
                and 320 <= min(w, h)
                and max(w, h) <= 3840
                and max(w, h) <= 2 * min(w, h)
                and size <= 8 * 1024 * 1024
            )
            ok &= fine
            print(f"{p.name:40} {f'{w}x{h}':>10} {im.mode:>5} {alpha:>6} {size:>9}{'' if fine else '  FAIL'}")
    return 0 if ok else 1


def main() -> int:
    outputs = []
    for out_name, raw_name, headline in SHOTS:
        raw = RAW / raw_name
        if not raw.exists():
            print(f"missing raw capture: {raw}", file=sys.stderr)
            return 2
        out = HERE / out_name
        compose(raw, headline).save(out, "PNG", optimize=True)
        outputs.append(out)
    return verify(outputs)


if __name__ == "__main__":
    raise SystemExit(main())
