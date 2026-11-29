"""Generate Majoolify favicons, app icons and Open Graph share images.

Run from the repository root after changing brand colours, the hero copy or a case study:

    python scripts/generate-brand-assets.py

Requires Pillow (`pip install pillow`). Outputs:
  app/favicon.ico, app/icon.svg, app/apple-icon.png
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

# The "M" mark on a 100x100 grid, shared by the SVG and every raster size.
M_POLYGON = [
    (18, 78), (18, 32), (31, 32), (44, 54), (57, 32), (70, 32),
    (70, 78), (58, 78), (58, 52), (48, 68), (40, 68), (30, 52), (30, 78),
]
ACCENT_SQUARE = (72, 14, 84, 26)
TILE_RADIUS = 22

OG_SIZE = (1200, 630)


def font(weight: int, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(FONTS / f"space-grotesk-{weight}.ttf"), size)


# ---------------------------------------------------------------- icons


def draw_mark(size: int, *, rounded: bool, scale: float = 1.0) -> Image.Image:
    """Render the mark at `size` px, supersampled for clean edges."""
    ss = 8
    big = size * ss
    image = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    if rounded:
        draw.rounded_rectangle((0, 0, big - 1, big - 1), radius=TILE_RADIUS * big / 100, fill=INK)
    else:
        draw.rectangle((0, 0, big, big), fill=INK)

    unit = big / 100
    offset = (100 - 100 * scale) / 2

    def point(x: float, y: float) -> tuple[float, float]:
        return ((offset + x * scale) * unit, (offset + y * scale) * unit)

    draw.polygon([point(x, y) for x, y in M_POLYGON], fill=(255, 255, 255))
    x0, y0, x1, y1 = ACCENT_SQUARE
    draw.rectangle((*point(x0, y0), *point(x1, y1)), fill=ACCENT)
    return image.resize((size, size), Image.LANCZOS)


def write_icons() -> None:
    path = " ".join(f"{'M' if i == 0 else 'L'}{x} {y}" for i, (x, y) in enumerate(M_POLYGON)) + " Z"
    x0, y0, x1, y1 = ACCENT_SQUARE
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
        f'<rect width="100" height="100" rx="{TILE_RADIUS}" fill="#141414"/>'
        f'<path d="{path}" fill="#ffffff"/>'
        f'<rect x="{x0}" y="{y0}" width="{x1 - x0}" height="{y1 - y0}" fill="#e5481c"/>'
        "</svg>\n"
    )
    (ROOT / "app" / "icon.svg").write_text(svg, encoding="utf8")

    ico_sizes = [16, 32, 48]
    draw_mark(256, rounded=True).save(ROOT / "app" / "favicon.ico", sizes=[(s, s) for s in ico_sizes])

    # iOS applies its own mask, so the apple icon is a full-bleed square.
    draw_mark(180, rounded=False, scale=0.86).convert("RGB").save(ROOT / "app" / "apple-icon.png")

    icons = PUBLIC / "icons"
    icons.mkdir(exist_ok=True)
    draw_mark(192, rounded=True).save(icons / "icon-192.png")
    draw_mark(512, rounded=True).save(icons / "icon-512.png")
    # Maskable icons keep the mark inside the central 80% safe zone.
    draw_mark(512, rounded=False, scale=0.72).convert("RGB").save(icons / "icon-maskable-512.png")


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
