import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import SlideEditor from './components/SlideEditor'
import SlideList from './components/SlideList'
import Preview from './components/Preview'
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
  updateSlide,
} from './core/deck'
import exampleDeckRaw from './core/exampleDeck.json'
import { buildDeckHtml } from './core/exportHtml'
import { deckToPdfBlob } from './core/exportPdf'
import { deckToSvgs, slideToSvg } from './core/exportSvg'
import { download, exportDeckJson, importDeckFromFile, safeFilename, slideToExcalidrawFile } from './core/files'
import { isEditableTarget, slideDeltaFromKey } from './core/navigation'
import { ASPECTS, type AspectKey, type Deck, type Slide } from './core/types'

type Toast = { kind: 'info' | 'error'; text: string } | null

export default function App() {
  const [deck, setDeck] = useState<Deck>(() => loadDeckFromStorage() ?? createDeck())
  const [currentId, setCurrentId] = useState<string>(() => deck.slides[0].id)
  const [menuOpen, setMenuOpen] = useState(false)
  const [embedData, setEmbedData] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [toast, setToast] = useState<Toast>(null)
  const [previewHtml, setPreviewHtml] = useState<string | null>(null)
  const [pendingImport, setPendingImport] = useState<Deck | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const currentIndex = Math.max(0, deck.slides.findIndex((s) => s.id === currentId))
  const current = deck.slides[currentIndex]

  const notify = useCallback((text: string, kind: 'info' | 'error' = 'info') => {
    setToast({ kind, text })
    window.setTimeout(() => setToast((t) => (t?.text === text ? null : t)), 3500)
  }, [])

  // Autosave (debounced).
  useEffect(() => {
    const t = window.setTimeout(() => {
      if (!saveDeckToStorage(deck)) notify('Autosave failed (images may be too large). Export the project file to back up your work.', 'error')
    }, 800)
    return () => window.clearTimeout(t)
  }, [deck, notify])

  useEffect(() => {
    document.title = `${deck.title || 'Untitled'} · Excalidraw Slides`
  }, [deck.title])

  useEffect(() => {
    if (!menuOpen) return
    const close = () => setMenuOpen(false)
    window.addEventListener('click', close)
    return () => window.removeEventListener('click', close)
  }, [menuOpen])

  // Keyboard slide navigation: bare arrows inside sidebar, Alt+Arrows / PageUp / PageDown globally.
  useEffect(() => {
    if (previewHtml || pendingImport) return
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target
      const inSlideList = target instanceof HTMLElement && target.closest('.slide-list') !== null
      const delta = slideDeltaFromKey({
        key: e.key,
        altKey: e.altKey,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
        shiftKey: e.shiftKey,
        inSlideList,
        isEditable: isEditableTarget(target),
      })
      if (delta === 0) return
      const nextIndex = Math.max(0, Math.min(deck.slides.length - 1, currentIndex + delta))
      if (nextIndex !== currentIndex) {
        e.preventDefault()
        setCurrentId(deck.slides[nextIndex].id)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [deck.slides, currentIndex, previewHtml, pendingImport])

  /* ---------- slide operations ---------- */

  const handleCommit = useCallback(
    (id: string, patch: Pick<Slide, 'elements' | 'files' | 'background' | 'view'>) => {
      setDeck((d) => updateSlide(d, id, patch))
    },
    [],
  )

  const addSlide = (afterIndex: number) => {
    const slide = createSlide({ background: current?.background })
    setDeck((d) => insertSlide(d, afterIndex + 1, slide))
    setCurrentId(slide.id)
  }

  const dupSlide = (index: number) => {
    const next = duplicateSlide(deck, index)
    setDeck(next)
    setCurrentId(next.slides[index + 1].id)
  }

  const removeSlide = (index: number) => {
    const target = deck.slides[index]
    const hasContent = target.elements.some((e) => !e.isDeleted)
    if (hasContent && !window.confirm(`Delete slide ${index + 1}? This cannot be undone.`)) return
    const next = deleteSlide(deck, index)
    setDeck(next)
    if (target.id === currentId) setCurrentId(next.slides[Math.min(index, next.slides.length - 1)].id)
  }

  const reorder = (from: number, to: number) => setDeck((d) => moveSlide(d, from, to))

  /* ---------- export / import ---------- */

  const withBusy = async (label: string, fn: () => Promise<void>) => {
    setBusy(label)
    try {
      await fn()
    } catch (err) {
      console.error(err)
      notify(`${label} failed: ${err instanceof Error ? err.message : String(err)}`, 'error')
    } finally {
      setBusy(null)
    }
  }

  const exportHtml = () =>
    withBusy('Exporting HTML', async () => {
      const svgs = await deckToSvgs(deck)
      const html = buildDeckHtml(deck, svgs, { embedData })
      download(`${safeFilename(deck.title)}.html`, html, 'text/html')
      notify(`Exported ${deck.slides.length} slide(s) as HTML`)
    })

  const exportPdf = () =>
    withBusy('Exporting PDF', async () => {
      const blob = await deckToPdfBlob(deck, {
        onProgress: (cur, total) => setBusy(`Exporting PDF (${cur} / ${total})`),
      })
      download(`${safeFilename(deck.title)}.pdf`, blob, 'application/pdf')
      notify(`Exported ${deck.slides.length} slide(s) as PDF`)
    })

  const exportJson = () => {
    download(`${safeFilename(deck.title)}.slides.json`, exportDeckJson(deck), 'application/json')
    notify('Exported project file')
  }

  const exportSvg = () =>
    withBusy('Exporting SVG', async () => {
      const svg = await slideToSvg(current, deck)
      download(`${safeFilename(deck.title)}-${currentIndex + 1}.svg`, svg, 'image/svg+xml')
    })

  const exportExcalidraw = () => {
    download(`${safeFilename(deck.title)}-${currentIndex + 1}.excalidraw`, slideToExcalidrawFile(current), 'application/json')
  }

  const startPreview = () =>
    withBusy('Preparing slideshow', async () => {
      const svgs = await deckToSvgs(deck)
      setPreviewHtml(buildDeckHtml(deck, svgs, { embedData: false, startIndex: currentIndex, embedded: true }))
    })

  const onFilePicked = async (file: File | undefined) => {
    if (fileInput.current) fileInput.current.value = ''
    if (!file) return
    try {
      const incoming = await importDeckFromFile(file)
      setPendingImport(incoming)
    } catch (err) {
      notify(err instanceof ImportError ? err.message : `Import failed: ${String(err)}`, 'error')
    }
  }

  const applyImport = (mode: 'replace' | 'append') => {
    if (!pendingImport) return
    if (mode === 'replace') {
      setDeck(pendingImport)
      setCurrentId(pendingImport.slides[0].id)
      notify(`Imported ${pendingImport.slides.length} slide(s) (replaced deck)`)
    } else {
      const merged = appendDeck(deck, pendingImport)
      setDeck(merged)
      setCurrentId(merged.slides[deck.slides.length].id)
      notify(`Appended ${pendingImport.slides.length} slide(s)`)
    }
    setPendingImport(null)
  }

  const newDeck = () => {
    if (!window.confirm('A new deck will discard the current one (export a backup first). Continue?')) return
    const d = createDeck()
    setDeck(d)
    setCurrentId(d.slides[0].id)
  }

  const loadExampleSlide = () => {
    const hasContent = deck.slides.some((s) => s.elements.some((e) => !e.isDeleted))
    if (
      hasContent &&
      !window.confirm('Load the example deck (“The AI-Native SDLC Playbook”)? This will replace the current deck.')
    ) {
      return
    }
    const example = parseDeck(JSON.stringify(exampleDeckRaw))
    setDeck(example)
    setCurrentId(example.slides[0].id)
    notify(`Loaded example deck (${example.slides.length} slides)`)
  }

  const noteValue = current?.notes ?? ''
  const slideCountLabel = useMemo(() => `${currentIndex + 1} / ${deck.slides.length}`, [currentIndex, deck.slides.length])

  return (
    <div className="app">
      <header className="toolbar">
        <div className="brand">
          <span className="brand-mark">✎</span>
          <span className="brand-name">Excalidraw Slides</span>
        </div>
        <input
          className="title-input"
          value={deck.title}
          onChange={(e) => setDeck((d) => ({ ...d, title: e.target.value }))}
          placeholder="Deck title"
          aria-label="Deck title"
        />
        <label className="aspect">
          Aspect
          <select
            value={deck.aspect}
            onChange={(e) => setDeck((d) => ({ ...d, aspect: e.target.value as AspectKey }))}
          >
            {Object.entries(ASPECTS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </label>
        <div className="spacer" />
        <button type="button" className="btn" onClick={loadExampleSlide} title="Load the AI-Native SDLC Playbook example deck">
          Load Example
        </button>
        <button type="button" className="btn" onClick={newDeck}>
          New
        </button>
        <button type="button" className="btn" onClick={() => fileInput.current?.click()}>
          Import
        </button>
        <input
          ref={fileInput}
          type="file"
          hidden
          accept=".json,.excalidraw,.html,.htm,application/json,text/html"
          onChange={(e) => onFilePicked(e.target.files?.[0])}
        />
        <div className="menu-host" onClick={(e) => e.stopPropagation()}>
          <button type="button" className="btn" onClick={() => setMenuOpen((v) => !v)} aria-haspopup="menu" aria-expanded={menuOpen}>
            Export ▾
          </button>
          {menuOpen && (
            <div className="menu" role="menu">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false)
                  exportHtml()
                }}
              >
                <b>HTML slideshow</b>
                <small>Standalone single file, plays in any browser</small>
              </button>
              <label className="menu-check">
                <input type="checkbox" checked={embedData} onChange={(e) => setEmbedData(e.target.checked)} />
                Embed editable data (re-importable)
              </label>
              <hr />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false)
                  exportPdf()
                }}
              >
                <b>PDF document (.pdf)</b>
                <small>Direct download, 2× high-res per slide</small>
              </button>
              <hr />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false)
                  exportJson()
                }}
              >
                <b>Project file (.slides.json)</b>
                <small>Full backup, import to keep editing</small>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false)
                  exportSvg()
                }}
              >
                <b>Current slide as SVG</b>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false)
                  exportExcalidraw()
                }}
              >
                <b>Current slide as .excalidraw</b>
              </button>
            </div>
          )}
        </div>
        <button type="button" className="btn primary" onClick={startPreview} disabled={!!busy}>
          ▶ Present
        </button>
      </header>

      <div className="workspace">
        <SlideList
          deck={deck}
          currentId={current.id}
          onSelect={setCurrentId}
          onAdd={addSlide}
          onDuplicate={dupSlide}
          onDelete={removeSlide}
          onMove={reorder}
        />
        <main className="stage">
          <SlideEditor key={current.id} slide={current} deck={deck} onCommit={handleCommit} />
          <div className="notes-bar">
            <span className="notes-label">Slide {slideCountLabel} · Notes</span>
            <textarea
              value={noteValue}
              placeholder="Speaker notes for this slide (press N while presenting)"
              rows={2}
              onChange={(e) => setDeck((d) => updateSlide(d, current.id, { notes: e.target.value }))}
            />
          </div>
        </main>
      </div>

      {busy && <div className="busy">{busy}…</div>}
      {toast && <div className={`toast ${toast.kind}`}>{toast.text}</div>}

      {pendingImport && (
        <div className="modal-backdrop" onClick={() => setPendingImport(null)}>
          <div className="modal" role="dialog" aria-label="Import" onClick={(e) => e.stopPropagation()}>
            <h3>Import {pendingImport.slides.length} slide(s)</h3>
            <p>“{pendingImport.title}” — choose how to import:</p>
            <div className="modal-actions">
              <button type="button" className="btn" onClick={() => setPendingImport(null)}>
                Cancel
              </button>
              <button type="button" className="btn" onClick={() => applyImport('append')}>
                Append to end
              </button>
              <button type="button" className="btn primary" onClick={() => applyImport('replace')}>
                Replace current deck
              </button>
            </div>
          </div>
        </div>
      )}

      {previewHtml && (
        <Preview
          html={previewHtml}
          onClose={(index) => {
            setPreviewHtml(null)
            if (typeof index === 'number' && deck.slides[index]) setCurrentId(deck.slides[index].id)
          }}
        />
      )}
    </div>
  )
}
