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
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: { proxy },
  preview: { proxy },
  build: {
    rollupOptions: {
      output: {
        // Heavy libraries in their own chunks: the home page does not load the map or charts.
        manualChunks(id) {
          if (id.includes('node_modules/leaflet') || id.includes('react-leaflet')) return 'map'
          if (id.includes('node_modules/recharts') || id.includes('node_modules/d3-'))
            return 'charts'
          return undefined
        },
      },
    },
  },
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
