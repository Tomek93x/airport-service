import { motion } from 'framer-motion'
import { BookOpenText, MapPinned, Search, Sparkles, Ticket } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'

import { ApiError } from '@/api/client'
import { useAuth } from '@/auth/useAuth'
import { GithubIcon } from '@/components/common/GithubIcon'
import { GITHUB_URL } from '@/components/layout/Footer'
import { DestinationCard } from '@/components/home/DestinationCard'
import { SearchForm } from '@/components/search/SearchForm'
import { Button } from '@/components/ui/button'
import { DESTINATIONS } from '@/data/destinations'
import { writeSearch } from '@/lib/searchParams'

const STEPS = [
  { key: 'search', icon: Search },
  { key: 'seat', icon: MapPinned },
  { key: 'book', icon: Ticket },
] as const

export default function HomePage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { status, startGuest } = useAuth()
  const [starting, setStarting] = useState(false)

  const tryDemo = async () => {
    setStarting(true)
    try {
      if (status !== 'authenticated') {
        await startGuest()
        toast.success(t('auth.guestStarted'))
      }
      navigate('/flights')
    } catch (error) {
      toast.error(
        error instanceof ApiError && error.status === 429
          ? t('errors.rateLimited')
          : t('errors.generic'),
      )
    } finally {
      setStarting(false)
    }
  }

  return (
    <>
      <section className="relative overflow-hidden bg-gradient-to-br from-hero-from to-hero-to text-white">
        <HeroBackdrop />
        <div className="relative mx-auto max-w-6xl px-4 pt-14 pb-10 sm:pt-20 sm:pb-16">
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-sm font-medium text-white/90 ring-1 ring-white/20"
          >
            <Sparkles className="size-4 text-highlight" aria-hidden />
            {t('home.eyebrow')}
          </motion.p>
          <motion.h1
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className="max-w-3xl text-4xl font-extrabold sm:text-6xl"
          >
            {t('home.title')}
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mt-4 max-w-2xl text-lg text-white/85"
          >
            {t('home.lead')}
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
          >
            <SearchForm
              className="mt-8"
              onSearch={(value) => navigate(`/flights?${writeSearch(value)}`)}
            />
          </motion.div>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button
              size="lg"
              onClick={tryDemo}
              disabled={starting}
              className="bg-highlight text-highlight-foreground shadow-lg hover:bg-highlight/90"
            >
              <Sparkles aria-hidden /> {t('auth.tryDemo')}
            </Button>
            <p className="max-w-sm text-sm text-white/80">{t('auth.tryDemoHint')}</p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14" aria-labelledby="popular-heading">
        <h2 id="popular-heading" className="text-3xl font-bold">
          {t('home.popular')}
        </h2>
        <p className="mt-1 text-muted-foreground">{t('home.popularLead')}</p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {DESTINATIONS.map((destination, index) => (
            <DestinationCard key={destination.code} destination={destination} index={index} />
          ))}
        </div>
      </section>

      <section className="border-y bg-muted/40" aria-labelledby="how-heading">
        <div className="mx-auto max-w-6xl px-4 py-14">
          <h2 id="how-heading" className="text-3xl font-bold">
            {t('home.howTitle')}
          </h2>
          <p className="mt-2 max-w-3xl text-muted-foreground">{t('home.howLead')}</p>
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            {STEPS.map(({ key, icon: Icon }, index) => (
              <motion.li
                key={key}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.08 }}
                className="rounded-2xl border bg-card p-6"
              >
                <span className="mb-4 flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <span className="font-mono text-sm text-muted-foreground">0{index + 1}</span>
                </span>
                <h3 className="text-lg font-semibold">{t(`home.steps.${key}.title`)}</h3>
                <p className="mt-1 text-muted-foreground">{t(`home.steps.${key}.body`)}</p>
              </motion.li>
            ))}
          </ol>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild variant="default">
              <a href="/swagger/">
                <BookOpenText aria-hidden /> {t('home.swagger')}
              </a>
            </Button>
            <Button asChild variant="outline">
              <a href={GITHUB_URL} target="_blank" rel="noreferrer">
                <GithubIcon /> {t('home.github')}
              </a>
            </Button>
            <Button asChild variant="ghost">
              <Link to="/stats">{t('home.stats')}</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  )
}

/** Dotted world-ish grid and a dashed flight path; decorative only. */
function HeroBackdrop() {
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-40" aria-hidden>
      <defs>
        <pattern id="hero-dots" width="22" height="22" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.2" fill="white" fillOpacity="0.25" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#hero-dots)" />
      <motion.path
        d="M -40 360 C 300 80, 700 60, 1400 220"
        fill="none"
        stroke="white"
        strokeOpacity="0.5"
        strokeWidth="2"
        strokeDasharray="6 10"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 2.2, ease: 'easeInOut' }}
      />
    </svg>
  )
}
