"""Reusable builder for Excalidraw Slides (.slides.json) decks."""

from __future__ import annotations

import json
import zlib
from pathlib import Path
from typing import Any

ASPECTS: dict[str, tuple[int, int]] = {
    "16:9": (1280, 720),
    "16:10": (1152, 720),
    "4:3": (960, 720),
}

# Curated palette
NAVY = "#0d0d6b"
INK = "#1f2436"
MUTED = "#64748b"
LAV = "#8f88e5"
LAV_LIGHT = "#bcb6f2"
LAV_BG = "#f3f1ff"
TERRA = "#cc785c"
TERRA_BG = "#fdf2ee"
TEAL = "#0f766e"
TEAL_BG = "#eefaf8"
AMBER = "#b45309"
AMBER_BG = "#fef8ec"
ROSE = "#be123c"
ROSE_BG = "#fff1f2"
CARD_BG = "#f8fafc"
BORDER = "#cbd5e1"
CODE_BG = "#1e2235"
CODE_FG = "#e2e8f0"

# Excalidraw 0.18 fontFamily IDs
FONT_VIRGIL = 1
FONT_HELVETICA = 2
FONT_MONO = 3   # Cascadia
FONT_HAND = 5   # Excalifont
FONT_SANS = 6   # Nunito


def _stable_seed(key: str) -> int:
    return zlib.crc32(key.encode("utf-8")) & 0x7FFFFFFF


def estimate_text_width(content: str, size: float, font: int) -> float:
    """Conservative rendered width estimate supporting Latin and CJK."""
    latin_factor = 0.64 if font == FONT_MONO else (0.58 if font == FONT_HAND else 0.55)
    max_w = float(size)
    for line in content.split("\n"):
        w = 0.0
        for ch in line:
            w += size * (1.05 if ord(ch) > 0x2E7F else latin_factor)
        if w > max_w:
            max_w = w
    return round(max_w, 1)


class SlideBuilder:
    def __init__(
        self,
        slide_id: str,
        bg: str = "#ffffff",
        notes: str = "",
        aspect: str = "16:9",
    ) -> None:
        if aspect not in ASPECTS:
            raise ValueError(f"Unsupported aspect {aspect!r}; expected one of {list(ASPECTS)}")
        self.id = slide_id
        self.bg = bg
        self.notes = notes
        self.page_w, self.page_h = ASPECTS[aspect]
        self.els: list[dict[str, Any]] = []
        self._n = 0

    def _next_index(self) -> str:
        self._n += 1
        return f"a{self._n:03d}"

    def _base(self, typ: str, x: float, y: float, w: float, h: float, **kw: Any) -> dict[str, Any]:
        eid = f"{self.id}_{self._n + 1}"
        el: dict[str, Any] = {
            "id": eid,
            "type": typ,
            "x": round(x, 1),
            "y": round(y, 1),
            "width": round(w, 1),
            "height": round(h, 1),
            "angle": 0,
            "strokeColor": INK,
            "backgroundColor": "transparent",
            "fillStyle": "solid",
            "strokeWidth": 2,
            "strokeStyle": "solid",
            "roughness": 1,
            "opacity": 100,
            "groupIds": [],
            "frameId": None,
            "roundness": None,
            "seed": _stable_seed(eid),
            "version": 1,
            "versionNonce": _stable_seed(eid + "_v"),
            "isDeleted": False,
            "boundElements": None,
            "updated": 1,
            "link": None,
            "locked": False,
            "index": self._next_index(),
        }
        el.update(kw)
        self.els.append(el)
        return el

    def rect(
        self,
        x: float,
        y: float,
        w: float,
        h: float,
        stroke: str = BORDER,
        fill: str = "transparent",
        sw: float = 2,
        rough: int = 1,
        rounded: bool = True,
        style: str = "solid",
        opacity: int = 100,
    ) -> dict[str, Any]:
        return self._base(
            "rectangle", x, y, w, h,
            strokeColor=stroke,
            backgroundColor=fill,
            strokeWidth=sw,
            roughness=rough,
            strokeStyle=style,
            opacity=opacity,
            roundness={"type": 3} if rounded else None,
        )

    def ellipse(
        self,
        x: float,
        y: float,
        w: float,
        h: float,
        stroke: str = LAV,
        fill: str = "transparent",
        sw: float = 2,
        rough: int = 1,
        opacity: int = 100,
    ) -> dict[str, Any]:
        return self._base(
            "ellipse", x, y, w, h,
            strokeColor=stroke,
            backgroundColor=fill,
            strokeWidth=sw,
            roughness=rough,
            opacity=opacity,
        )

    def text(
        self,
        x: float,
        y: float,
        content: str,
        size: float = 20,
        color: str = INK,
        font: int = FONT_SANS,
        align: str = "left",
        angle: float = 0,
        lh: float = 1.28,
        w: float | None = None,
    ) -> dict[str, Any]:
        lines = content.split("\n")
        est_w = w if w is not None else estimate_text_width(content, size, font)
        est_h = len(lines) * size * lh
        return self._base(
            "text", x, y, est_w, est_h,
            angle=angle,
            strokeColor=color,
            text=content,
            originalText=content,
            fontSize=size,
            fontFamily=font,
            textAlign=align,
            verticalAlign="top",
            containerId=None,
            autoResize=True,
            lineHeight=lh,
        )

    def line(
        self,
        x: float,
        y: float,
        points: list[list[float]],
        stroke: str = LAV,
        sw: float = 3,
        rough: int = 1,
        opacity: int = 100,
        curved: bool = True,
        style: str = "solid",
    ) -> dict[str, Any]:
        xs = [p[0] for p in points]
        ys = [p[1] for p in points]
        return self._base(
            "line", x, y, max(xs) - min(xs), max(ys) - min(ys),
            strokeColor=stroke,
            strokeWidth=sw,
            roughness=rough,
            opacity=opacity,
            strokeStyle=style,
            points=points,
            lastCommittedPoint=None,
            startBinding=None,
            endBinding=None,
            startArrowhead=None,
            endArrowhead=None,
            roundness={"type": 2} if curved else None,
        )

    def arrow(
        self,
        x1: float,
        y1: float,
        x2: float,
        y2: float,
        stroke: str = LAV,
        sw: float = 2.5,
        rough: int = 1,
        style: str = "solid",
    ) -> dict[str, Any]:
        dx, dy = x2 - x1, y2 - y1
        return self._base(
            "arrow", x1, y1, abs(dx), abs(dy),
            strokeColor=stroke,
            strokeWidth=sw,
            roughness=rough,
            strokeStyle=style,
            points=[[0, 0], [round(dx, 1), round(dy, 1)]],
            lastCommittedPoint=None,
            startBinding=None,
            endBinding=None,
            startArrowhead=None,
            endArrowhead="arrow",
            roundness={"type": 2},
        )

    def double_underline(
        self, x: float, y: float, w: float, c1: str = LAV, c2: str = LAV_LIGHT
    ) -> None:
        self.line(x, y, [[0, 3], [round(w * 0.46, 1), -3], [round(w, 1), -1]], stroke=c1, sw=4, rough=1, opacity=95)
        self.line(
            x + w * 0.08,
            y + 8,
            [[0, 2], [round(w * 0.42, 1), -2], [round(w * 0.84, 1), 0]],
            stroke=c2,
            sw=2,
            rough=1,
            opacity=85,
        )

    def pill(
        self,
        x: float,
        y: float,
        label: str,
        stroke: str = LAV,
        fill: str = LAV_BG,
        size: float = 14,
        font: int = FONT_MONO,
    ) -> float:
        pw = max(90.0, estimate_text_width(label, size, font) + 28)
        ph = size + 14
        self.rect(x, y, pw, ph, stroke=stroke, fill=fill, sw=1.5, rough=0, rounded=True)
        self.text(x + 14, y + 5, label, size=size, color=stroke, font=font)
        return pw

    def header(self, chapter: str, title: str, page_num: int, total: int) -> None:
        self.pill(64, 34, chapter, stroke=LAV, fill=LAV_BG, size=13, font=FONT_MONO)
        self.text(64, 72, title, size=40, color=NAVY, font=FONT_HAND, angle=-0.008)
        ul_w = min(self.page_w - 160, max(240, estimate_text_width(title, 40, FONT_HAND)))
        self.double_underline(62, 126, ul_w)
        self.text(
            self.page_w - 110,
            self.page_h - 38,
            f"{page_num} / {total}",
            size=14,
            color=MUTED,
            font=FONT_MONO,
            align="right",
            w=54,
        )

    def build(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "background": self.bg,
            "elements": self.els,
            "files": {},
            "notes": self.notes,
        }


class DeckBuilder:
    def __init__(self, title: str, aspect: str = "16:9") -> None:
        if aspect not in ASPECTS:
            raise ValueError(f"Unsupported aspect {aspect!r}; expected one of {list(ASPECTS)}")
        self.title = title
        self.aspect = aspect
        self.slides: list[dict[str, Any]] = []

    def add(self, slide: SlideBuilder | dict[str, Any]) -> None:
        self.slides.append(slide.build() if isinstance(slide, SlideBuilder) else slide)

    def to_dict(self) -> dict[str, Any]:
        return {
            "type": "excalidraw-html-deck",
            "version": 1,
            "title": self.title,
            "aspect": self.aspect,
            "slides": self.slides,
        }

    def save(self, path: str | Path) -> Path:
        out = Path(path)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(self.to_dict(), ensure_ascii=False, indent=2), encoding="utf-8")
        return out

    def save_html(self, path: str | Path) -> Path:
        from export_html import build_present_html

        out = Path(path)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(build_present_html(self.to_dict()), encoding="utf-8")
        return out
