import { motion } from 'framer-motion'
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
      <main id="main" tabIndex={-1} className="flex-1 pb-24 outline-none md:pb-0">
        {/* Fade in only: an exit animation ("wait" mode) can stall while the next lazy page
            suspends, leaving an invisible page. */}
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
        >
          <Suspense fallback={<PageSkeleton />}>
            <Outlet />
          </Suspense>
        </motion.div>
      </main>
      <Footer />
      <MobileNav />
      <ScrollRestoration />
    </div>
  )
}
