import type { BinaryFiles } from '@excalidraw/excalidraw/types'

/** Excalidraw elements are kept opaque; we only persist and re-feed them. */
export type SceneElement = Record<string, unknown> & { id: string; version?: number; isDeleted?: boolean }

export interface SlideView {
  scrollX: number
  scrollY: number
  zoom: number
}

export interface Slide {
  id: string
  elements: SceneElement[]
  files: BinaryFiles
  background: string
  view?: SlideView
  /** Speaker notes, shown in presenter view of the exported HTML. */
  notes?: string
}

export type AspectKey = '16:9' | '4:3' | '16:10'

export interface Deck {
  version: 1
  title: string
  aspect: AspectKey
  slides: Slide[]
}

export const ASPECTS: Record<AspectKey, { width: number; height: number; label: string }> = {
  '16:9': { width: 1280, height: 720, label: '16 : 9' },
  '4:3': { width: 960, height: 720, label: '4 : 3' },
  '16:10': { width: 1152, height: 720, label: '16 : 10' },
}

export const DEFAULT_BACKGROUND = '#ffffff'
export const DECK_FORMAT = 'excalidraw-html-deck'
