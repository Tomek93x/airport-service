/**
 * Build-time prerendering (server entry, see scripts/prerender.mjs): renders a route to
 * HTML with the same providers and routes as the browser, which then hydrates it.
 */
import { StrictMode } from 'react'
import { prerender } from 'react-dom/static'
import { createStaticHandler, createStaticRouter, StaticRouterProvider } from 'react-router'

import i18n, { documentMeta, type Language } from './i18n'
import { Providers } from './providers'
import { routes } from './routes'

export { documentMeta }

export async function render(path: string, language: Language) {
  await i18n.changeLanguage(language)
  const { query, dataRoutes } = createStaticHandler(routes)
  const context = await query(new Request(new URL(path, 'http://localhost')))
  if (context instanceof Response) throw new Error(`${path}: unexpected ${context.status}`)
  const router = createStaticRouter(dataRoutes, context)
  const { prelude } = await prerender(
    <StrictMode>
      <Providers>
        {/* hydrate={false}: no inline script with router state (CSP: script-src 'self'). */}
        <StaticRouterProvider router={router} context={context} hydrate={false} />
      </Providers>
    </StrictMode>,
    // Everything inline, in order: large Suspense boundaries are otherwise moved to the end
    // and revealed by inline scripts, which the CSP (script-src 'self') blocks.
    { progressiveChunkSize: Number.MAX_SAFE_INTEGER },
  )
  return new Response(prelude).text()
}
