import {
  ASPECTS,
  DECK_FORMAT,
  DEFAULT_BACKGROUND,
  type AspectKey,
  type Deck,
  type SceneElement,
  type Slide,
  type SlideView,
} from './types'

let counter = 0
export function uid(prefix = 's'): string {
  counter += 1
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

export function createSlide(partial: Partial<Slide> = {}): Slide {
  return {
    id: uid(),
    elements: [],
    files: {},
    background: DEFAULT_BACKGROUND,
    ...partial,
  }
}

export function createDeck(title = 'Untitled deck'): Deck {
  return { version: 1, title, aspect: '16:9', slides: [createSlide()] }
}

export function pageSize(deck: Pick<Deck, 'aspect'>): { width: number; height: number } {
  const { width, height } = ASPECTS[deck.aspect] ?? ASPECTS['16:9']
  return { width, height }
}

/* ---------- slide list operations (all pure) ---------- */

export function insertSlide(deck: Deck, index: number, slide: Slide = createSlide()): Deck {
  const slides = deck.slides.slice()
  const at = Math.max(0, Math.min(index, slides.length))
  slides.splice(at, 0, slide)
  return { ...deck, slides }
}

export function cloneSlide(slide: Slide): Slide {
  return {
    ...slide,
    id: uid(),
    elements: JSON.parse(JSON.stringify(slide.elements)) as SceneElement[],
    files: JSON.parse(JSON.stringify(slide.files)),
  }
}

export function duplicateSlide(deck: Deck, index: number): Deck {
  const src = deck.slides[index]
  if (!src) return deck
  return insertSlide(deck, index + 1, cloneSlide(src))
}

/** Deleting the last remaining slide leaves a single blank slide instead. */
export function deleteSlide(deck: Deck, index: number): Deck {
  if (!deck.slides[index]) return deck
  const slides = deck.slides.filter((_, i) => i !== index)
  return { ...deck, slides: slides.length ? slides : [createSlide()] }
}

export function moveSlide(deck: Deck, from: number, to: number): Deck {
  const n = deck.slides.length
  if (from < 0 || from >= n || to < 0 || to >= n || from === to) return deck
  const slides = deck.slides.slice()
  const [item] = slides.splice(from, 1)
  slides.splice(to, 0, item)
  return { ...deck, slides }
}

export function updateSlide(deck: Deck, id: string, patch: Partial<Omit<Slide, 'id'>>): Deck {
  let changed = false
  const slides = deck.slides.map((s) => {
    if (s.id !== id) return s
    changed = true
    return { ...s, ...patch }
  })
  return changed ? { ...deck, slides } : deck
}

/* ---------- content signature (used to skip no-op updates / refresh thumbnails) ---------- */

export function slideSignature(slide: Pick<Slide, 'elements' | 'files' | 'background'>): string {
  let acc = 0
  for (const el of slide.elements) {
    acc = (acc * 31 + (Number(el.version) || 0) + hash(String(el.id))) % 2147483647
  }
  return `${slide.elements.length}:${acc}:${slide.background}:${Object.keys(slide.files).sort().join(',')}`
}

function hash(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i += 1) h = (h * 33 + s.charCodeAt(i)) % 2147483647
  return h
}

/* ---------- (de)serialization ---------- */

export function serializeDeck(deck: Deck): string {
  return JSON.stringify({ type: DECK_FORMAT, ...deck, slides: deck.slides.map(stripSlide) })
}

function stripSlide(slide: Slide): Slide {
  const elements = slide.elements.filter((el) => !el.isDeleted)
  const used = new Set<string>()
  for (const el of elements) {
    if (typeof el.fileId === 'string') used.add(el.fileId)
  }
  const files = Object.fromEntries(Object.entries(slide.files).filter(([id]) => used.has(id)))
  return { ...slide, elements, files }
}

export class ImportError extends Error {}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function normalizeSlide(raw: unknown): Slide {
  if (!isObj(raw)) throw new ImportError('Invalid slide data')
  const elements = Array.isArray(raw.elements) ? (raw.elements as SceneElement[]) : []
  const files = isObj(raw.files) ? (raw.files as Slide['files']) : {}
  const view = isObj(raw.view) ? (raw.view as unknown as SlideView) : undefined
  return createSlide({
    id: typeof raw.id === 'string' && raw.id ? raw.id : uid(),
    elements: elements.filter((el) => isObj(el) && typeof el.id === 'string'),
    files,
    background: typeof raw.background === 'string' ? raw.background : DEFAULT_BACKGROUND,
    view: view && Number.isFinite(view.zoom) ? view : undefined,
    notes: typeof raw.notes === 'string' ? raw.notes : undefined,
  })
}

/**
 * Parse text into a Deck. Accepts:
 *  - a deck file produced by this tool,
 *  - a plain `.excalidraw` scene (becomes a one-slide deck),
 *  - any JSON object that has an `elements` array.
 */
export function parseDeck(text: string, fallbackTitle = 'Imported deck'): Deck {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new ImportError('Not a valid JSON file')
  }
  if (!isObj(data)) throw new ImportError('Unrecognized file format')

  if (data.type === DECK_FORMAT || Array.isArray(data.slides)) {
    if (!Array.isArray(data.slides) || data.slides.length === 0) {
      throw new ImportError('The file contains no slides')
    }
    const aspect = (typeof data.aspect === 'string' && data.aspect in ASPECTS ? data.aspect : '16:9') as AspectKey
    return {
      version: 1,
      title: typeof data.title === 'string' && data.title ? data.title : fallbackTitle,
      aspect,
      slides: data.slides.map(normalizeSlide),
    }
  }

  if (data.type === 'excalidraw' || Array.isArray(data.elements)) {
    const appState = isObj(data.appState) ? data.appState : {}
    const slide = normalizeSlide({
      elements: data.elements,
      files: data.files,
      background: appState.viewBackgroundColor,
    })
    // A fresh id is assigned; element ids are preserved as they only need to be unique per slide.
    return { version: 1, title: fallbackTitle, aspect: '16:9', slides: [slide] }
  }

  throw new ImportError('Unrecognized file format: neither a slide deck nor an .excalidraw file')
}

/** Re-id slides so merged decks never collide on slide ids. */
export function appendDeck(base: Deck, incoming: Deck): Deck {
  return { ...base, slides: [...base.slides, ...incoming.slides.map((s) => ({ ...s, id: uid() }))] }
}

/* ---------- local persistence ---------- */

const STORAGE_KEY = 'excalidraw-html:deck:v1'

export function saveDeckToStorage(deck: Deck, storage: Storage = localStorage): boolean {
  try {
    storage.setItem(STORAGE_KEY, serializeDeck(deck))
    return true
  } catch {
    return false
  }
}

export function loadDeckFromStorage(storage: Storage = localStorage): Deck | null {
  try {
    const raw = storage.getItem(STORAGE_KEY)
    return raw ? parseDeck(raw) : null
  } catch {
    return null
  }
}

export function clearStoredDeck(storage: Storage = localStorage): void {
  storage.removeItem(STORAGE_KEY)
}
