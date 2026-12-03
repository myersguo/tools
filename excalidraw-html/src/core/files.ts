import { extractDeckJsonFromHtml } from './exportHtml'
import { ImportError, parseDeck, serializeDeck } from './deck'
import type { Deck, Slide } from './types'

export function download(filename: string, content: string | Blob, mime = 'text/plain'): void {
  const blob = content instanceof Blob ? content : new Blob([content], { type: `${mime};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export function safeFilename(title: string, fallback = 'slides'): string {
  const cleaned = title.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').trim()
  return cleaned || fallback
}

/** Read a user-selected file into a Deck, whatever the supported format. */
export async function importDeckFromFile(file: File): Promise<Deck> {
  const text = await file.text()
  const baseName = file.name.replace(/\.[^.]+$/, '') || 'Imported deck'
  const looksHtml = /\.html?$/i.test(file.name) || /^\s*<!doctype html|^\s*<html/i.test(text)

  if (looksHtml) {
    const json = extractDeckJsonFromHtml(text)
    if (!json) throw new ImportError('This HTML file has no editable data (enable "Embed editable data" when exporting)')
    return parseDeck(json, baseName)
  }
  return parseDeck(text, baseName)
}

export function exportDeckJson(deck: Deck): string {
  return serializeDeck(deck)
}

/** Serialize a single slide as a standard `.excalidraw` file. */
export function slideToExcalidrawFile(slide: Slide): string {
  return JSON.stringify(
    {
      type: 'excalidraw',
      version: 2,
      source: 'excalidraw-html',
      elements: slide.elements.filter((e) => !e.isDeleted),
      appState: { viewBackgroundColor: slide.background },
      files: slide.files,
    },
    null,
    2,
  )
}
