# Excalidraw Slides Schema Reference

## Deck File Format (`.slides.json`)

```jsonc
{
  "type": "excalidraw-html-deck",
  "version": 1,
  "title": "Deck Title",
  "aspect": "16:9",
  "slides": [
    {
      "id": "s1",
      "background": "#ffffff",
      "notes": "Optional speaker notes shown when pressing N in slideshow.",
      "elements": [ /* Excalidraw scene elements */ ],
      "files": {}
    }
  ]
}
```

## Supported Aspect Ratios & Page Coordinates

The exported HTML and PDF clip strictly to the page rectangle `(0, 0) → (width, height)`:

| `aspect` | `width` | `height` | Safe Content Area (`64px` X, `40px` Y margin) |
| :--- | :---: | :---: | :--- |
| `16:9` (default) | `1280` | `720` | `x: 64..1216` (`1152px`), `y: 34..680` |
| `16:10` | `1152` | `720` | `x: 56..1096` (`1040px`), `y: 34..680` |
| `4:3` | `960` | `720` | `x: 48..912` (`864px`), `y: 34..680` |

## Excalidraw `fontFamily` IDs (`@excalidraw/excalidraw` 0.18)

| ID | Font Name | Recommended Usage |
| :---: | :--- | :--- |
| `5` | `Excalifont` | **Primary hand-drawn font** — cover titles, slide titles, card headers, diagram labels |
| `6` | `Nunito` | **Clean rounded sans** — body bullets, subtitles, descriptions |
| `3` | `Cascadia` | **Monospace** — YAML/code snippets, file trees, CLI commands, badges, page numbers |
| `1` | `Virgil` | Legacy Excalidraw hand-drawn font |
| `2` | `Helvetica` | Neutral sans-serif |

## Required Common Fields on Every Element

```json
{
  "id": "unique-id",
  "type": "rectangle | ellipse | text | line | arrow",
  "x": 64,
  "y": 160,
  "width": 300,
  "height": 120,
  "angle": 0,
  "strokeColor": "#1f2436",
  "backgroundColor": "transparent",
  "fillStyle": "solid",
  "strokeWidth": 2,
  "strokeStyle": "solid",
  "roughness": 1,
  "opacity": 100,
  "groupIds": [],
  "frameId": null,
  "roundness": null,
  "seed": 123456,
  "version": 1,
  "versionNonce": 654321,
  "isDeleted": false,
  "boundElements": null,
  "updated": 1,
  "link": null,
  "locked": false,
  "index": "a001"
}
```

### Type-Specific Fields
- **`rectangle`**: `roundness: { "type": 3 }` for rounded corners.
- **`text`**: `text`, `originalText`, `fontSize`, `fontFamily`, `textAlign` (`"left" | "center" | "right"`), `verticalAlign` (`"top"`), `containerId: null`, `autoResize: true`, `lineHeight` (`1.25–1.55`).
- **`line`**: `points: [[0, 0], ...]`, `roundness: { "type": 2 }` for smooth curves, `startBinding: null`, `endBinding: null`, `startArrowhead: null`, `endArrowhead: null`, `lastCommittedPoint: null`.
- **`arrow`**: same as `line`, with `endArrowhead: "arrow"`.
