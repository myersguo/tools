import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './styles/index.css'

// Serve Excalidraw fonts from our own origin (copied by scripts/copy-assets.mjs)
// unless a host bundle (e.g. Miaobi single-file CDN build) already configured it.
window.EXCALIDRAW_ASSET_PATH ??= new URL(`${import.meta.env.BASE_URL}excalidraw-assets/`, window.location.href).href

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
