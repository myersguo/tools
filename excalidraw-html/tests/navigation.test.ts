import { describe, expect, it } from 'vitest'
import { isEditableTarget, slideDeltaFromKey } from '../src/core/navigation'

const base = {
  altKey: false,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  inSlideList: false,
  isEditable: false,
}

describe('slideDeltaFromKey', () => {
  it('supports bare arrow keys when focus is in the slide list', () => {
    expect(slideDeltaFromKey({ ...base, key: 'ArrowUp', inSlideList: true })).toBe(-1)
    expect(slideDeltaFromKey({ ...base, key: 'ArrowLeft', inSlideList: true })).toBe(-1)
    expect(slideDeltaFromKey({ ...base, key: 'ArrowDown', inSlideList: true })).toBe(1)
    expect(slideDeltaFromKey({ ...base, key: 'ArrowRight', inSlideList: true })).toBe(1)
  })

  it('ignores bare arrow keys outside the slide list so Excalidraw nudging works', () => {
    expect(slideDeltaFromKey({ ...base, key: 'ArrowUp' })).toBe(0)
    expect(slideDeltaFromKey({ ...base, key: 'ArrowDown' })).toBe(0)
    expect(slideDeltaFromKey({ ...base, key: 'ArrowLeft' })).toBe(0)
    expect(slideDeltaFromKey({ ...base, key: 'ArrowRight' })).toBe(0)
  })

  it('supports Alt + arrows and PageUp / PageDown globally', () => {
    expect(slideDeltaFromKey({ ...base, key: 'ArrowUp', altKey: true })).toBe(-1)
    expect(slideDeltaFromKey({ ...base, key: 'ArrowLeft', altKey: true })).toBe(-1)
    expect(slideDeltaFromKey({ ...base, key: 'ArrowDown', altKey: true })).toBe(1)
    expect(slideDeltaFromKey({ ...base, key: 'ArrowRight', altKey: true })).toBe(1)
    expect(slideDeltaFromKey({ ...base, key: 'PageUp' })).toBe(-1)
    expect(slideDeltaFromKey({ ...base, key: 'PageDown' })).toBe(1)
  })

  it('disables navigation inside editable targets or with Ctrl/Meta/Shift modifiers', () => {
    expect(slideDeltaFromKey({ ...base, key: 'PageDown', isEditable: true })).toBe(0)
    expect(slideDeltaFromKey({ ...base, key: 'ArrowDown', inSlideList: true, isEditable: true })).toBe(0)
    expect(slideDeltaFromKey({ ...base, key: 'ArrowDown', inSlideList: true, shiftKey: true })).toBe(0)
    expect(slideDeltaFromKey({ ...base, key: 'PageDown', ctrlKey: true })).toBe(0)
    expect(slideDeltaFromKey({ ...base, key: 'PageDown', metaKey: true })).toBe(0)
  })
})

describe('isEditableTarget', () => {
  it('identifies inputs, textareas, selects, and contenteditable elements', () => {
    expect(isEditableTarget(document.createElement('input'))).toBe(true)
    expect(isEditableTarget(document.createElement('textarea'))).toBe(true)
    expect(isEditableTarget(document.createElement('select'))).toBe(true)
    expect(isEditableTarget(document.createElement('button'))).toBe(false)
    expect(isEditableTarget(null)).toBe(false)
  })
})
