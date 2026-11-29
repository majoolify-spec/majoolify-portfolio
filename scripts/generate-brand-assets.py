"""Generate Majoolify favicons, app icons and Open Graph share images.

Run from the repository root after changing brand colours, the hero copy or a case study:

    python scripts/generate-brand-assets.py

Requires Pillow (`pip install pillow`). Outputs:
  app/favicon.ico, app/icon.svg, app/apple-icon.png
  public/brand/majoolify-mark.svg (the full logo mark, for press kits and decks)
  public/icons/icon-192.png, icon-512.png, icon-maskable-512.png
  public/og/home-<locale>.jpg and public/og/<slug>-<locale>.jpg
  lib/og-images.generated.ts (the list of share images the site may reference)
"""

from __future__ import annotations

import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
CONTENT = ROOT / "content"
FONTS = PUBLIC / "fonts"
LOCALES = ("en", "fr")

PAPER = (243, 241, 236)
SURFACE = (251, 250, 247)
INK = (20, 20, 20)
MUTED = (92, 90, 85)
ACCENT = (229, 72, 28)
BORDER = (214, 211, 204)

WINDOW = (255, 255, 255)
DOT = (92, 90, 85)
BAR = (201, 196, 184)

# The "product window" mark on a 100x100 grid: an ink browser frame with an M and a vermilion button.
# components/brand-mark.tsx draws the same "full" geometry for the site header; keep them in sync.
TILE_RADIUS = 20
CONTENT_AREA = (8, 26, 92, 92)
CONTENT_RADIUS = 12
MARKS = {
    # App icons, share images and the header: the M with interface lines and a "ship" button.
    "full": {
        "dots": [(18, 14, 5, ACCENT), (32, 14, 5, DOT), (46, 14, 5, DOT)],
        "m": [
            (18, 80), (18, 38), (27, 38), (36, 50), (45, 38), (54, 38),
            (54, 80), (45, 80), (45, 54), (36, 66), (27, 54), (27, 80),
        ],
        "bars": [((62, 40, 84, 45), INK), ((62, 50, 78, 55), BAR), ((62, 60, 81, 65), BAR)],
        "button": (62, 70, 84, 80, 5),
    },
    # Favicons (16-48 px): thin interface lines would blur, so keep a bolder M and the button.
    "small": {
        "dots": [(18, 14, 6, ACCENT)],
        "m": [
            (16, 82), (16, 38), (28, 38), (38, 52), (48, 38), (60, 38),
            (60, 82), (48, 82), (48, 58), (38, 72), (28, 58), (28, 82),
        ],
        "bars": [],
        "button": (68, 64, 84, 82, 4),
    },
}

OG_SIZE = (1200, 630)


def font(weight: int, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(FONTS / f"space-grotesk-{weight}.ttf"), size)


# ---------------------------------------------------------------- icons


def draw_mark(size: int, *, rounded: bool, scale: float = 1.0, variant: str = "full") -> Image.Image:
    """Render the mark at `size` px, supersampled for clean edges.

    `scale` shrinks the window contents towards the centre (for maskable and iOS icons), which
    leaves a wider ink frame while the tile itself stays full size.
    """
    mark = MARKS[variant]
    ss = 8
    big = size * ss
    image = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    unit = big / 100
    if rounded:
        draw.rounded_rectangle((0, 0, big - 1, big - 1), radius=TILE_RADIUS * unit, fill=INK)
    else:
        draw.rectangle((0, 0, big, big), fill=INK)

    offset = (100 - 100 * scale) / 2

    def point(x: float, y: float) -> tuple[float, float]:
        return ((offset + x * scale) * unit, (offset + y * scale) * unit)

    def box(x0: float, y0: float, x1: float, y1: float) -> tuple[float, float, float, float]:
        return (*point(x0, y0), *point(x1, y1))

    draw.rounded_rectangle(box(*CONTENT_AREA), radius=CONTENT_RADIUS * scale * unit, fill=WINDOW)
    for cx, cy, r, colour in mark["dots"]:
        draw.ellipse(box(cx - r, cy - r, cx + r, cy + r), fill=colour)
    draw.polygon([point(x, y) for x, y in mark["m"]], fill=INK)
    for rect, colour in mark["bars"]:
        height = rect[3] - rect[1]
        draw.rounded_rectangle(box(*rect), radius=height / 2 * scale * unit, fill=colour)
    *button, radius = mark["button"]
    draw.rounded_rectangle(box(*button), radius=radius * scale * unit, fill=ACCENT)
    return image.resize((size, size), Image.LANCZOS)


def mark_svg(variant: str) -> str:
    mark = MARKS[variant]
    hexa = lambda rgb: "#%02x%02x%02x" % rgb  # noqa: E731
    x0, y0, x1, y1 = CONTENT_AREA
    parts = [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">',
        f'<rect width="100" height="100" rx="{TILE_RADIUS}" fill="{hexa(INK)}"/>',
        f'<rect x="{x0}" y="{y0}" width="{x1 - x0}" height="{y1 - y0}" rx="{CONTENT_RADIUS}" fill="{hexa(WINDOW)}"/>',
    ]
    for cx, cy, r, colour in mark["dots"]:
        parts.append(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{hexa(colour)}"/>')
    points = " ".join(f"{x},{y}" for x, y in mark["m"])
    parts.append(f'<polygon points="{points}" fill="{hexa(INK)}"/>')
    for (bx0, by0, bx1, by1), colour in mark["bars"]:
        h = by1 - by0
        parts.append(
            f'<rect x="{bx0}" y="{by0}" width="{bx1 - bx0}" height="{h}" rx="{h / 2:g}" fill="{hexa(colour)}"/>'
        )
    bx0, by0, bx1, by1, radius = mark["button"]
    parts.append(
        f'<rect x="{bx0}" y="{by0}" width="{bx1 - bx0}" height="{by1 - by0}" rx="{radius}" fill="{hexa(ACCENT)}"/>'
    )
    parts.append("</svg>\n")
    return "".join(parts)


def write_icons() -> None:
    # Browsers use icon.svg for tabs, so it gets the bold small-size variant.
    (ROOT / "app" / "icon.svg").write_text(mark_svg("small"), encoding="utf8")
    (PUBLIC / "brand").mkdir(exist_ok=True)
    (PUBLIC / "brand" / "majoolify-mark.svg").write_text(mark_svg("full"), encoding="utf8")

    ico_sizes = [16, 32, 48]
    draw_mark(256, rounded=True, variant="small").save(
        ROOT / "app" / "favicon.ico", sizes=[(s, s) for s in ico_sizes]
    )

    # iOS applies its own mask, so the apple icon is a full-bleed square.
    draw_mark(180, rounded=False, scale=0.9).convert("RGB").save(ROOT / "app" / "apple-icon.png")

    icons = PUBLIC / "icons"
    icons.mkdir(exist_ok=True)
    draw_mark(192, rounded=True).save(icons / "icon-192.png")
    draw_mark(512, rounded=True).save(icons / "icon-512.png")
    # Maskable icons keep the window contents inside the central 80% safe zone.
    draw_mark(512, rounded=False, scale=0.76).convert("RGB").save(icons / "icon-maskable-512.png")


# ---------------------------------------------------------------- OG helpers


def canvas() -> Image.Image:
    image = Image.new("RGB", OG_SIZE, PAPER)
    draw = ImageDraw.Draw(image)
    for y in range(11, OG_SIZE[1], 22):
        fade = max(0.0, 1 - y / (OG_SIZE[1] * 0.75))
        if fade <= 0:
            break
        tone = tuple(int(PAPER[i] - (PAPER[i] - 200) * 0.25 * fade) for i in range(3))
        for x in range(11, OG_SIZE[0], 22):
            draw.point((x, y), fill=tone)
    return image


def wrap(text: str, typeface: ImageFont.FreeTypeFont, width: int) -> list[str]:
    lines: list[str] = []
    current = ""
    for word in text.split():
        candidate = f"{current} {word}".strip()
        if typeface.getlength(candidate) <= width or not current:
            current = candidate
        else:
            lines.append(current)
            current = word
    if current:
        lines.append(current)
    return lines


def rounded(image: Image.Image, radius: int) -> Image.Image:
    mask = Image.new("L", image.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, image.width - 1, image.height - 1), radius=radius, fill=255)
    framed = image.convert("RGBA")
    framed.putalpha(mask)
    border = ImageDraw.Draw(framed)
    border.rounded_rectangle(
        (0, 0, image.width - 1, image.height - 1), radius=radius, outline=(*BORDER, 255), width=2
    )
    return framed


def paste_with_shadow(base: Image.Image, card: Image.Image, xy: tuple[int, int]) -> None:
    pad = 110
    shadow = Image.new("RGBA", (card.width + pad * 2, card.height + pad * 2), (0, 0, 0, 0))
    alpha = card.split()[-1].point(lambda a: 60 if a else 0)
    shadow.paste((20, 20, 20, 255), (pad, pad + 24), alpha)
    shadow = shadow.filter(ImageFilter.GaussianBlur(28))
    base.paste(shadow, (xy[0] - pad, xy[1] - pad), shadow)
    base.paste(card, xy, card)


def cover(image: Image.Image, size: tuple[int, int]) -> Image.Image:
    """Scale to fill `size`, cropping from the top so headers stay visible."""
    target_w, target_h = size
    ratio = max(target_w / image.width, target_h / image.height)
    resized = image.resize((round(image.width * ratio), round(image.height * ratio)), Image.LANCZOS)
    left = (resized.width - target_w) // 2
    return resized.crop((left, 0, left + target_w, target_h))


def brand_row(image: Image.Image, xy: tuple[int, int]) -> None:
    x, y = xy
    mark = draw_mark(52, rounded=True)
    image.paste(mark, (x, y), mark)
    draw = ImageDraw.Draw(image)
    draw.text((x + 68, y + 2), "Majoolify", font=font(700, 26), fill=INK)
    draw.text((x + 68, y + 32), "majoolify.com", font=font(400, 18), fill=MUTED)


def load_raster(public_path: str) -> Image.Image | None:
    path = PUBLIC / public_path.lstrip("/")
    if path.suffix.lower() == ".svg" or not path.exists():
        return None
    return Image.open(path).convert("RGB")


# ---------------------------------------------------------------- OG images

HOME_COPY = {
    "en": {"tagline": "Web apps · Chrome extensions · Mobile apps", "kicker": "Independent product studio · Tunis"},
    "fr": {"tagline": "Applications web · Extensions Chrome · Apps mobiles", "kicker": "Studio produit indépendant · Tunis"},
}
CASE_LABEL = {"en": "Case study", "fr": "Étude de cas"}


def localize(value, locale: str) -> str:
    return value if isinstance(value, str) else value[locale]


def write_home_og(locale: str, shipped: list[dict]) -> None:
    home = json.loads((CONTENT / "locales" / locale / "home.json").read_text(encoding="utf8"))
    image = canvas()

    # Screenshot collage on the right.
    placements = [((450, 281), (668, 58), -3), ((430, 269), (722, 196), 2.5), ((410, 256), (650, 330), -1)]
    for study, (size, xy, angle) in zip(shipped[:3], placements):
        shot = load_raster(study["previewMedia"][0]["src"])
        if shot is None:
            continue
        card = rounded(cover(shot, size), 18).rotate(angle, resample=Image.BICUBIC, expand=True)
        paste_with_shadow(image, card, xy)

    draw = ImageDraw.Draw(image)
    brand_row(image, (64, 56))
    draw.rectangle((64, 156, 72, 164), fill=ACCENT)
    draw.text((82, 150), HOME_COPY[locale]["kicker"].upper(), font=font(500, 17), fill=MUTED)

    headline = font(700, 64)
    lines = wrap(home["hero"]["title"], headline, 560)
    y = 192
    for index, line in enumerate(lines):
        if index == len(lines) - 1:
            *lead, last = line.split(" ")
            lead_text = " ".join(lead)
            x = 64
            if lead_text:
                draw.text((x, y), lead_text + " ", font=headline, fill=INK)
                x += headline.getlength(lead_text + " ")
            draw.text((x, y), last, font=headline, fill=ACCENT)
        else:
            draw.text((64, y), line, font=headline, fill=INK)
        y += 68

    draw.line((64, 540, 600, 540), fill=INK, width=2)
    draw.text((64, 558), HOME_COPY[locale]["tagline"], font=font(500, 22), fill=INK)

    out = PUBLIC / "og" / f"home-{locale}.jpg"
    image.save(out, "JPEG", quality=88, optimize=True, progressive=True)


def write_case_study_og(study: dict, locale: str) -> bool:
    shot = load_raster(study["previewMedia"][0]["src"])
    if shot is None:
        return False

    image = canvas()
    card = rounded(cover(shot, (600, 420)), 20)
    paste_with_shadow(image, card, (560, 105))

    draw = ImageDraw.Draw(image)
    brand_row(image, (64, 56))

    y = 170
    icon_path = study.get("icon")
    if icon_path:
        icon = Image.open(PUBLIC / icon_path.lstrip("/")).convert("RGBA").resize((64, 64), Image.LANCZOS)
        image.paste(rounded(icon, 14), (64, y), rounded(icon, 14))
        y += 84

    draw.rectangle((64, y + 6, 72, y + 14), fill=ACCENT)
    label = f"{CASE_LABEL[locale]} · {localize(study['clientLabel'], locale)}".upper()
    draw.text((82, y), label, font=font(500, 16), fill=MUTED)
    y += 34

    title_font = font(700, 76 if len(study["title"][locale]) <= 14 else 56)
    for line in wrap(study["title"][locale], title_font, 470):
        draw.text((64, y), line, font=title_font, fill=INK)
        y += title_font.size + 4

    summary = study["summary"][locale].split(". ")[0].rstrip(".") + "."
    body = font(400, 23)
    lines = wrap(summary, body, 450)[:4]
    y += 22
    for line in lines:
        draw.text((64, y), line, font=body, fill=MUTED)
        y += 34

    out = PUBLIC / "og" / f"{study['slug']}-{locale}.jpg"
    image.save(out, "JPEG", quality=88, optimize=True, progressive=True)
    return True


def main() -> None:
    write_icons()

    (PUBLIC / "og").mkdir(exist_ok=True)
    studies = []
    for meta_path in sorted((CONTENT / "case-studies").glob("*/meta.json")):
        meta = json.loads(meta_path.read_text(encoding="utf8"))
        if meta["status"] != "draft":
            studies.append(meta)
    shipped = sorted(
        (s for s in studies if s["featured"] and s.get("publicLinks", {}).get("liveUrl")),
        key=lambda s: s.get("order", 99),
    )

    written: list[str] = []
    for locale in LOCALES:
        write_home_og(locale, shipped)
        written.append(f"/og/home-{locale}.jpg")
        for study in studies:
            if write_case_study_og(study, locale):
                written.append(f"/og/{study['slug']}-{locale}.jpg")
            else:
                print(f"skipped {study['slug']} ({locale}): preview is not a raster image")

    # The site reads this list instead of checking the filesystem at request time.
    lines = [
        "// Generated by scripts/generate-brand-assets.py. Do not edit by hand.",
        "export const generatedOgImages = [",
        *(f'  "{path}",' for path in sorted(written)),
        "] as const;",
        "",
    ]
    (ROOT / "lib" / "og-images.generated.ts").write_text("\n".join(lines), encoding="utf8")

    print("Brand assets written.")


if __name__ == "__main__":
    main()
