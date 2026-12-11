import { BookOpenText, MapPinned, Search, Sparkles, Ticket } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { toast } from '@/lib/toast'

import { ApiError } from '@/api/client'
import { useAuth } from '@/auth/useAuth'
import { GithubIcon } from '@/components/common/GithubIcon'
import { GITHUB_URL } from '@/components/layout/Footer'
import { DestinationCard } from '@/components/home/DestinationCard'
import { SearchForm } from '@/components/search/SearchForm'
import { Button } from '@/components/ui/button'
import { DESTINATIONS } from '@/data/destinations'
import { revealClasses, useInView } from '@/lib/inView'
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
          <p className="mb-3 inline-flex animate-in items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-sm font-medium text-white/90 ring-1 ring-white/20 duration-500 fade-in">
            <Sparkles className="size-4 text-highlight" aria-hidden />
            {t('home.eyebrow')}
          </p>
          {/* Heading and lead are the LCP candidates: no entry animation on them. */}
          <h1 className="max-w-3xl text-4xl font-extrabold sm:text-6xl">{t('home.title')}</h1>
          <p className="mt-4 max-w-2xl text-lg text-white/85">{t('home.lead')}</p>
          <div className="animate-in duration-500 fade-in slide-in-from-bottom-3">
            <SearchForm
              className="mt-8"
              onSearch={(value) => navigate(`/flights?${writeSearch(value)}`)}
            />
          </div>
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
            {STEPS.map(({ key, icon }, index) => (
              <Step key={key} stepKey={key} icon={icon} index={index} />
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

function Step({
  stepKey,
  icon: Icon,
  index,
}: {
  stepKey: (typeof STEPS)[number]['key']
  icon: (typeof STEPS)[number]['icon']
  index: number
}) {
  const { t } = useTranslation()
  const [ref, inView] = useInView<HTMLLIElement>()
  return (
    <li
      ref={ref}
      style={{ transitionDelay: `${index * 80}ms` }}
      className={`rounded-2xl border bg-card p-6 ${revealClasses(inView)}`}
    >
      <span className="mb-4 flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground">
          <Icon className="size-5" aria-hidden />
        </span>
        <span className="font-mono text-sm text-muted-foreground">0{index + 1}</span>
      </span>
      <h3 className="text-lg font-semibold">{t(`home.steps.${stepKey}.title`)}</h3>
      <p className="mt-1 text-muted-foreground">{t(`home.steps.${stepKey}.body`)}</p>
    </li>
  )
}

/** Dotted world-ish grid and a flight path drawn across the hero; decorative only. */
function HeroBackdrop() {
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-40" aria-hidden>
      <defs>
        <pattern id="hero-dots" width="22" height="22" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.2" fill="white" fillOpacity="0.25" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#hero-dots)" />
      <path
        d="M -40 360 C 300 80, 700 60, 1400 220"
        pathLength={1}
        fill="none"
        stroke="white"
        strokeOpacity="0.5"
        strokeWidth="2"
        className="animate-draw"
      />
    </svg>
  )
}
