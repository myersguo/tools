import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Excalidraw, MainMenu } from '@excalidraw/excalidraw'
import '@excalidraw/excalidraw/index.css'
import type { AppState, BinaryFiles, ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types'
import type { OrderedExcalidrawElement } from '@excalidraw/excalidraw/element/types'
import { pageSize, slideSignature } from '../core/deck'
import type { Deck, SceneElement, Slide, SlideView } from '../core/types'

interface Props {
  slide: Slide
  deck: Pick<Deck, 'aspect'>
  onCommit: (id: string, patch: Pick<Slide, 'elements' | 'files' | 'background' | 'view'>) => void
}

// Leave room for Excalidraw's floating toolbars (top) and zoom/undo bar (bottom).
const MARGIN_X = 64
const MARGIN_Y = 150

function fitView(box: { width: number; height: number }, page: { width: number; height: number }): SlideView {
  const zoom = Math.max(0.1, Math.min(2, Math.min((box.width - MARGIN_X) / page.width, (box.height - MARGIN_Y) / page.height)))
  return {
    zoom,
    scrollX: (box.width / zoom - page.width) / 2,
    scrollY: (box.height / zoom - page.height) / 2,
  }
}

function usedFiles(elements: readonly SceneElement[], files: BinaryFiles): BinaryFiles {
  const out: BinaryFiles = {}
  for (const el of elements) {
    const id = el.fileId
    if (typeof id === 'string' && files[id]) out[id] = files[id]
  }
  return out
}

/**
 * One Excalidraw board per slide. Mounted with `key={slide.id}` so each slide has
 * its own canvas state and undo history; changes are debounced up to the deck.
 */
export default function SlideEditor({ slide, deck, onCommit }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState<{ width: number; height: number } | null>(null)
  const [view, setView] = useState<SlideView | null>(null)
  const apiRef = useRef<ExcalidrawImperativeAPI | null>(null)
  const page = pageSize(deck)

  // Measure the container once it has a size; Excalidraw is mounted only after
  // so that the initial viewport can be fitted to the page.
  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const measure = () => {
      const r = el.getBoundingClientRect()
      if (r.width > 0 && r.height > 0) setBox({ width: r.width, height: r.height })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Snapshot taken once at mount; later prop changes must not reset the canvas.
  const initial = useMemo(() => {
    if (!box) return null
    const v = slide.view ?? fitView(box, page)
    return {
      elements: slide.elements as unknown as OrderedExcalidrawElement[],
      files: slide.files,
      appState: {
        viewBackgroundColor: slide.background,
        scrollX: v.scrollX,
        scrollY: v.scrollY,
        zoom: { value: v.zoom as never },
      },
      scrollToContent: false,
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [box !== null])

  const pending = useRef<Pick<Slide, 'elements' | 'files' | 'background' | 'view'> | null>(null)
  const lastSig = useRef(slideSignature(slide))
  const lastView = useRef<SlideView | undefined>(slide.view)
  const timer = useRef<number | undefined>(undefined)
  const commitRef = useRef(onCommit)
  commitRef.current = onCommit
  const slideId = slide.id

  const flush = useCallback(() => {
    window.clearTimeout(timer.current)
    if (pending.current) {
      commitRef.current(slideId, pending.current)
      pending.current = null
    }
  }, [slideId])

  useEffect(() => flush, [flush])

  const handleChange = useCallback(
    (elements: readonly OrderedExcalidrawElement[], appState: AppState, files: BinaryFiles) => {
      const nextView: SlideView = { scrollX: appState.scrollX, scrollY: appState.scrollY, zoom: appState.zoom.value }
      setView((prev) =>
        prev && prev.scrollX === nextView.scrollX && prev.scrollY === nextView.scrollY && prev.zoom === nextView.zoom
          ? prev
          : nextView,
      )

      const alive = elements.filter((e) => !e.isDeleted) as unknown as SceneElement[]
      const background = appState.viewBackgroundColor
      const fileMap = usedFiles(alive, files)
      const sig = slideSignature({ elements: alive, files: fileMap, background })
      const v = lastView.current
      const viewChanged = !v || v.scrollX !== nextView.scrollX || v.scrollY !== nextView.scrollY || v.zoom !== nextView.zoom
      if (sig === lastSig.current && !viewChanged) return

      pending.current = { elements: alive, files: fileMap, background, view: nextView }
      lastSig.current = sig
      lastView.current = nextView
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(flush, 300)
    },
    [flush],
  )

  const fit = () => {
    const api = apiRef.current
    if (!api || !box) return
    const v = fitView(box, page)
    api.updateScene({
      appState: { scrollX: v.scrollX, scrollY: v.scrollY, zoom: { value: v.zoom as never } } as never,
    })
  }

  // Page outline in screen space.
  const outline = view
    ? {
        left: view.scrollX * view.zoom,
        top: view.scrollY * view.zoom,
        width: page.width * view.zoom,
        height: page.height * view.zoom,
      }
    : null

  return (
    <div className="editor-wrap" ref={wrapRef}>
      {initial && (
        <Excalidraw
          initialData={initial}
          onChange={handleChange}
          excalidrawAPI={(api) => {
            apiRef.current = api
          }}
          langCode="en"
          UIOptions={{ canvasActions: { loadScene: false, saveToActiveFile: false, toggleTheme: false } }}
        >
          <MainMenu>
            <MainMenu.DefaultItems.SaveAsImage />
            <MainMenu.DefaultItems.ClearCanvas />
            <MainMenu.DefaultItems.ChangeCanvasBackground />
            <MainMenu.DefaultItems.Help />
          </MainMenu>
        </Excalidraw>
      )}
      {outline && (
        <div className="page-outline" style={outline}>
          <span className="page-outline-label">
            {deck.aspect} · {page.width}×{page.height}
          </span>
        </div>
      )}
      <button type="button" className="fit-btn" onClick={fit} title="Fit the view to the slide page">
        Fit page
      </button>
    </div>
  )
}
