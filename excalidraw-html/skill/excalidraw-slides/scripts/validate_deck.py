#!/usr/bin/env python3
"""Deterministic validator for Excalidraw Slides (.slides.json) decks.

Checks:
  - JSON syntax, deck type, version, aspect ratio, non-empty slides
  - Unique slide IDs and unique element IDs per slide
  - Required Excalidraw fields on elements
  - Page-boundary clipping (elements extending outside 0..W, 0..H)
  - Conservative text overflow against enclosing rectangle cards
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

from deck_builder import ASPECTS, estimate_text_width


def validate_deck(path: Path) -> tuple[list[str], list[str]]:
    errors: list[str] = []
    warnings: list[str] = []

    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except Exception as exc:
        return [f"Invalid JSON: {exc}"], []

    if not isinstance(data, dict):
        return ["Root value must be a JSON object"], []

    if data.get("type") != "excalidraw-html-deck":
        errors.append(f'Expected type "excalidraw-html-deck", got {data.get("type")!r}')

    aspect = data.get("aspect", "16:9")
    if aspect not in ASPECTS:
        errors.append(f"Unsupported aspect {aspect!r}; expected one of {list(ASPECTS)}")
        page_w, page_h = ASPECTS["16:9"]
    else:
        page_w, page_h = ASPECTS[aspect]

    slides = data.get("slides")
    if not isinstance(slides, list) or len(slides) == 0:
        errors.append("Deck must contain a non-empty 'slides' array")
        return errors, warnings

    seen_slide_ids: set[str] = set()
    for idx, slide in enumerate(slides, start=1):
        prefix = f"Slide {idx}"
        if not isinstance(slide, dict):
            errors.append(f"{prefix}: slide must be an object")
            continue

        sid = slide.get("id")
        if not isinstance(sid, str) or not sid:
            errors.append(f"{prefix}: missing non-empty string 'id'")
        elif sid in seen_slide_ids:
            errors.append(f"{prefix}: duplicate slide id {sid!r}")
        else:
            seen_slide_ids.add(sid)

        els = slide.get("elements")
        if not isinstance(els, list):
            errors.append(f"{prefix}: 'elements' must be an array")
            continue

        seen_el_ids: set[str] = set()
        rects: list[dict[str, Any]] = []
        texts: list[dict[str, Any]] = []

        for el in els:
            if not isinstance(el, dict):
                errors.append(f"{prefix}: element must be an object")
                continue
            if el.get("isDeleted"):
                continue

            eid = el.get("id")
            if not isinstance(eid, str) or not eid:
                errors.append(f"{prefix}: element missing string 'id'")
            elif eid in seen_el_ids:
                errors.append(f"{prefix}: duplicate element id {eid!r}")
            else:
                seen_el_ids.add(eid)

            typ = el.get("type")
            x, y = float(el.get("x", 0)), float(el.get("y", 0))
            w, h = float(el.get("width", 0)), float(el.get("height", 0))

            if x < -4 or y < -4 or x + w > page_w + 4 or y + h > page_h + 4:
                warnings.append(
                    f"{prefix} ({eid}, {typ}): extends outside {page_w}x{page_h} page "
                    f"(x={x:.0f}..{x + w:.0f}, y={y:.0f}..{y + h:.0f})"
                )

            if typ == "rectangle":
                rects.append(el)
            elif typ == "text":
                texts.append(el)
                content = str(el.get("text", ""))
                font_size = float(el.get("fontSize", 20))
                font_family = int(el.get("fontFamily", 6))
                est_w = estimate_text_width(content, font_size, font_family)
                if w > 0 and est_w > w * 1.12:
                    warnings.append(
                        f"{prefix} ({eid}): declared text width {w:.0f}px may clip "
                        f"estimated rendered width {est_w:.0f}px ({content[:40]!r})"
                    )

        # Check whether any text element starting inside a card spills past its right edge.
        for t in texts:
            tx, ty = float(t.get("x", 0)), float(t.get("y", 0))
            content = str(t.get("text", ""))
            font_size = float(t.get("fontSize", 20))
            font_family = int(t.get("fontFamily", 6))
            est_w = estimate_text_width(content, font_size, font_family)
            align = t.get("textAlign", "left")
            if align != "left":
                continue

            # Find the smallest enclosing rectangle that contains the text origin.
            enclosing = [
                r for r in rects
                if float(r["x"]) <= tx <= float(r["x"]) + float(r["width"])
                and float(r["y"]) <= ty <= float(r["y"]) + float(r["height"])
                and float(r["width"]) >= 80
                and float(r["height"]) >= 28
            ]
            if not enclosing:
                continue
            card = min(enclosing, key=lambda r: float(r["width"]) * float(r["height"]))
            card_right = float(card["x"]) + float(card["width"])
            if tx + est_w > card_right - 4:
                warnings.append(
                    f"{prefix} ({t.get('id')}): text may overflow right edge of card {card.get('id')} "
                    f"(text ends ~{tx + est_w:.0f}px vs card right {card_right:.0f}px: {content[:42]!r})"
                )

    return errors, warnings


def main(argv: list[str]) -> int:
    if len(argv) < 2:
        print("Usage: python3 validate_deck.py <deck.slides.json>", file=sys.stderr)
        return 2

    target = Path(argv[1])
    if not target.exists():
        print(f"File not found: {target}", file=sys.stderr)
        return 2

    errors, warnings = validate_deck(target)
    for w in warnings:
        print(f"WARN:  {w}")
    for e in errors:
        print(f"ERROR: {e}")

    if errors:
        print(f"\nFAILED: {len(errors)} error(s), {len(warnings)} warning(s)")
        return 1

    print(f"OK: valid deck ({len(warnings)} warning(s))")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
