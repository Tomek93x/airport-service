import { motion } from 'framer-motion'
import { Home, Search } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { Button } from '@/components/ui/button'

/** Full-page error in the airline style: a big gate-board code and a plane flying off. */
export function ErrorScreen({ code, title, body }: { code: string; title: string; body: string }) {
  const { t } = useTranslation()
  return (
    <section className="mx-auto flex max-w-2xl flex-col items-center px-4 py-20 text-center">
      <div className="relative mb-8 w-full max-w-sm">
        <svg viewBox="0 0 320 80" className="w-full text-muted-foreground/40" aria-hidden>
          <path
            d="M10 70 Q 160 -10 310 50"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeDasharray="5 7"
          />
        </svg>
        <motion.svg
          viewBox="0 0 24 24"
          className="absolute top-0 left-0 size-8 text-primary"
          initial={{ x: 0, y: 40, rotate: -30 }}
          animate={{ x: 280, y: 10, rotate: 15 }}
          transition={{ duration: 2.4, repeat: Infinity, repeatDelay: 1, ease: 'easeInOut' }}
          aria-hidden
        >
          <path
            fill="currentColor"
            d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"
            transform="rotate(90 12 12)"
          />
        </motion.svg>
      </div>
      <p className="rounded-lg bg-foreground px-4 py-1 font-mono text-4xl font-bold tracking-[0.3em] text-background">
        {code}
      </p>
      <h1 className="mt-6 text-3xl font-bold sm:text-4xl">{title}</h1>
      <p className="mt-3 text-muted-foreground">{body}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button asChild>
          <Link to="/">
            <Home aria-hidden /> {t('errors.home')}
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/flights">
            <Search aria-hidden /> {t('search.submit')}
          </Link>
        </Button>
      </div>
    </section>
  )
}
