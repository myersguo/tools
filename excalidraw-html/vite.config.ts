import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: './',
  define: {
    'process.env.IS_PREACT': JSON.stringify('false'),
  },
  test: {
    environment: 'jsdom',
  },
})
