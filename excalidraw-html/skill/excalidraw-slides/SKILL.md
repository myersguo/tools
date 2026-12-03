---
name: excalidraw-slides
description: Generate polished, hand-drawn multi-slide presentations as standalone single-page Present HTML files (CDN-powered Excalidraw rendering, ready to open in any browser) and editable .slides.json decks for Excalidraw Slides (excalidraw-html). Use whenever the user asks to create an Excalidraw presentation, build Excalidraw HTML slides, turn a document/PDF/topic/README into a hand-drawn slide deck, or generate a .slides.json / HTML slideshow for excalidraw-html.
license: MIT
metadata:
  author: myersguo
  version: 1.1.0
---

# Excalidraw Slides Generator

Create concise, visually polished, hand-drawn multi-slide presentations as **standalone single-page Present HTML files** (powered by CDN-hosted `@excalidraw/excalidraw`) and `.slides.json` decks compatible with **Excalidraw Slides** (`excalidraw-html`). Every generated HTML file also embeds its full editable deck JSON (`#excalidraw-html-deck-data`), so users can open it directly in a browser to present OR re-import it into `excalidraw-html` to keep editing.

## Workflow

### Step 1: Distill Content & Plan the Deck
Before generating any elements:
1. Extract the core structure of the source material (topic, doc, PDF, or codebase).
2. Plan **5–10 focused slides** (1 core idea per slide, scannable bullets, no walls of text).
3. Assign each slide a distinct visual layout (Cover, 2-Column Comparison, 3-Card Grid, Stacked Flow, Code + Callouts, Playbook/Checklist) so consecutive slides never look monotonous.
4. Draft concise **speaker notes** (`notes`) for every slide.

### Step 2: Consult Design & Schema References
- Read `references/design-system.md` for the color palette, font pairing (`Excalifont` + `Nunito` + `Cascadia`), signature double-underline heading motif, and safe coordinate grids.
- Read `references/schema.md` if you need raw Excalidraw element fields, aspect ratios, or `fontFamily` IDs.

### Step 3: Build the Deck with `scripts/deck_builder.py`
Use the bundled `SlideBuilder` helper instead of hand-writing raw Excalidraw JSON:

```python
import sys
from pathlib import Path
sys.path.insert(0, str(Path("scripts").resolve()))

from deck_builder import DeckBuilder, SlideBuilder, NAVY, INK, LAV, LAV_BG, TEAL, TEAL_BG, FONT_HAND, FONT_SANS

deck = DeckBuilder(title="My Deck", aspect="16:9")

s1 = SlideBuilder("s1", notes="Opening remarks.")
s1.text(240, 190, "My Presentation Title", size=64, color=NAVY, font=FONT_HAND, angle=-0.014)
s1.double_underline(236, 280, 680)
deck.add(s1)

deck.save("my-deck.slides.json")
deck.save_html("my-deck.html")  # Standalone Present HTML (CDN Excalidraw + embedded editable JSON)
```

Or convert any existing `.slides.json` to Present HTML:

```bash
python3 scripts/export_html.py my-deck.slides.json -o my-deck.html
```

### Step 4: Validate Programmatically (Required)
Run the deterministic validator before delivering the files:

```bash
python3 scripts/validate_deck.py my-deck.slides.json
```

Fix any reported errors or warnings:
- **Page bounds**: All visible content must stay inside `0..1280` × `0..720` (for `16:9`) with at least `40px` margin. Anything outside is clipped on HTML/PDF export.
- **No text overflow**: Standalone Excalidraw `text` elements do NOT auto-wrap. Insert explicit `\n` line breaks and keep text width comfortably inside its card (`card_width - 40px`).
- **Unique IDs**: Every slide and element must have a unique `id`.

### Step 5: Deliver
- Deliver the standalone Present HTML (`<kebab-case-name>.html`) — users can open it directly in a browser (with internet access for CDN) to present (`←/→`, `G` overview, `N` notes, `F` fullscreen, `P` print/PDF), or import that exact `.html` file back into `excalidraw-html` to edit visually.
- Also keep or mention `<kebab-case-name>.slides.json` if the user requested the raw deck file.

## Critical Rules
- **Prefer concise English labels** on canvas when the content is technical or bilingual, as `Excalifont` renders Latin characters with authentic hand-drawn strokes; keep CJK text concise with generous horizontal padding if used.
- **Keep each card clean**: max 3–5 short bullets per card, font size `14–18px` for body, `20–26px` for card headers, `38–44px` for slide titles, `60–72px` for cover titles.
- **Never emit raw unvalidated JSON** without running `scripts/validate_deck.py`.

## Troubleshooting
- **Text clipped horizontally in editor**: Increase the explicit `w=` parameter on `s.text(...)` (especially for centered `align="center"` monospace text) or reduce `size`.
- **Text spilling past card right border**: Shorten wording, insert `\n`, or reduce `size` by 1–2px, then re-run `scripts/validate_deck.py`.
- **Slide elements cut off on export**: Ensure all `x`, `y`, `x + width`, `y + height` fall strictly inside the page rectangle (`0..width`, `0..height`).
