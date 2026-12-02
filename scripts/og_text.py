"""Text drawing for the share images, including right-to-left Arabic.

Pillow without libraqm cannot shape Arabic, so this module does the minimum itself:
- picks each letter's contextual form (isolated, final, initial, medial) from Unicode's
  Arabic Presentation Forms-B block, including the lam-alef ligatures;
- orders words right to left, keeping runs of Latin words and numbers left to right;
- draws Arabic characters with IBM Plex Sans Arabic and everything else with Space Grotesk.

It covers the short headlines and labels on the share images, not general bidi text.
"""

from __future__ import annotations

import re
from functools import lru_cache
from pathlib import Path

from PIL import ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
LATIN_FONTS = ROOT / "public" / "fonts"
# Arabic subset of IBM Plex Sans Arabic (SIL Open Font License), the face the site loads for Arabic pages.
ARABIC_FONTS = Path(__file__).resolve().parent / "fonts"

# (code point, number of presentation forms) in the order of U+FE80..U+FEF4.
# 1 = non-joining, 2 = joins only to the previous letter, 4 = joins on both sides.
_LETTERS = [
    (0x621, 1), (0x622, 2), (0x623, 2), (0x624, 2), (0x625, 2), (0x626, 4), (0x627, 2), (0x628, 4),
    (0x629, 2), (0x62A, 4), (0x62B, 4), (0x62C, 4), (0x62D, 4), (0x62E, 4), (0x62F, 2), (0x630, 2),
    (0x631, 2), (0x632, 2), (0x633, 4), (0x634, 4), (0x635, 4), (0x636, 4), (0x637, 4), (0x638, 4),
    (0x639, 4), (0x63A, 4), (0x641, 4), (0x642, 4), (0x643, 4), (0x644, 4), (0x645, 4), (0x646, 4),
    (0x647, 4), (0x648, 2), (0x649, 2), (0x64A, 4),
]
FORMS: dict[str, list[str]] = {}
_next = 0xFE80
for _code, _count in _LETTERS:
    FORMS[chr(_code)] = [chr(_next + i) for i in range(_count)]
    _next += _count
assert _next == 0xFEF5, "presentation form table is misaligned"

LAM = "ل"
# Alef variant -> (isolated, final) lam-alef ligature.
LAM_ALEF = {
    "آ": ("ﻵ", "ﻶ"),
    "أ": ("ﻷ", "ﻸ"),
    "إ": ("ﻹ", "ﻺ"),
    "ا": ("ﻻ", "ﻼ"),
}
TATWEEL = "ـ"
# Short vowels and shadda: Pillow cannot position them, so they are dropped (as in most signage).
MARKS = re.compile("[ً-ٰٟ]")
ARABIC_CHAR = re.compile("[؀-ۿﭐ-﷿ﹰ-﻿]")
LTR_CHAR = re.compile("[A-Za-z0-9À-ɏ]")
MIRROR = str.maketrans("()[]{}<>", ")(][}{><")


def _dual(char: str) -> bool:
    return char == TATWEEL or len(FORMS.get(char, ())) == 4


def _joins(char: str) -> bool:
    return char == TATWEEL or len(FORMS.get(char, ())) >= 2


def shape(word: str) -> str:
    """Contextual forms for one word, still in logical order."""
    chars = list(MARKS.sub("", word))
    out: list[str] = []
    i = 0
    while i < len(chars):
        char = chars[i]
        prev = chars[i - 1] if i > 0 else ""
        joins_prev = bool(prev) and _dual(prev) and _joins(char)
        if char == LAM and i + 1 < len(chars) and chars[i + 1] in LAM_ALEF:
            isolated, final = LAM_ALEF[chars[i + 1]]
            out.append(final if joins_prev else isolated)
            i += 2
            continue
        forms = FORMS.get(char)
        if not forms or len(forms) == 1:
            out.append(char)
            i += 1
            continue
        nxt = chars[i + 1] if i + 1 < len(chars) else ""
        joins_next = len(forms) == 4 and bool(nxt) and _joins(nxt)
        if joins_prev and joins_next:
            out.append(forms[3])
        elif joins_prev:
            out.append(forms[1])
        elif joins_next:
            out.append(forms[2])
        else:
            out.append(forms[0])
        i += 1
    return "".join(out)


def _visual_word(word: str) -> str:
    """One right-to-left word in visual order: Arabic reversed, embedded numbers kept left to right."""
    shaped = shape(word)
    segments = re.findall(r"[؀-ۿﭐ-﷿ﹰ-﻿]+|[^؀-ۿﭐ-﷿ﹰ-﻿]+", shaped)
    parts = []
    for segment in reversed(segments):
        if ARABIC_CHAR.match(segment):
            parts.append(segment[::-1])
        elif LTR_CHAR.search(segment):
            parts.append(segment)
        else:
            parts.append(segment[::-1].translate(MIRROR))
    return "".join(parts)


def visual(text: str, rtl: bool) -> str:
    """A single line in the order it is drawn, left to right."""
    if not rtl:
        return text
    words = text.split(" ")
    kinds = ["R" if ARABIC_CHAR.search(w) else "L" if LTR_CHAR.search(w) else "N" for w in words]
    # A neutral word (such as "·" or "+") between two left-to-right words joins them; otherwise it is right to left.
    for i, kind in enumerate(kinds):
        if kind == "N":
            before = next((k for k in reversed(kinds[:i]) if k != "N"), "R")
            after = next((k for k in kinds[i + 1 :] if k != "N"), "R")
            kinds[i] = "L" if before == after == "L" else "R"
    runs: list[str] = []
    i = 0
    while i < len(words):
        if kinds[i] == "L":
            j = i
            while j < len(words) and kinds[j] == "L":
                j += 1
            runs.append(" ".join(words[i:j]))
            i = j
        else:
            runs.append(_visual_word(words[i]))
            i += 1
    return " ".join(reversed(runs))


@lru_cache(maxsize=None)
def latin_font(weight: int, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(LATIN_FONTS / f"space-grotesk-{weight}.ttf"), size)


@lru_cache(maxsize=None)
def arabic_font(weight: int, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(ARABIC_FONTS / f"ibm-plex-sans-arabic-{weight}.woff2"), size)


def _runs(line: str, weight: int, size: int) -> list[tuple[str, ImageFont.FreeTypeFont]]:
    runs: list[tuple[str, ImageFont.FreeTypeFont]] = []
    for chunk in re.findall(r"[؀-ۿﭐ-﷿ﹰ-﻿]+|[^؀-ۿﭐ-﷿ﹰ-﻿]+", line):
        face = arabic_font(weight, size) if ARABIC_CHAR.match(chunk) else latin_font(weight, size)
        runs.append((chunk, face))
    return runs


class Text:
    """Measures and draws text for one locale."""

    def __init__(self, rtl: bool):
        self.rtl = rtl

    def width(self, text: str, weight: int, size: int) -> float:
        return sum(face.getlength(chunk) for chunk, face in _runs(visual(text, self.rtl), weight, size))

    def wrap(self, text: str, weight: int, size: int, width: int) -> list[str]:
        lines: list[str] = []
        current = ""
        for word in text.split():
            candidate = f"{current} {word}".strip()
            if self.width(candidate, weight, size) <= width or not current:
                current = candidate
            else:
                lines.append(current)
                current = word
        if current:
            lines.append(current)
        return lines

    def draw(
        self,
        draw: ImageDraw.ImageDraw,
        xy: tuple[float, float],
        text: str,
        weight: int,
        size: int,
        fill,
        *,
        align_end: float | None = None,
    ) -> float:
        """Draws one line with its top at y. Left-aligned at x, or right-aligned at `align_end`. Returns its width."""
        x, y = xy
        width = self.width(text, weight, size)
        if align_end is not None:
            x = align_end - width
        baseline = y + latin_font(weight, size).getmetrics()[0]
        for chunk, face in _runs(visual(text, self.rtl), weight, size):
            draw.text((x, baseline), chunk, font=face, fill=fill, anchor="ls")
            x += face.getlength(chunk)
        return width
