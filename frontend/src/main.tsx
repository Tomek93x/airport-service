import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'

import i18n from './i18n'
import './index.css'
import { App } from './App'

const container = document.getElementById('root')!
const app = (
  <StrictMode>
    <App />
  </StrictMode>
)

// The home page arrives prerendered (scripts/prerender.mjs) in the language nginx picked;
// React takes over that HTML. Any other page, or a language the visitor has since
// switched to, renders from scratch.
if (container.dataset.prerendered === i18n.language && window.location.pathname === '/') {
  hydrateRoot(container, app)
} else {
  createRoot(container).render(app)
}
