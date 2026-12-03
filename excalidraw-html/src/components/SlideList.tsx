import { useEffect, useRef, useState } from 'react'
import { slideSignature } from '../core/deck'
import { slideToSvg, svgToDataUrl } from '../core/exportSvg'
import { pageSize } from '../core/deck'
import type { Deck, Slide } from '../core/types'

function Thumb({ slide, deck }: { slide: Slide; deck: Deck }) {
  const [url, setUrl] = useState<string | null>(null)
  const sig = `${slideSignature(slide)}|${deck.aspect}`
  const latest = useRef({ slide, deck })
  latest.current = { slide, deck }

  useEffect(() => {
    let cancelled = false
    const t = window.setTimeout(async () => {
      try {
        const { slide: s, deck: d } = latest.current
        const svg = await slideToSvg(s, d, { thumbnail: true })
        if (!cancelled) setUrl(svgToDataUrl(svg))
      } catch (err) {
        console.warn('thumbnail failed', err)
      }
    }, 350)
    return () => {
      cancelled = true
      window.clearTimeout(t)
    }
  }, [sig])

  const { width, height } = pageSize(deck)
  return (
    <div className="thumb" style={{ aspectRatio: `${width} / ${height}`, background: slide.background }}>
      {url && <img src={url} alt="" draggable={false} />}
    </div>
  )
}

interface Props {
  deck: Deck
  currentId: string
  onSelect: (id: string) => void
  onAdd: (afterIndex: number) => void
  onDuplicate: (index: number) => void
  onDelete: (index: number) => void
  onMove: (from: number, to: number) => void
}

export default function SlideList({ deck, currentId, onSelect, onAdd, onDuplicate, onDelete, onMove }: Props) {
  const [dragFrom, setDragFrom] = useState<number | null>(null)
  const [dragOver, setDragOver] = useState<number | null>(null)
  const asideRef = useRef<HTMLElement>(null)

  // Keep the active slide visible and preserve sidebar focus during keyboard navigation.
  useEffect(() => {
    const aside = asideRef.current
    if (!aside) return
    const activeBtn = aside.querySelector<HTMLButtonElement>('.slide-item.active .slide-select')
    if (!activeBtn) return
    activeBtn.scrollIntoView({ block: 'nearest' })
    if (aside.contains(document.activeElement) && document.activeElement !== activeBtn) {
      activeBtn.focus({ preventScroll: true })
    }
  }, [currentId])

  return (
    <aside className="slide-list" aria-label="Slides" ref={asideRef}>
      <ol>
        {deck.slides.map((slide, i) => (
          <li
            key={slide.id}
            className={[
              'slide-item',
              slide.id === currentId ? 'active' : '',
              dragOver === i && dragFrom !== null && dragFrom !== i ? (dragFrom < i ? 'drop-after' : 'drop-before') : '',
            ].join(' ')}
            draggable
            onDragStart={(e) => {
              setDragFrom(i)
              e.dataTransfer.effectAllowed = 'move'
              e.dataTransfer.setData('text/plain', String(i))
            }}
            onDragOver={(e) => {
              e.preventDefault()
              if (dragOver !== i) setDragOver(i)
            }}
            onDrop={(e) => {
              e.preventDefault()
              if (dragFrom !== null) onMove(dragFrom, i)
              setDragFrom(null)
              setDragOver(null)
            }}
            onDragEnd={() => {
              setDragFrom(null)
              setDragOver(null)
            }}
          >
            <button type="button" className="slide-select" onClick={() => onSelect(slide.id)} aria-label={`Slide ${i + 1}`}>
              <span className="slide-no">{i + 1}</span>
              <Thumb slide={slide} deck={deck} />
            </button>
            <div className="slide-actions">
              <button type="button" title="Move up" disabled={i === 0} onClick={() => onMove(i, i - 1)}>
                ↑
              </button>
              <button type="button" title="Move down" disabled={i === deck.slides.length - 1} onClick={() => onMove(i, i + 1)}>
                ↓
              </button>
              <button type="button" title="Duplicate slide" onClick={() => onDuplicate(i)}>
                ⧉
              </button>
              <button type="button" title="Delete slide" className="danger" onClick={() => onDelete(i)}>
                ✕
              </button>
            </div>
          </li>
        ))}
      </ol>
      <button
        type="button"
        className="add-slide"
        onClick={() => onAdd(deck.slides.findIndex((s) => s.id === currentId))}
      >
        + Add slide
      </button>
    </aside>
  )
}
