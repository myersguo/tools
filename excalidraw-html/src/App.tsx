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
  saveDeckToStorage,
  updateSlide,
} from './core/deck'
import { buildDeckHtml } from './core/exportHtml'
import { deckToSvgs, slideToSvg } from './core/exportSvg'
import { download, exportDeckJson, importDeckFromFile, safeFilename, slideToExcalidrawFile } from './core/files'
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
      if (!saveDeckToStorage(deck)) notify('自动保存失败（可能是图片过大），请手动导出项目文件备份', 'error')
    }, 800)
    return () => window.clearTimeout(t)
  }, [deck, notify])

  useEffect(() => {
    document.title = `${deck.title || '未命名'} · Excalidraw Slides`
  }, [deck.title])

  useEffect(() => {
    if (!menuOpen) return
    const close = () => setMenuOpen(false)
    window.addEventListener('click', close)
    return () => window.removeEventListener('click', close)
  }, [menuOpen])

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
    if (hasContent && !window.confirm(`删除第 ${index + 1} 页？此操作不可撤销。`)) return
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
      notify(`${label}失败：${err instanceof Error ? err.message : String(err)}`, 'error')
    } finally {
      setBusy(null)
    }
  }

  const exportHtml = () =>
    withBusy('导出 HTML', async () => {
      const svgs = await deckToSvgs(deck)
      const html = buildDeckHtml(deck, svgs, { embedData })
      download(`${safeFilename(deck.title)}.html`, html, 'text/html')
      notify(`已导出 ${deck.slides.length} 页 HTML 幻灯片`)
    })

  const exportJson = () => {
    download(`${safeFilename(deck.title)}.slides.json`, exportDeckJson(deck), 'application/json')
    notify('已导出项目文件')
  }

  const exportSvg = () =>
    withBusy('导出 SVG', async () => {
      const svg = await slideToSvg(current, deck)
      download(`${safeFilename(deck.title)}-${currentIndex + 1}.svg`, svg, 'image/svg+xml')
    })

  const exportExcalidraw = () => {
    download(`${safeFilename(deck.title)}-${currentIndex + 1}.excalidraw`, slideToExcalidrawFile(current), 'application/json')
  }

  const startPreview = () =>
    withBusy('生成预览', async () => {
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
      notify(err instanceof ImportError ? err.message : `导入失败：${String(err)}`, 'error')
    }
  }

  const applyImport = (mode: 'replace' | 'append') => {
    if (!pendingImport) return
    if (mode === 'replace') {
      setDeck(pendingImport)
      setCurrentId(pendingImport.slides[0].id)
      notify(`已导入 ${pendingImport.slides.length} 页（替换）`)
    } else {
      const merged = appendDeck(deck, pendingImport)
      setDeck(merged)
      setCurrentId(merged.slides[deck.slides.length].id)
      notify(`已追加 ${pendingImport.slides.length} 页`)
    }
    setPendingImport(null)
  }

  const newDeck = () => {
    if (!window.confirm('新建演示文稿将清空当前内容（建议先导出备份）。继续？')) return
    const d = createDeck()
    setDeck(d)
    setCurrentId(d.slides[0].id)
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
          placeholder="演示文稿标题"
          aria-label="演示文稿标题"
        />
        <label className="aspect">
          比例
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
        <button type="button" className="btn" onClick={newDeck}>
          新建
        </button>
        <button type="button" className="btn" onClick={() => fileInput.current?.click()}>
          导入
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
            导出 ▾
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
                <b>HTML 幻灯片</b>
                <small>独立单文件，浏览器直接放映</small>
              </button>
              <label className="menu-check">
                <input type="checkbox" checked={embedData} onChange={(e) => setEmbedData(e.target.checked)} />
                嵌入可编辑数据（可再次导入）
              </label>
              <hr />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false)
                  exportJson()
                }}
              >
                <b>项目文件 (.slides.json)</b>
                <small>完整保存，可导入继续编辑</small>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false)
                  exportSvg()
                }}
              >
                <b>当前页 SVG</b>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false)
                  exportExcalidraw()
                }}
              >
                <b>当前页 .excalidraw</b>
              </button>
            </div>
          )}
        </div>
        <button type="button" className="btn primary" onClick={startPreview} disabled={!!busy}>
          ▶ 放映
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
            <span className="notes-label">第 {slideCountLabel} 页 · 备注</span>
            <textarea
              value={noteValue}
              placeholder="本页演讲备注（放映时按 N 显示）"
              rows={2}
              onChange={(e) => setDeck((d) => updateSlide(d, current.id, { notes: e.target.value }))}
            />
          </div>
        </main>
      </div>

      {busy && <div className="busy">{busy}中…</div>}
      {toast && <div className={`toast ${toast.kind}`}>{toast.text}</div>}

      {pendingImport && (
        <div className="modal-backdrop" onClick={() => setPendingImport(null)}>
          <div className="modal" role="dialog" aria-label="导入" onClick={(e) => e.stopPropagation()}>
            <h3>导入 {pendingImport.slides.length} 页幻灯片</h3>
            <p>《{pendingImport.title}》— 请选择导入方式：</p>
            <div className="modal-actions">
              <button type="button" className="btn" onClick={() => setPendingImport(null)}>
                取消
              </button>
              <button type="button" className="btn" onClick={() => applyImport('append')}>
                追加到末尾
              </button>
              <button type="button" className="btn primary" onClick={() => applyImport('replace')}>
                替换当前文稿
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
