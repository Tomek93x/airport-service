/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { visualizer } from 'rollup-plugin-visualizer'
import { defineConfig, type Plugin } from 'vite'

// Django runs on :8000 in development (python manage.py runserver). In production nginx
// serves the built files and the Ingress sends /api, /admin, /static and /swagger to Django,
// so the app always calls the API on its own origin.
const API_TARGET = process.env.API_TARGET ?? 'http://127.0.0.1:8000'
const PROXIED = ['/api', '/static', '/admin', '/swagger', '/media']
const proxy = Object.fromEntries(
  PROXIED.map((path) => [path, { target: API_TARGET, changeOrigin: false }]),
)

/**
 * vite preview serves the build like nginx (nginx/default.conf): the prerendered home page
 * in the visitor's language at /, the empty app shell for every other page.
 */
function servePrerendered(): Plugin {
  return {
    name: 'serve-prerendered',
    configurePreviewServer(server) {
      server.middlewares.use((req, _res, next) => {
        const url = new URL(req.url ?? '/', 'http://localhost')
        const isPage =
          req.method === 'GET' &&
          req.headers.accept?.includes('text/html') &&
          !/\.\w+$/.test(url.pathname) &&
          !PROXIED.some((path) => url.pathname.startsWith(path))
        if (isPage) {
          const cookie = /(?:^|;\s*)airport_lang=(pl|en)/.exec(req.headers.cookie ?? '')?.[1]
          const header = req.headers['accept-language'] ?? ''
          const language = cookie ?? (header === '' || /^pl/i.test(header) ? 'pl' : 'en')
          const file =
            url.pathname !== '/'
              ? '/app.html'
              : language === 'en'
                ? '/index.en.html'
                : '/index.html'
          req.url = file + url.search
        }
        next()
      })
    },
  }
}

/** Preload the subset fonts (src/assets/fonts) used above the fold on every page. */
function preloadFonts(): Plugin {
  return {
    name: 'preload-fonts',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: (_html, { bundle }) =>
        Object.keys(bundle ?? {})
          .filter((file) => /^assets\/(inter|jakarta)-(latin|pl)-[\w-]{8}\.woff2$/.test(file))
          .sort()
          .map((file) => ({
            tag: 'link',
            attrs: {
              rel: 'preload',
              href: `/${file}`,
              as: 'font',
              type: 'font/woff2',
              crossorigin: '',
            },
            injectTo: 'head' as const,
          })),
    },
  }
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    servePrerendered(),
    preloadFonts(),
    // ANALYZE=1 npm run build: bundle map in bundle-stats.html (sizes after gzip/brotli).
    Boolean(process.env.ANALYZE) &&
      visualizer({ filename: 'bundle-stats.html', gzipSize: true, brotliSize: true }),
  ],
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
