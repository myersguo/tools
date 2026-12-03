#!/usr/bin/env python3
"""Render an Excalidraw Slides deck (.slides.json) into a standalone Present HTML file.

The generated HTML:
  - Uses CDN-hosted @excalidraw/excalidraw (ESM via esm.sh + font assets via jsDelivr)
    to render every slide to exact page-clipped SVG in the browser.
  - Embeds the full editable .slides.json payload inside
    <script type="application/json" id="excalidraw-html-deck-data">, so the HTML
    file can also be re-imported directly into the excalidraw-html editor.
  - Includes full slideshow controls: keyboard navigation, Overview grid (G),
    speaker notes (N), fullscreen (F), print/PDF (P), touch swipe, wheel, and URL hash.
"""

from __future__ import annotations

import html as html_lib
import json
import sys
from pathlib import Path
from typing import Any

from deck_builder import ASPECTS

DATA_SCRIPT_ID = "excalidraw-html-deck-data"
EXCALIDRAW_VERSION = "0.18.1"
EXCALIDRAW_ESM_CDN = f"https://esm.sh/@excalidraw/excalidraw@{EXCALIDRAW_VERSION}"
EXCALIDRAW_ASSET_CDN = f"https://cdn.jsdelivr.net/npm/@excalidraw/excalidraw@{EXCALIDRAW_VERSION}/dist/prod/"


def _json_for_script(value: Any) -> str:
    return (
        json.dumps(value, ensure_ascii=False)
        .replace("<", "\\u003c")
        .replace(">", "\\u003e")
        .replace("&", "\\u0026")
        .replace("\u2028", "\\u2028")
        .replace("\u2029", "\\u2029")
    )


VIEWER_CSS = """
*{box-sizing:border-box}
html,body{margin:0;height:100%;background:#111;color:#f0f0eb;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;overflow:hidden}
.loading{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:#111;color:#f0f0eb;z-index:20;font-size:15px}
.loading[hidden]{display:none}
.loading .spinner{width:28px;height:28px;border:3px solid rgba(255,255,255,.2);border-top-color:#8f88e5;border-radius:50%;animation:spin .8s linear infinite}
.loading.error .spinner{display:none}
.loading.error{color:#fda4af;padding:24px;text-align:center;max-width:560px;margin:auto}
@keyframes spin{to{transform:rotate(360deg)}}
.deck{position:fixed;inset:0;display:flex;align-items:center;justify-content:center}
.slide{position:absolute;width:min(100vw,calc(100vh * __W__ / __H__));aspect-ratio:__W__ / __H__;opacity:0;visibility:hidden;transition:opacity .25s ease;background:#fff;box-shadow:0 10px 40px rgba(0,0,0,.5)}
.slide.active{opacity:1;visibility:visible}
.slide svg{display:block;width:100%;height:100%}
.notes{display:none}
.notes-panel{position:fixed;left:0;right:0;bottom:0;max-height:32vh;overflow:auto;padding:14px 22px 64px;background:rgba(25,25,25,.94);font-size:16px;line-height:1.6;white-space:pre-wrap;z-index:6;border-top:1px solid #333}
.notes-panel[hidden]{display:none}
.progress{position:fixed;left:0;right:0;top:0;height:3px;z-index:7;background:rgba(255,255,255,.08)}
.progress i{display:block;height:100%;width:0;background:#334BFA;transition:width .25s ease}
.controls{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);display:flex;align-items:center;gap:6px;padding:6px 10px;border-radius:999px;background:rgba(25,25,25,.82);backdrop-filter:blur(8px);z-index:8;opacity:0;transition:opacity .2s ease;font-size:13px;user-select:none}
body:hover .controls,.controls:focus-within{opacity:1}
body.idle .controls{opacity:0}
body.idle{cursor:none}
.controls button{width:32px;height:32px;border:0;border-radius:50%;background:transparent;color:inherit;font-size:18px;cursor:pointer}
.controls button:hover{background:rgba(255,255,255,.14)}
.controls .sep{width:1px;height:18px;background:rgba(255,255,255,.2);margin:0 4px}
#counter{min-width:52px;text-align:center;font-variant-numeric:tabular-nums}
body.overview{overflow:auto}
body.overview .deck{position:static;display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:20px;padding:28px}
body.overview .slide{position:relative;width:100%;opacity:1;visibility:visible;cursor:pointer;outline:3px solid transparent;transition:outline-color .15s}
body.overview .slide:hover{outline-color:#334BFA}
body.overview .slide.active{outline-color:#CC785C}
@media print{
  @page{size:__W__px __H__px;margin:0}
  html,body{height:auto;overflow:visible;background:#fff}
  .controls,.progress,.notes-panel,.loading{display:none!important}
  .deck,body.overview .deck{position:static;display:block;padding:0}
  .slide,body.overview .slide{position:relative;width:__W__px;height:__H__px;opacity:1;visibility:visible;box-shadow:none;outline:0;page-break-after:always;break-after:page;transition:none}
}
""".strip()

VIEWER_JS = r"""
const SVG_NS = 'http://www.w3.org/2000/svg';
const ASPECTS = { '16:9': [1280, 720], '16:10': [1152, 720], '4:3': [960, 720] };

window.process = window.process || { env: { IS_PREACT: 'false' } };
window.EXCALIDRAW_ASSET_PATH = '__ASSET_CDN__';

const deckEl = document.getElementById('deck');
const loadingEl = document.getElementById('loading');
const loadingTextEl = document.getElementById('loading-text');
const counterEl = document.getElementById('counter');
const barEl = document.getElementById('bar');
const notesEl = document.getElementById('notes');
const body = document.body;

function initViewer(slides) {
  const n = slides.length;
  let cur = 0;
  function show(i, silent) {
    cur = Math.max(0, Math.min(n - 1, i));
    slides.forEach((s, k) => s.classList.toggle('active', k === cur));
    counterEl.textContent = `${cur + 1} / ${n}`;
    barEl.style.width = `${n > 1 ? (cur / (n - 1)) * 100 : 100}%`;
    const noteNode = slides[cur]?.querySelector('.notes');
    notesEl.textContent = noteNode ? noteNode.textContent : '(No notes for this slide)';
    if (!silent) {
      try { history.replaceState(null, '', '#' + (cur + 1)); } catch {}
    }
  }
  const next = () => show(cur + 1);
  const prev = () => show(cur - 1);
  function fullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
  }
  function toggleOverview(force) {
    const on = force === undefined ? !body.classList.contains('overview') : force;
    body.classList.toggle('overview', on);
    if (!on) window.scrollTo(0, 0);
    else slides[cur]?.scrollIntoView({ block: 'center' });
  }
  const toggleNotes = () => { notesEl.hidden = !notesEl.hidden; };
  function act(a) {
    if (a === 'next') next();
    else if (a === 'prev') prev();
    else if (a === 'overview') toggleOverview();
    else if (a === 'notes') toggleNotes();
    else if (a === 'fullscreen') fullscreen();
    else if (a === 'print') window.print();
  }
  document.getElementById('controls').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) act(b.getAttribute('data-act'));
  });
  slides.forEach((s, k) => s.addEventListener('click', () => {
    if (body.classList.contains('overview')) { show(k); toggleOverview(false); }
  }));
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    switch (e.key) {
      case 'ArrowRight': case 'ArrowDown': case 'PageDown': case ' ': case 'Enter':
        e.preventDefault(); next(); break;
      case 'ArrowLeft': case 'ArrowUp': case 'PageUp': case 'Backspace':
        e.preventDefault(); prev(); break;
      case 'Home': show(0); break;
      case 'End': show(n - 1); break;
      case 'f': case 'F': fullscreen(); break;
      case 'g': case 'G': toggleOverview(); break;
      case 'n': case 'N': toggleNotes(); break;
      case 'p': case 'P': window.print(); break;
      case 'Escape': if (body.classList.contains('overview')) toggleOverview(false); break;
    }
  });
  let tx = null;
  document.addEventListener('touchstart', (e) => { tx = e.touches[0].clientX; }, { passive: true });
  document.addEventListener('touchend', (e) => {
    if (tx === null) return;
    const dx = e.changedTouches[0].clientX - tx;
    tx = null;
    if (Math.abs(dx) > 50) dx < 0 ? next() : prev();
  });
  let wheelLock = false;
  document.addEventListener('wheel', (e) => {
    if (body.classList.contains('overview') || Math.abs(e.deltaY) < 30 || wheelLock) return;
    wheelLock = true;
    setTimeout(() => { wheelLock = false; }, 350);
    e.deltaY > 0 ? next() : prev();
  }, { passive: true });
  let idleT;
  function wake() {
    body.classList.remove('idle');
    clearTimeout(idleT);
    idleT = setTimeout(() => body.classList.add('idle'), 2500);
  }
  document.addEventListener('mousemove', wake);
  wake();
  const h = parseInt((location.hash || '').slice(1), 10);
  show(h > 0 ? h - 1 : 0, true);
  window.addEventListener('hashchange', () => {
    const v = parseInt((location.hash || '').slice(1), 10);
    if (v > 0) show(v - 1, true);
  });
}

async function boot() {
  try {
    const raw = document.getElementById('__DATA_ID__')?.textContent;
    if (!raw) throw new Error('Embedded deck data not found.');
    const deck = JSON.parse(raw);
    const [width, height] = ASPECTS[deck.aspect] || ASPECTS['16:9'];

    loadingTextEl.textContent = 'Loading Excalidraw renderer from CDN…';
    const { exportToSvg, getCommonBounds, restoreElements } = await import('__ESM_CDN__');

    const sections = [];
    const total = deck.slides.length;
    for (let i = 0; i < total; i += 1) {
      loadingTextEl.textContent = `Rendering slide ${i + 1} / ${total}…`;
      const slide = deck.slides[i];
      const bgColor = slide.background || '#ffffff';
      const elements = restoreElements(slide.elements || [], null).filter((el) => !el.isDeleted);
      const svg = await exportToSvg({
        elements,
        files: slide.files || {},
        exportPadding: 0,
        appState: { exportBackground: false, viewBackgroundColor: bgColor, exportWithDarkMode: false },
      });

      let originX = 0;
      let originY = 0;
      if (elements.length) {
        const [minX, minY] = getCommonBounds(elements);
        originX = -minX;
        originY = -minY;
      }
      svg.setAttribute('viewBox', `${originX} ${originY} ${width} ${height}`);
      svg.setAttribute('width', String(width));
      svg.setAttribute('height', String(height));
      svg.removeAttribute('style');
      svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');

      const bg = document.createElementNS(SVG_NS, 'rect');
      bg.setAttribute('x', String(originX));
      bg.setAttribute('y', String(originY));
      bg.setAttribute('width', String(width));
      bg.setAttribute('height', String(height));
      bg.setAttribute('fill', bgColor);
      const anchor = Array.from(svg.children).find((c) => !['defs', 'style', 'metadata', 'title'].includes(c.tagName));
      if (anchor) svg.insertBefore(bg, anchor);
      else svg.appendChild(bg);

      const section = document.createElement('section');
      section.className = 'slide';
      section.dataset.index = String(i);
      section.setAttribute('aria-label', `Slide ${i + 1}`);
      section.appendChild(svg);
      if (slide.notes && slide.notes.trim()) {
        const aside = document.createElement('aside');
        aside.className = 'notes';
        aside.textContent = slide.notes.trim();
        section.appendChild(aside);
      }
      deckEl.appendChild(section);
      sections.push(section);
    }

    loadingEl.hidden = true;
    initViewer(sections);
  } catch (err) {
    console.error(err);
    loadingEl.classList.add('error');
    loadingTextEl.textContent =
      `Failed to render Excalidraw slides (${err?.message || err}). ` +
      'Make sure you have internet access for the CDN, or import this HTML file directly into Excalidraw Slides.';
  }
}

boot();
""".strip()


def build_present_html(deck: dict[str, Any]) -> str:
    aspect = deck.get("aspect", "16:9")
    width, height = ASPECTS.get(aspect, ASPECTS["16:9"])
    title = str(deck.get("title") or "Slides")
    slide_count = len(deck.get("slides") or [])

    css = VIEWER_CSS.replace("__W__", str(width)).replace("__H__", str(height))
    js = (
        VIEWER_JS.replace("__DATA_ID__", DATA_SCRIPT_ID)
        .replace("__ESM_CDN__", EXCALIDRAW_ESM_CDN)
        .replace("__ASSET_CDN__", EXCALIDRAW_ASSET_CDN)
    )
    payload = _json_for_script(deck)

    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="excalidraw-slides-skill">
<title>{html_lib.escape(title)}</title>
<style>{css}</style>
</head>
<body>
<div class="loading" id="loading">
  <div class="spinner" aria-hidden="true"></div>
  <div id="loading-text">Loading slides…</div>
</div>
<main class="deck" id="deck"></main>
<div class="notes-panel" id="notes" hidden></div>
<div class="progress"><i id="bar"></i></div>
<nav class="controls" id="controls">
  <button type="button" data-act="prev" title="Previous (←)">‹</button>
  <span id="counter">1 / {slide_count}</span>
  <button type="button" data-act="next" title="Next (→)">›</button>
  <i class="sep"></i>
  <button type="button" data-act="overview" title="Overview (G)">▦</button>
  <button type="button" data-act="notes" title="Notes (N)">✎</button>
  <button type="button" data-act="fullscreen" title="Fullscreen (F)">⛶</button>
  <button type="button" data-act="print" title="Print / save as PDF (P)">⎙</button>
</nav>
<script type="application/json" id="{DATA_SCRIPT_ID}">{payload}</script>
<script type="module">{js}</script>
</body>
</html>
"""


def main(argv: list[str]) -> int:
    if len(argv) < 2:
        print("Usage: python3 export_html.py <input.slides.json> [-o output.html]", file=sys.stderr)
        return 2

    src = Path(argv[1])
    if not src.exists():
        print(f"File not found: {src}", file=sys.stderr)
        return 2

    if len(argv) >= 4 and argv[2] in ("-o", "--output"):
        dst = Path(argv[3])
    else:
        name = src.name
        if name.endswith(".slides.json"):
            name = name[: -len(".slides.json")] + ".html"
        else:
            name = src.stem + ".html"
        dst = src.with_name(name)

    deck = json.loads(src.read_text(encoding="utf-8"))
    dst.parent.mkdir(parents=True, exist_ok=True)
    dst.write_text(build_present_html(deck), encoding="utf-8")
    print(f"Wrote present HTML ({dst.stat().st_size} bytes) -> {dst}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
