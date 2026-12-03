// Build a single standalone HTML file for Miaobi (Magic Builder) where large
// third-party packages (React, Excalidraw, jsPDF) load from CDN via importmap.
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'
import react from '@vitejs/plugin-react'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = resolve(root, 'dist-miaobi')

const EXCALIDRAW_VERSION = '0.18.1'
const REACT_VERSION = '19.2.0'
const JSPDF_VERSION = '4.2.1'

const EXTERNALS = [
  'react',
  'react/jsx-runtime',
  'react-dom',
  'react-dom/client',
  '@excalidraw/excalidraw',
  '@excalidraw/excalidraw/index.css',
  'jspdf',
]

rmSync(outDir, { recursive: true, force: true })

await build({
  root,
  configFile: false,
  plugins: [react()],
  define: {
    'process.env.IS_PREACT': JSON.stringify('false'),
  },
  build: {
    outDir,
    emptyOutDir: true,
    cssCodeSplit: false,
    assetsInlineLimit: 0,
    rollupOptions: {
      input: resolve(root, 'src/main.tsx'),
      external: EXTERNALS,
      output: {
        format: 'es',
        entryFileNames: 'app.js',
        assetFileNames: 'app.[ext]',
        inlineDynamicImports: true,
      },
    },
  },
})

let js = readFileSync(resolve(outDir, 'app.js'), 'utf-8')
const css = readFileSync(resolve(outDir, 'app.css'), 'utf-8')

// CSS is loaded via <link rel="stylesheet"> from jsDelivr CDN.
js = js.replace(/import\s*["']@excalidraw\/excalidraw\/index\.css["']\s*;?/g, '')
// Prevent any literal "</script>" inside string templates (e.g. exportHtml.ts)
// from closing the enclosing <script type="module"> tag.
js = js.replace(/<\/script/gi, '<\\/script')

const importMap = {
  imports: {
    react: `https://esm.sh/react@${REACT_VERSION}`,
    'react/jsx-runtime': `https://esm.sh/react@${REACT_VERSION}/jsx-runtime`,
    'react-dom': `https://esm.sh/react-dom@${REACT_VERSION}`,
    'react-dom/client': `https://esm.sh/react-dom@${REACT_VERSION}/client`,
    '@excalidraw/excalidraw': `https://esm.sh/@excalidraw/excalidraw@${EXCALIDRAW_VERSION}?external=react,react-dom`,
    jspdf: `https://esm.sh/jspdf@${JSPDF_VERSION}`,
  },
}

const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="description" content="Build HTML slide decks where every page is an Excalidraw board. Multi-page, present, import and export." />
  <meta name="theme-color" content="#F0F0EB" />
  <title>Excalidraw Slides</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@excalidraw/excalidraw@${EXCALIDRAW_VERSION}/dist/prod/index.css" />
  <style>${css}</style>
  <script type="importmap">${JSON.stringify(importMap)}</script>
  <script>
    window.process = window.process || { env: { IS_PREACT: 'false' } };
    window.EXCALIDRAW_ASSET_PATH = 'https://cdn.jsdelivr.net/npm/@excalidraw/excalidraw@${EXCALIDRAW_VERSION}/dist/prod/';
  </script>
</head>
<body>
  <div id="root"></div>
  <script type="module">${js}</script>
</body>
</html>
`

const htmlPath = resolve(outDir, 'excalidraw-slides.html')
writeFileSync(htmlPath, html, 'utf-8')
console.log(`[build-miaobi] Wrote ${(html.length / 1024).toFixed(1)} KB -> ${htmlPath}`)
