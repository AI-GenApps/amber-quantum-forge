#!/usr/bin/env python3
"""Reproduce the Ludo Vortex Google Play listing graphics from approved art.

Run from the repo root:
    python3 .agents/resources/2026-12-14/ludo-play-listing/make_graphics.py

Requires Pillow (install into a throwaway venv, not the repo).
"""
from __future__ import annotations

import os
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

OUT = Path(".agents/resources/2026-12-14/ludo-play-listing")
ART = Path(".agents/resources/2026-09-25/ludo-vortex-art")
ICON_MASTER = ART / "logo/token-orbit-icon.png"
WORDMARK_T = ART / "logo/wordmark-final-v1-transparent.png"
BG_VORTEX = ART / "lobby/bg-b.png"

FW, FH = 1024, 500
LANCZOS = Image.Resampling.LANCZOS


def check_repo_root() -> None:
    for p in (ICON_MASTER, WORDMARK_T, BG_VORTEX):
        if not p.exists():
            raise SystemExit(f"missing {p}; run from the repo root")


def make_icon() -> Path:
    """512x512 full-bleed icon. The master is already full-bleed square art
    with the gold ring inside the safe area; Play applies the mask."""
    im = Image.open(ICON_MASTER).convert("RGB").resize((512, 512), LANCZOS)
    # 32-bit PNG: RGBA with a fully opaque alpha channel.
    im.putalpha(255)
    dst = OUT / "icon/play-icon-512.png"
    im.save(dst, optimize=True)
    return dst


def vortex_background(crop_top: int = 40) -> Image.Image:
    """Crop the swirl region of the portrait vortex background to 1024x500."""
    bg = Image.open(BG_VORTEX).convert("RGB")
    w = bg.width
    h = round(w * FH / FW)
    return bg.crop((0, crop_top, w, crop_top + h)).resize((FW, FH), LANCZOS)


def shadow_of(layer: Image.Image, blur: int, opacity: float, offset=(0, 6)) -> Image.Image:
    a = layer.getchannel("A").filter(ImageFilter.GaussianBlur(blur))
    a = a.point(lambda v: int(v * opacity))
    sh = Image.new("RGBA", layer.size, (3, 10, 60, 0))
    sh.putalpha(a)
    out = Image.new("RGBA", layer.size, (0, 0, 0, 0))
    out.alpha_composite(sh, offset)
    return out


def darken_vignette(img: Image.Image, strength: float = 0.35) -> Image.Image:
    """Soft dark edge vignette to keep the centre bright and the wordmark legible."""
    mask = Image.new("L", img.size, 0)
    d = ImageDraw.Draw(mask)
    d.ellipse((-img.width * 0.15, -img.height * 0.35, img.width * 1.15, img.height * 1.35), fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(70))
    dark = Image.new("RGB", img.size, (2, 8, 48))
    inv = mask.point(lambda v: int((255 - v) * strength))
    return Image.composite(dark, img, inv)


def finish(canvas: Image.Image, name: str) -> Path:
    dst = OUT / "feature" / name
    canvas.convert("RGB").save(dst, optimize=True)  # RGB: no alpha
    return dst


def make_feature_main() -> Path:
    canvas = darken_vignette(vortex_background()).convert("RGBA")
    wm = Image.open(WORDMARK_T).convert("RGBA")
    wm = wm.crop(wm.getchannel("A").point(lambda a: 255 if a > 40 else 0).getbbox())
    target_h = 410  # within the central 80% (400px) +- glow; letters well inside
    target_w = round(wm.width * target_h / wm.height)
    wm = wm.resize((target_w, target_h), LANCZOS)
    x, y = (FW - target_w) // 2, (FH - target_h) // 2
    layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    layer.alpha_composite(wm, (x, y))
    canvas.alpha_composite(shadow_of(layer, 10, 0.55))
    canvas.alpha_composite(layer)
    return finish(canvas, "feature-graphic-1024x500.png")


def circular_emblem(size: int) -> Image.Image:
    """Token-orbit emblem cut to its gold ring (anti-aliased circular mask)."""
    m = Image.open(ICON_MASTER).convert("RGB")
    # gold ring spans ~5%..95% of the master; cut at 95.5% of the width
    c = m.width / 2
    r = m.width * 0.478
    m = m.crop((int(c - r), int(c - r), int(c + r), int(c + r)))
    ss = 4
    mask = Image.new("L", (size * ss, size * ss), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, size * ss - 1, size * ss - 1), fill=255)
    mask = mask.resize((size, size), LANCZOS)
    em = m.resize((size, size), LANCZOS).convert("RGBA")
    em.putalpha(mask)
    return em


def make_feature_alt_emblem() -> Path:
    """Left-weighted: emblem on the left, wordmark on the right."""
    canvas = darken_vignette(vortex_background(crop_top=20), 0.4).convert("RGBA")
    emblem_d = 320
    ex, ey = 90, (FH - emblem_d) // 2
    em = circular_emblem(emblem_d)
    layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    layer.alpha_composite(em, (ex, ey))
    canvas.alpha_composite(shadow_of(layer, 12, 0.6))
    canvas.alpha_composite(layer)

    wm = Image.open(WORDMARK_T).convert("RGBA")
    wm = wm.crop(wm.getchannel("A").point(lambda a: 255 if a > 40 else 0).getbbox())
    target_w = 500
    target_h = round(wm.height * target_w / wm.width)
    wm = wm.resize((target_w, target_h), LANCZOS)
    wl = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    wl.alpha_composite(wm, (FW - 104 - target_w, (FH - target_h) // 2))
    canvas.alpha_composite(shadow_of(wl, 10, 0.55))
    canvas.alpha_composite(wl)
    return finish(canvas, "feature-graphic-alt-emblem-left.png")


def make_feature_alt_opaque() -> Path:
    """Alternate: the full approved opaque wordmark art, extended with the
    vortex background on both sides (feathered), for a bolder, larger lockup."""
    canvas = darken_vignette(vortex_background(crop_top=20), 0.3).convert("RGBA")
    wm = Image.open(WORDMARK_T.with_name("wordmark-final-v1.png")).convert("RGBA")
    th = 470
    tw = round(wm.width * th / wm.height)
    wm = wm.resize((tw, th), LANCZOS)
    # feather edges so the royal-blue of the art melts into the background
    mask = Image.new("L", wm.size, 0)
    ImageDraw.Draw(mask).ellipse((20, 20, tw - 20, th - 20), fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(40))
    wm.putalpha(mask)
    canvas.alpha_composite(wm, ((FW - tw) // 2, (FH - th) // 2))
    return finish(canvas, "feature-graphic-alt-wide.png")


def verify(paths: list[Path]) -> str:
    lines = []
    for p in paths:
        im = Image.open(p)
        has_alpha = im.mode in ("RGBA", "LA") or "transparency" in im.info
        size_kb = os.path.getsize(p) / 1024
        lines.append(
            f"{p.as_posix()}: size={im.size[0]}x{im.size[1]} mode={im.mode} "
            f"format={im.format} has_alpha={has_alpha} file={size_kb:.0f} KB"
        )
    return "\n".join(lines)


def main() -> None:
    check_repo_root()
    outputs = [make_icon(), make_feature_main(), make_feature_alt_emblem(), make_feature_alt_opaque()]
    print(verify(outputs))


if __name__ == "__main__":
    main()
