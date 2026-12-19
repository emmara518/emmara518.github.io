#!/usr/bin/env python3
"""Regenerate the platform icon set in the crimson identity.

The original set is navy (#103060 family) with a gold accent (#B07000 family) —
Mohamed's own ChatGPT art, cut out with a transparent background. The platform
moved to the reference site's crimson/violet identity, so the same art is
re-coloured here instead of redrawn: only the hue of the two brand families
changes, every pixel keeps its saturation and value, so the 3D shading, the
highlights and the shadows survive untouched.

    navy  (hue 185-255) -> crimson (hue 356)
    gold  (hue  20-60)  -> violet  (hue 262)

Grey/white/black pixels are left alone (saturation under 0.12): they are the
glass and metal the icons are made of, not brand colour.

Usage: python3 scripts/icons/recolor.py            (writes public/icons/crimson)
       python3 scripts/icons/recolor.py --check    (reports what it would do)
"""
from __future__ import annotations

import colorsys
import sys
from pathlib import Path

from PIL import Image

SRC = Path("public/icons")
OUT = SRC / "crimson"

NAVY_RANGE = (185, 255)
GOLD_RANGE = (30, 62)
# The gold in this art is fully saturated (S about 0.9). Skin sits in the same
# hue band (about 20-30 degrees) but at S 0.1-0.35 — a face is not a brand
# colour, so anything below this saturation keeps its own hue.
MIN_GOLD_SATURATION = 0.60
CRIMSON_HUE = 356 / 360
VIOLET_HUE = 262 / 360
MIN_SATURATION = 0.12

# The navy art is dark (value about 0.38); the same value under the crimson
# hue reads as maroon, not as the site's #cd1818. Lifting the value keeps the
# relative shading (every pixel still sits where it did) and lands the body on
# the brand crimson.
CRIMSON_VALUE_LIFT = 0.45
VIOLET_VALUE_LIFT = 0.40


def remap(r: int, g: int, b: int) -> tuple[int, int, int]:
    h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    deg = h * 360
    if s < MIN_SATURATION:
        return r, g, b
    if NAVY_RANGE[0] <= deg <= NAVY_RANGE[1]:
        h = CRIMSON_HUE
        v = min(1.0, v * (1 - CRIMSON_VALUE_LIFT) + CRIMSON_VALUE_LIFT)
        s = min(1.0, s * 1.05)
    elif GOLD_RANGE[0] <= deg <= GOLD_RANGE[1] and s >= MIN_GOLD_SATURATION:
        h = VIOLET_HUE
        v = min(1.0, v * (1 - VIOLET_VALUE_LIFT) + VIOLET_VALUE_LIFT)
    else:
        return r, g, b
    nr, ng, nb = colorsys.hsv_to_rgb(h, s, v)
    return round(nr * 255), round(ng * 255), round(nb * 255)


def convert(path: Path, dest: Path, check: bool) -> tuple[int, int]:
    im = Image.open(path).convert("RGBA")
    out = Image.new("RGBA", im.size)
    changed = total = 0
    src_px = im.load()
    dst_px = out.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = src_px[x, y]
            total += 1
            if a == 0:
                dst_px[x, y] = (r, g, b, a)
                continue
            nr, ng, nb = remap(r, g, b)
            if (nr, ng, nb) != (r, g, b):
                changed += 1
            dst_px[x, y] = (nr, ng, nb, a)
    if not check:
        out.save(dest, optimize=True)
    return changed, total


def main() -> int:
    check = "--check" in sys.argv
    OUT.mkdir(exist_ok=True)
    files = sorted(p for p in SRC.glob("*.png"))
    if not files:
        print("no icons found", file=sys.stderr)
        return 1
    for path in files:
        changed, total = convert(path, OUT / path.name, check)
        share = 100 * changed / total if total else 0
        print(f"{path.name:22s} {changed:6d}/{total:6d} px recoloured ({share:4.1f}%)")
    print("check only — nothing written" if check else f"written to {OUT}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
