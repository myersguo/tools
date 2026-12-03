# Design System for Excalidraw Slides

## Color Palette

| Role | Stroke / Ink | Soft Card Fill | Usage |
| :--- | :---: | :---: | :--- |
| Primary Heading | `#0d0d6b` (Deep Navy) | — | Cover & slide titles, card titles |
| Body Text | `#1f2436` (Slate Ink) | — | Bullets, paragraphs |
| Muted / Caption | `#64748b` (Muted Gray) | `#f8fafc` | Subtitles, page numbers, neutral panels |
| Accent 1 (Primary) | `#8f88e5` (Lavender) | `#f3f1ff` | Signature underlines, chapter pills, skills/core cards |
| Accent 1 Light | `#bcb6f2` | — | Secondary lower underline stroke |
| Accent 2 (Warm) | `#cc785c` (Terracotta) | `#fdf2ee` | Highlights, tips, key takeaways |
| Accent 3 (Positive) | `#0f766e` (Teal) | `#eefaf8` | Best practices, "Do" cards, integrations/MCP |
| Accent 4 (Process) | `#b45309` (Amber) | `#fef8ec` | Iteration, workflow steps, API/tooling |
| Accent 5 (Caution) | `#be123c` (Rose) | `#fff1f2` | Anti-patterns, "Don't" cards, warnings |
| Code Block | `#0d0d6b` | `#1e2235` (text `#e2e8f0`) | YAML, JSON, CLI, folder trees |

## Signature Heading Motif

Every content slide uses a consistent header block (`y: 34..136`):
1. **Chapter pill** at `(64, 34)` in `Cascadia` `13px`, lavender stroke `#8f88e5` + `#f3f1ff` fill (e.g., `01 / FUNDAMENTALS`).
2. **Hand-drawn title** at `(64, 72)` in `Excalifont` `40px`, Deep Navy `#0d0d6b`, slight organic tilt `angle: -0.008`.
3. **Double curved underline** at `(62, 126)`:
   - Upper stroke: 3-point gentle arch (`strokeWidth: 4`, `#8f88e5`, `opacity: 95`, `roundness: { type: 2 }`).
   - Lower stroke: shorter, thinner arch `8px` below (`strokeWidth: 2`, `#bcb6f2`, `opacity: 85`).
4. **Page number** at bottom-right `(W - 110, H - 38)` in `Cascadia` `14px`, `#64748b`.

## Proven 16:9 (`1280×720`) Layout Grids

Content area starts at `y = 156` and ends by `y = 660` (`1152px` wide from `x = 64` to `1216`):

1. **Cover**: Subtle outer border `(52, 44, 1176×632)`, centered pill, `64–68px` title + double underline, 2-line subtitle, 3 equal bottom highlight cards (`310×132` each).
2. **2-Column Split**: Left `510–554px` (`x = 64`) + gap `32–48px` + Right `554–606px` (`x = 620–650`). Great for *Folder Tree + Stacked Flow* or *Code + Do/Don't*.
3. **2-Column Analogy (`A + B`)**: Left `510px` (`x = 64`), center `+` circle `(608, 306, 64×64)`, Right `510px` (`x = 706`), plus a 2-column comparison strip at `y = 532..660`.
4. **3-Card Row + Bottom Banner**: Three `364×340` cards (`x = 64, 458, 852`, `30px` gaps) + full-width `1152×120` summary strip at `y = 536`.
5. **5-Item Grid (3 + 2)**: Top row three `364×224` cards (`x = 64, 458, 852`), bottom row two `558×198` cards (`x = 64, 658`).
6. **Left Stack + Right Checklist / Playbook**: Left `520–540px` with 3 stacked cards + tip box; Right `574–592px` card with left color-bar rows or `✓` checklist items.

## Text Sizing Guardrails

Standalone Excalidraw text does **not** wrap automatically. Estimate rendered line width conservatively:
- `Excalifont` (`fontFamily: 5`): `chars * fontSize * 0.58`
- `Nunito` (`fontFamily: 6`): `chars * fontSize * 0.55`
- `Cascadia` (`fontFamily: 3`): `chars * fontSize * 0.64`
- CJK characters: `chars * fontSize * 1.05`

Keep every text line at least `20px` narrower than its enclosing card's inner width (`card_width - 40px`).
