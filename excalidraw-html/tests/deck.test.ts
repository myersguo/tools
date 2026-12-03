import { describe, expect, it } from 'vitest'
import {
  ImportError,
  appendDeck,
  createDeck,
  createSlide,
  deleteSlide,
  duplicateSlide,
  insertSlide,
  loadDeckFromStorage,
  moveSlide,
  parseDeck,
  saveDeckToStorage,
  serializeDeck,
  slideSignature,
  updateSlide,
} from '../src/core/deck'

const el = (id: string, extra: Record<string, unknown> = {}) => ({ id, type: 'rectangle', version: 1, ...extra })

describe('slide list operations', () => {
  it('inserts, duplicates, moves and deletes', () => {
    let deck = createDeck('t')
    expect(deck.slides).toHaveLength(1)
    deck = insertSlide(deck, 1)
    deck = insertSlide(deck, 99)
    expect(deck.slides).toHaveLength(3)

    const ids = deck.slides.map((s) => s.id)
    deck = moveSlide(deck, 0, 2)
    expect(deck.slides.map((s) => s.id)).toEqual([ids[1], ids[2], ids[0]])
    expect(moveSlide(deck, 0, 0)).toBe(deck)
    expect(moveSlide(deck, -1, 1)).toBe(deck)

    deck = updateSlide(deck, ids[0], { elements: [el('a')] })
    deck = duplicateSlide(deck, 2)
    expect(deck.slides).toHaveLength(4)
    const [orig, copy] = [deck.slides[2], deck.slides[3]]
    expect(copy.id).not.toBe(orig.id)
    expect(copy.elements).toEqual(orig.elements)
    expect(copy.elements).not.toBe(orig.elements)

    deck = deleteSlide(deck, 0)
    expect(deck.slides).toHaveLength(3)
  })

  it('keeps one blank slide when the last one is deleted', () => {
    const deck = deleteSlide(createDeck(), 0)
    expect(deck.slides).toHaveLength(1)
    expect(deck.slides[0].elements).toEqual([])
  })

  it('updateSlide returns the same deck for unknown ids', () => {
    const deck = createDeck()
    expect(updateSlide(deck, 'nope', { notes: 'x' })).toBe(deck)
  })
})

describe('slideSignature', () => {
  it('changes with element versions, background and files', () => {
    const base = createSlide({ elements: [el('a')] })
    const sig = slideSignature(base)
    expect(slideSignature({ ...base, elements: [el('a', { version: 2 })] })).not.toBe(sig)
    expect(slideSignature({ ...base, background: '#000' })).not.toBe(sig)
    expect(slideSignature({ ...base, elements: [el('a'), el('b')] })).not.toBe(sig)
    expect(slideSignature({ ...base })).toBe(sig)
  })
})

describe('serialize / parse', () => {
  it('round-trips a deck and drops deleted elements and unused files', () => {
    let deck = createDeck('My Deck')
    deck = updateSlide(deck, deck.slides[0].id, {
      elements: [el('a'), el('b', { isDeleted: true }), el('img', { type: 'image', fileId: 'f1' })],
      files: { f1: { id: 'f1' } as never, f2: { id: 'f2' } as never },
      notes: 'speaker notes',
      background: '#fffbe6',
    })
    deck = { ...deck, aspect: '4:3' }
    const back = parseDeck(serializeDeck(deck))
    expect(back.title).toBe('My Deck')
    expect(back.aspect).toBe('4:3')
    const s = back.slides[0]
    expect(s.elements.map((e) => e.id)).toEqual(['a', 'img'])
    expect(Object.keys(s.files)).toEqual(['f1'])
    expect(s.notes).toBe('speaker notes')
    expect(s.background).toBe('#fffbe6')
  })

  it('imports a plain .excalidraw scene as a one-slide deck', () => {
    const text = JSON.stringify({
      type: 'excalidraw',
      version: 2,
      elements: [el('x')],
      appState: { viewBackgroundColor: '#eee' },
      files: {},
    })
    const deck = parseDeck(text, 'scene')
    expect(deck.title).toBe('scene')
    expect(deck.slides).toHaveLength(1)
    expect(deck.slides[0].background).toBe('#eee')
  })

  it('rejects invalid input with ImportError', () => {
    expect(() => parseDeck('not json')).toThrow(ImportError)
    expect(() => parseDeck('[]')).toThrow(ImportError)
    expect(() => parseDeck('{"foo":1}')).toThrow(ImportError)
    expect(() => parseDeck('{"slides":[]}')).toThrow(ImportError)
  })

  it('falls back to 16:9 for unknown aspect', () => {
    const deck = parseDeck(JSON.stringify({ slides: [{ elements: [] }], aspect: '1:1' }))
    expect(deck.aspect).toBe('16:9')
  })

  it('appendDeck re-ids incoming slides', () => {
    const a = createDeck()
    const b = parseDeck(serializeDeck(a))
    const merged = appendDeck(a, b)
    expect(merged.slides).toHaveLength(2)
    expect(merged.slides[0].id).not.toBe(merged.slides[1].id)
  })
})

describe('storage', () => {
  it('saves and loads', () => {
    const store = new Map<string, string>()
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    } as unknown as Storage
    expect(loadDeckFromStorage(storage)).toBeNull()
    const deck = createDeck('persist')
    expect(saveDeckToStorage(deck, storage)).toBe(true)
    expect(loadDeckFromStorage(storage)?.title).toBe('persist')
  })

  it('reports failures instead of throwing', () => {
    const storage = {
      setItem: () => {
        throw new Error('quota')
      },
    } as unknown as Storage
    expect(saveDeckToStorage(createDeck(), storage)).toBe(false)
  })
})
