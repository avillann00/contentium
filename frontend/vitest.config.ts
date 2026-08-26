import react from '@vitejs/plugin-react'
import path from 'path'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  esbuild: {
    jsx: 'automatic',
  },
  test: {
    // 'threads' (the default) hangs with jsdom + rejected-promise handling in this
    // setup; 'forks' runs the same suite cleanly.
    pool: 'forks',
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    globals: true,
    env: {
      NEXT_PUBLIC_API_URL: 'http://localhost:8000',
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './'),
    },
  },
})
