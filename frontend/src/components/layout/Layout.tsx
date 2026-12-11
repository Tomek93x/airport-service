import { Suspense } from 'react'
import { useTranslation } from 'react-i18next'
import { Outlet, ScrollRestoration, useLocation } from 'react-router'

import { Footer } from './Footer'
import { Header } from './Header'
import { MobileNav } from './MobileNav'
import { PageSkeleton } from './PageSkeleton'

export function Layout() {
  const { t } = useTranslation()
  const location = useLocation()
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        {t('nav.skip')}
      </a>
      <Header />
      <main id="main" tabIndex={-1} className="min-h-dvh flex-1 pb-24 outline-none md:pb-0">
        {/* CSS fade-in per route: visible from the first paint, no JS animation engine. */}
        <div key={location.pathname} className="animate-in duration-300 fade-in">
          <Suspense fallback={<PageSkeleton />}>
            <Outlet />
          </Suspense>
        </div>
      </main>
      <Footer />
      <MobileNav />
      <ScrollRestoration />
    </div>
  )
}
