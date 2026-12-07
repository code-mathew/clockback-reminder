"""Generates Clock-Back's icons (no third-party artwork).

The glyph: a clock face drawn as a counter-clockwise arrow ("clock back"),
with the minute hand at 12 and the hour hand at 9. White on brand teal.

Run: python scripts/make-icons.py   (needs Pillow)
"""
import math
from pathlib import Path

from PIL import Image, ImageDraw

TEAL = (15, 118, 110, 255)
WHITE = (255, 255, 255, 255)
OUT = Path(__file__).resolve().parent.parent / "assets" / "images"
SS = 4  # supersampling for smooth edges


def glyph(size: int, radius: float, stroke: float, colour=WHITE, bg=None) -> Image.Image:
    """Draws the glyph centred on a `size` square; radius/stroke are fractions of size."""
    S = size * SS
    img = Image.new("RGBA", (S, S), bg or (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    cx = cy = S / 2
    r = radius * S
    w = stroke * S

    def pt(theta_deg: float, rad: float):
        t = math.radians(theta_deg)
        return (cx + rad * math.cos(t), cy - rad * math.sin(t))  # math angles, y up

    # Ring: from 30° (≈2 o'clock) counter-clockwise to 318° (≈4 o'clock), gap on the right.
    start, end = 30.0, 318.0
    # PIL arcs run clockwise from 3 o'clock, so math angle θ is PIL angle -θ.
    ro = r + w / 2
    d.arc([cx - ro, cy - ro, cx + ro, cy + ro], start=-end % 360, end=-start % 360, fill=colour, width=int(w))
    tail = pt(start, r)  # round cap at the tail
    d.ellipse([tail[0] - w / 2, tail[1] - w / 2, tail[0] + w / 2, tail[1] + w / 2], fill=colour)

    # Arrowhead at the end, pointing along counter-clockwise travel.
    tip_theta = math.radians(end)
    tangent = (-math.sin(tip_theta), math.cos(tip_theta))  # ccw direction, math coords
    normal = (math.cos(tip_theta), math.sin(tip_theta))
    base = (cx + r * normal[0], cy - r * normal[1])
    head = w * 1.55
    tip = (base[0] + tangent[0] * head * 1.15, base[1] - tangent[1] * head * 1.15)
    left = (base[0] + normal[0] * head, base[1] - normal[1] * head)
    right = (base[0] - normal[0] * head, base[1] + normal[1] * head)
    d.polygon([tip, left, right], fill=colour)

    # Hands: minute to 12, hour to 9, rounded ends; centre dot.
    hw = w * 0.82
    for theta, length in ((90, 0.60), (180, 0.44)):
        e = pt(theta, r * length)
        d.line([(cx, cy), e], fill=colour, width=int(hw))
        d.ellipse([e[0] - hw / 2, e[1] - hw / 2, e[0] + hw / 2, e[1] + hw / 2], fill=colour)
    dot = hw * 0.85
    d.ellipse([cx - dot, cy - dot, cx + dot, cy + dot], fill=colour)

    return img.resize((size, size), Image.LANCZOS)


def save(img: Image.Image, name: str) -> None:
    path = OUT / name
    img.save(path)
    print(f"{name}: {img.size[0]}x{img.size[1]}")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    # Legacy / store icon: full-bleed teal square with the glyph.
    save(glyph(1024, radius=0.30, stroke=0.075, bg=TEAL), "icon.png")
    # Adaptive icon (Android 8+): glyph inside the 66% safe zone.
    save(glyph(1024, radius=0.235, stroke=0.06), "android-icon-foreground.png")
    save(Image.new("RGBA", (1024, 1024), TEAL), "android-icon-background.png")
    save(glyph(1024, radius=0.235, stroke=0.06), "android-icon-monochrome.png")
    # Splash: white glyph, shown on the teal splash background.
    save(glyph(1024, radius=0.40, stroke=0.10), "splash-icon.png")
    # Notification small icon: white on transparent (Android tints it).
    save(glyph(96, radius=0.36, stroke=0.12), "notification-icon.png")
    # Preview for the README.
    save(glyph(256, radius=0.30, stroke=0.075, bg=TEAL), "icon-preview.png")
