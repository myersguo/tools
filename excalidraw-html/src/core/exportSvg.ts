import { exportToSvg, getCommonBounds, restoreElements } from '@excalidraw/excalidraw'
import type { ExcalidrawElement, NonDeleted } from '@excalidraw/excalidraw/element/types'
import { pageSize } from './deck'
import type { Deck, Slide } from './types'

const SVG_NS = 'http://www.w3.org/2000/svg'

export interface SlideSvgOptions {
  /** Skip embedding font files; much faster, used for sidebar thumbnails. */
  thumbnail?: boolean
}

/**
 * Render one slide to a standalone SVG string whose viewBox is exactly the
 * slide page (0,0 → width,height). Anything drawn outside the page is clipped.
 */
export async function slideToSvg(
  slide: Slide,
  deck: Pick<Deck, 'aspect'>,
  { thumbnail = false }: SlideSvgOptions = {},
): Promise<string> {
  const { width, height } = pageSize(deck)
  const elements = restoreElements(slide.elements as never, null).filter(
    (el) => !el.isDeleted,
  ) as NonDeleted<ExcalidrawElement>[]

  const svg = await exportToSvg({
    elements,
    files: slide.files,
    exportPadding: 0,
    skipInliningFonts: thumbnail ? true : undefined,
    appState: { exportBackground: false, viewBackgroundColor: slide.background, exportWithDarkMode: false },
  })

  // With zero padding Excalidraw shifts the scene by -min(bounds); scene origin therefore sits at (-minX, -minY).
  let originX = 0
  let originY = 0
  if (elements.length) {
    const [minX, minY] = getCommonBounds(elements)
    originX = -minX
    originY = -minY
  }
  svg.setAttribute('viewBox', `${originX} ${originY} ${width} ${height}`)
  svg.setAttribute('width', String(width))
  svg.setAttribute('height', String(height))
  svg.removeAttribute('style')
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet')

  // Page background that follows the (possibly offset) viewBox.
  const bg = document.createElementNS(SVG_NS, 'rect')
  bg.setAttribute('x', String(originX))
  bg.setAttribute('y', String(originY))
  bg.setAttribute('width', String(width))
  bg.setAttribute('height', String(height))
  bg.setAttribute('fill', slide.background)
  const anchor = (Array.from(svg.children) as Element[]).find((c) => !['defs', 'style', 'metadata', 'title'].includes(c.tagName))
  if (anchor) svg.insertBefore(bg, anchor)
  else svg.appendChild(bg)

  return new XMLSerializer().serializeToString(svg)
}

export async function deckToSvgs(deck: Deck): Promise<string[]> {
  const out: string[] = []
  for (const slide of deck.slides) {
    out.push(await slideToSvg(slide, deck))
  }
  return out
}

export function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}
