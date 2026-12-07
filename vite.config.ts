import path from 'node:path'

import { lingui } from '@lingui/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { configDefaults, defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig(() => ({
  plugins: [react(), lingui({ macroTransform: true }), tailwindcss()],
  build: {
    sourcemap: true,
  },
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, './src') },
  },
  test: {
    globals: true,
    exclude: [...configDefaults.exclude, 'e2e/**'],
  },
}))
