/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Django runs on :8000 in development (python manage.py runserver). In production nginx
// serves the built files and the Ingress sends /api, /admin, /static and /swagger to Django,
// so the app always calls the API on its own origin.
const API_TARGET = process.env.API_TARGET ?? 'http://127.0.0.1:8000'
const proxy = Object.fromEntries(
  ['/api', '/static', '/admin', '/swagger', '/media'].map((path) => [
    path,
    { target: API_TARGET, changeOrigin: false },
  ]),
)

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    // Fonts stay separate files: the CSP has font-src 'self', which blocks data: URIs
    // (small font subsets would otherwise be inlined into the CSS).
    assetsInlineLimit: (file) => (/\.woff2?$/.test(file) ? false : undefined),
  },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: { proxy },
  preview: { proxy },
  // No manual chunks: lazy routes already keep the map (Leaflet) and charts (Recharts)
  // out of the start-up bundle; manual chunks pulled shared code into the home page.
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: false,
    coverage: {
      provider: 'v8',
      include: ['src/**'],
      exclude: ['src/api/schema.d.ts', 'src/components/ui/**', 'src/test/**', 'src/**/*.test.*'],
    },
  },
})
