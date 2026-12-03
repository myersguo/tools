import { DECK_FORMAT } from './types'
import { pageSize, serializeDeck } from './deck'
import type { Deck } from './types'

export const DATA_SCRIPT_ID = 'excalidraw-html-deck-data'

export interface BuildHtmlOptions {
  /** Embed the editable deck JSON so the file can be re-imported. Default true. */
  embedData?: boolean
  /** Slide index to open first. */
  startIndex?: number
  /** Built for the in-app preview iframe: Esc asks the parent to close. */
  embedded?: boolean
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** JSON that is safe inside a <script> element. */
export function jsonForScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

export function buildDeckHtml(deck: Deck, svgs: string[], opts: BuildHtmlOptions = {}): string {
  const { embedData = true, startIndex = 0, embedded = false } = opts
  const { width, height } = pageSize(deck)
  const title = deck.title || 'Slides'

  const sections = deck.slides
    .map((slide, i) => {
      const notes = slide.notes?.trim()
      return `<section class="slide" data-index="${i}" aria-label="Slide ${i + 1}">${svgs[i] ?? ''}${
        notes ? `<aside class="notes">${escapeHtml(notes)}</aside>` : ''
      }</section>`
    })
    .join('\n')

  const data = embedData
    ? `<script type="application/json" id="${DATA_SCRIPT_ID}">${jsonForScript({
        type: DECK_FORMAT,
        ...JSON.parse(serializeDeck(deck)),
      })}</script>`
    : ''

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="excalidraw-html">
<title>${escapeHtml(title)}</title>
<style>${VIEWER_CSS.replace(/__W__/g, String(width)).replace(/__H__/g, String(height))}</style>
</head>
<body data-start="${startIndex}" data-embedded="${embedded ? 1 : 0}">
<main class="deck" id="deck">
${sections}
</main>
<div class="notes-panel" id="notes" hidden></div>
<div class="progress"><i id="bar"></i></div>
<nav class="controls" id="controls">
  <button type="button" data-act="prev" title="Previous (←)">‹</button>
  <span id="counter">1 / ${deck.slides.length}</span>
  <button type="button" data-act="next" title="Next (→)">›</button>
  <i class="sep"></i>
  <button type="button" data-act="overview" title="Overview (G)">▦</button>
  <button type="button" data-act="notes" title="Notes (N)">✎</button>
  <button type="button" data-act="fullscreen" title="Fullscreen (F)">⛶</button>
  <button type="button" data-act="print" title="Print / save as PDF (P)">⎙</button>
</nav>
${data}
<script>${VIEWER_JS}</script>
</body>
</html>
`
}

/** Extract an editable deck from an HTML file produced by buildDeckHtml. Returns null when absent. */
export function extractDeckJsonFromHtml(html: string): string | null {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const node = doc.getElementById(DATA_SCRIPT_ID)
  return node?.textContent?.trim() || null
}

const VIEWER_CSS = `
*{box-sizing:border-box}
html,body{margin:0;height:100%;background:#111;color:#f0f0eb;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;overflow:hidden}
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
  .controls,.progress,.notes-panel{display:none!important}
  .deck,body.overview .deck{position:static;display:block;padding:0}
  .slide,body.overview .slide{position:relative;width:__W__px;height:__H__px;opacity:1;visibility:visible;box-shadow:none;outline:0;page-break-after:always;break-after:page;transition:none}
}
`

const VIEWER_JS = `
(function(){
  var slides=[].slice.call(document.querySelectorAll('.slide'));
  var n=slides.length,cur=0,body=document.body;
  var counter=document.getElementById('counter'),bar=document.getElementById('bar'),notes=document.getElementById('notes');
  var embedded=body.getAttribute('data-embedded')==='1';
  function show(i,silent){
    cur=Math.max(0,Math.min(n-1,i));
    slides.forEach(function(s,k){s.classList.toggle('active',k===cur)});
    counter.textContent=(cur+1)+' / '+n;
    bar.style.width=(n>1?cur/(n-1)*100:100)+'%';
    var a=slides[cur].querySelector('.notes');
    notes.textContent=a?a.textContent:'(No notes for this slide)';
    if(!silent&&!embedded)try{history.replaceState(null,'','#'+(cur+1))}catch(e){}
  }
  function next(){show(cur+1)} function prev(){show(cur-1)}
  function fullscreen(){
    var d=document,el=d.documentElement;
    if(d.fullscreenElement){d.exitFullscreen()}else if(el.requestFullscreen){el.requestFullscreen()}
  }
  function toggleOverview(force){
    var on=force===undefined?!body.classList.contains('overview'):force;
    body.classList.toggle('overview',on);
    if(!on)window.scrollTo(0,0); else slides[cur].scrollIntoView({block:'center'});
  }
  function toggleNotes(){notes.hidden=!notes.hidden}
  function act(a){
    if(a==='next')next();else if(a==='prev')prev();else if(a==='overview')toggleOverview();
    else if(a==='notes')toggleNotes();else if(a==='fullscreen')fullscreen();else if(a==='print')window.print();
  }
  document.getElementById('controls').addEventListener('click',function(e){
    var b=e.target.closest('button');if(b)act(b.getAttribute('data-act'));
  });
  slides.forEach(function(s,k){s.addEventListener('click',function(){
    if(body.classList.contains('overview')){show(k);toggleOverview(false)}
  })});
  document.addEventListener('keydown',function(e){
    if(e.metaKey||e.ctrlKey||e.altKey)return;
    switch(e.key){
      case 'ArrowRight':case 'ArrowDown':case 'PageDown':case ' ':case 'Enter':e.preventDefault();next();break;
      case 'ArrowLeft':case 'ArrowUp':case 'PageUp':case 'Backspace':e.preventDefault();prev();break;
      case 'Home':show(0);break;
      case 'End':show(n-1);break;
      case 'f':case 'F':fullscreen();break;
      case 'g':case 'G':toggleOverview();break;
      case 'n':case 'N':toggleNotes();break;
      case 'p':case 'P':window.print();break;
      case 'Escape':
        if(body.classList.contains('overview'))toggleOverview(false);
        else if(embedded)parent.postMessage({type:'excalidraw-html:close',index:cur},'*');
        break;
    }
  });
  var tx=null;
  document.addEventListener('touchstart',function(e){tx=e.touches[0].clientX},{passive:true});
  document.addEventListener('touchend',function(e){
    if(tx===null)return;var dx=e.changedTouches[0].clientX-tx;tx=null;
    if(Math.abs(dx)>50){dx<0?next():prev()}
  });
  document.addEventListener('wheel',function(e){
    if(body.classList.contains('overview'))return;
    if(Math.abs(e.deltaY)<30)return;
    if(wheelLock)return;wheelLock=true;setTimeout(function(){wheelLock=false},350);
    e.deltaY>0?next():prev();
  },{passive:true});
  var wheelLock=false,idleT;
  function wake(){body.classList.remove('idle');clearTimeout(idleT);idleT=setTimeout(function(){body.classList.add('idle')},2500)}
  document.addEventListener('mousemove',wake);wake();
  var start=parseInt(body.getAttribute('data-start')||'0',10)||0;
  var h=parseInt((location.hash||'').slice(1),10);
  if(!embedded&&h>0)start=h-1;
  window.addEventListener('hashchange',function(){var v=parseInt((location.hash||'').slice(1),10);if(v>0)show(v-1,true)});
  show(start,true);
})();
`
