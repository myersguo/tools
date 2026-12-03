import { pageSize } from './deck'
import { slideToSvg, svgToDataUrl } from './exportSvg'
import type { Deck } from './types'

export interface ExportPdfOptions {
  /** Pixel density multiplier for rasterizing each slide. Default 2 (2560×1440 for 16:9). */
  scale?: number
  onProgress?: (current: number, total: number) => void
}

function renderSvgToPng(svg: string, width: number, height: number, scale: number, background: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(width * scale)
      canvas.height = Math.round(height * scale)
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        reject(new Error('Could not acquire 2D canvas context'))
        return
      }
      ctx.fillStyle = background || '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      resolve(canvas.toDataURL('image/png'))
    }
    img.onerror = () => reject(new Error('Failed to rasterize slide SVG'))
    img.src = svgToDataUrl(svg)
  })
}

/**
 * Export all slides to a single PDF document (2x rasterized from each slide's
 * exact page-clipped SVG so fonts, rough strokes, and framing match the editor).
 */
export async function deckToPdfBlob(deck: Deck, opts: ExportPdfOptions = {}): Promise<Blob> {
  const { scale = 2, onProgress } = opts
  const { width, height } = pageSize(deck)
  const { jsPDF } = await import('jspdf')

  const pdf = new jsPDF({
    orientation: width >= height ? 'landscape' : 'portrait',
    unit: 'px',
    format: [width, height],
    hotfixes: ['px_scaling'],
    compress: true,
  })

  const total = deck.slides.length
  for (let i = 0; i < total; i += 1) {
    onProgress?.(i + 1, total)
    const slide = deck.slides[i]
    const svg = await slideToSvg(slide, deck)
    const png = await renderSvgToPng(svg, width, height, scale, slide.background)
    if (i > 0) pdf.addPage([width, height], width >= height ? 'landscape' : 'portrait')
    pdf.addImage(png, 'PNG', 0, 0, width, height, undefined, 'FAST')
  }

  return pdf.output('blob')
}
