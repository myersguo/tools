# Excalidraw Slides

Build **HTML slide decks** with [Excalidraw](https://excalidraw.com): every slide is its own Excalidraw board. Add as many pages as you like, present them in the browser, and import / export decks. The exported result is a single HTML file that works offline.

## Features

- **Multi-page boards**: slide list on the left with add, duplicate, delete and drag-to-reorder (or ↑↓ buttons); each slide has its own canvas and undo history
- **Fixed page ratio**: 16:9 / 4:3 / 16:10. A dashed outline marks the page in the editor; anything outside it is clipped on export. "Fit page" snaps the view back to the page
- **Present**: `▶ Present` previews the deck using exactly the exported HTML
- **Export**
  - **HTML slideshow**: one file, no external dependencies (vector SVG with embedded fonts), optionally with editable data embedded
  - **PDF document** `.pdf`: direct download with 2× high-resolution rasterization per slide
  - **Project file** `.slides.json`: full backup
  - Current slide as **SVG** or **.excalidraw**
- **Import**: project `.json`, an exported `.html` (with editable data embedded), or a plain `.excalidraw` file (becomes one slide). Choose to replace the deck or append to the end
- **Speaker notes**: write notes per slide; press `N` while presenting to show them
- **Autosave** to the browser's localStorage

## Editor shortcuts

| Key | Action |
|-----|--------|
| `↑` `↓` `←` `→` (when slide sidebar is focused) | Previous / next slide |
| `Alt + ↑/↓/←/→` or `PageUp` / `PageDown` | Previous / next slide from anywhere in the editor |

## Presenting shortcuts (also work in the exported HTML)

| Key | Action |
|-----|--------|
| `→` `↓` `Space` `PageDown` / `←` `↑` `PageUp` | Next / previous slide |
| `Home` / `End` | First / last slide |
| `G` | Overview grid (click to jump) |
| `N` | Toggle speaker notes |
| `F` | Fullscreen |
| `P` | Print / save as PDF (one slide per page) |
| `Esc` | Leave overview / exit slideshow |

Touch swipe and mouse wheel also change slides, and a URL hash such as `#3` opens slide 3 directly.

## Development

```bash
npm install
npm run dev      # first copies Excalidraw fonts to public/excalidraw-assets (gitignored)
npm test         # unit tests
npm run check    # tests + typecheck + build (used by CI)
```

The production build lands in `dist/`. `base` is relative, so it can be hosted in any sub-directory (GitHub Pages: `/tools/excalidraw-html/`).

## Structure

```
src/
├── App.tsx                  # toolbar, import / export, state
├── components/
│   ├── SlideEditor.tsx      # one Excalidraw board per slide + page outline
│   ├── SlideList.tsx        # slide thumbnails
│   └── Preview.tsx          # slideshow (iframe rendering the exported HTML)
└── core/
    ├── types.ts             # Deck / Slide data model
    ├── deck.ts              # slide operations, (de)serialization, localStorage
    ├── exportSvg.ts         # slide → SVG with fixed page size
    ├── exportHtml.ts        # build standalone slideshow HTML / recover data from it
    └── files.ts             # downloads and file import
```

## Agent Skill (`skill/excalidraw-slides/`)

This project bundles an Agent Skill that teaches AI agents (Claude, Claude Code, Antigravity, etc.) how to generate polished, validated `.slides.json` decks directly importable into Excalidraw Slides:

```
skill/excalidraw-slides/
├── SKILL.md                     # Workflow, trigger description, and guardrails
├── scripts/
│   ├── deck_builder.py          # Reusable Python SlideBuilder / DeckBuilder helper
│   ├── export_html.py           # Render .slides.json into standalone CDN Present HTML
│   └── validate_deck.py         # Schema, page-bounds, and text-overflow validator
└── references/
    ├── schema.md                # .slides.json format, aspect sizes, fontFamily IDs
    └── design-system.md         # Curated palette, double-underline motif, 16:9 grids
```

To install:
- **Claude.ai**: Zip `skill/excalidraw-slides/` and upload under *Settings → Capabilities → Skills*.
- **Claude Code / local agents**: Copy or symlink `skill/excalidraw-slides/` into your skills directory (e.g. `~/.claude/skills/` or `~/.agents/skills/`).

## Project file format

```jsonc
{
  "type": "excalidraw-html-deck",
  "version": 1,
  "title": "My deck",
  "aspect": "16:9",
  "slides": [
    { "id": "...", "background": "#ffffff", "notes": "...", "elements": [/* Excalidraw elements */], "files": {/* images */} }
  ]
}
```
