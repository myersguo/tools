import { useEffect, useRef } from 'react'

interface Props {
  html: string
  onClose: (index?: number) => void
}

/** Full-screen slideshow: the exact exported HTML, rendered in an iframe. */
export default function Preview({ html, onClose }: Props) {
  const frame = useRef<HTMLIFrameElement>(null)

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source === frame.current?.contentWindow && e.data?.type === 'excalidraw-html:close') {
        onClose(typeof e.data.index === 'number' ? e.data.index : undefined)
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [onClose])

  return (
    <div className="preview" role="dialog" aria-label="Slideshow">
      <iframe
        ref={frame}
        title="Slideshow"
        srcDoc={html}
        allow="fullscreen"
        onLoad={() => frame.current?.contentWindow?.focus()}
      />
      <button type="button" className="preview-close" onClick={() => onClose()} title="Exit slideshow (Esc)">
        ✕ Exit slideshow
      </button>
    </div>
  )
}
