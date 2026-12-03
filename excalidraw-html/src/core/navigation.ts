export interface KeyNavInput {
  key: string
  altKey: boolean
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
  /** True when focus is currently inside the slide thumbnail sidebar. */
  inSlideList: boolean
  /** True when focus is inside a text input, textarea, select, or contenteditable element. */
  isEditable: boolean
}

/**
 * Determine whether a keydown event should navigate to the previous (-1) or next (+1) slide.
 *
 * - Inside the slide list sidebar: bare ArrowUp / ArrowDown / ArrowLeft / ArrowRight navigate.
 * - Anywhere else in the editor (except editable inputs): PageUp / PageDown or Alt + Arrow keys navigate,
 *   avoiding conflicts with Excalidraw's own bare-arrow element nudging.
 */
export function slideDeltaFromKey(input: KeyNavInput): -1 | 0 | 1 {
  if (input.isEditable || input.ctrlKey || input.metaKey || input.shiftKey) return 0

  if (input.key === 'PageUp') return -1
  if (input.key === 'PageDown') return 1

  if (input.altKey || input.inSlideList) {
    if (input.key === 'ArrowUp' || input.key === 'ArrowLeft') return -1
    if (input.key === 'ArrowDown' || input.key === 'ArrowRight') return 1
  }

  return 0
}

export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
  return Boolean(target.isContentEditable)
}
