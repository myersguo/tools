// Copy Excalidraw's font assets into public/ so the editor and exported
// slides work offline (Excalidraw otherwise fetches fonts from a CDN).
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const src = resolve(root, 'node_modules/@excalidraw/excalidraw/dist/prod/fonts')
const dest = resolve(root, 'public/excalidraw-assets/fonts')

if (!existsSync(src)) {
  console.warn('[copy-assets] Excalidraw fonts not found, skipping:', src)
  process.exit(0)
}
rmSync(dest, { recursive: true, force: true })
mkdirSync(dest, { recursive: true })
cpSync(src, dest, { recursive: true })
console.log('[copy-assets] fonts copied to', dest)
