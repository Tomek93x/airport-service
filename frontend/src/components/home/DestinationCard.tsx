import { ArrowUpRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import type { Destination } from '@/data/destinations'
import { revealClasses, useInView } from '@/lib/inView'
import { writeSearch } from '@/lib/searchParams'

// Card width: one column on phones, two from 640 px, three in the 72rem container from 1024 px.
const SIZES =
  '(min-width: 1024px) 363px, (min-width: 640px) calc(50vw - 1.5rem), calc(100vw - 2rem)'
const srcSet = (image: string, format: 'avif' | 'webp') =>
  `${image}-480.${format} 480w, ${image}.${format} 800w`

export function DestinationCard({
  destination,
  index,
}: {
  destination: Destination
  index: number
}) {
  const { t, i18n } = useTranslation()
  const language = i18n.language === 'en' ? 'en' : 'pl'
  const { credit } = destination
  const [ref, inView] = useInView<HTMLElement>('-40px')
  return (
    <article
      ref={ref}
      style={{ transitionDelay: `${index * 50}ms` }}
      className={`group relative overflow-hidden rounded-2xl bg-muted shadow-sm ${revealClasses(inView)}`}
    >
      <Link
        to={`/flights?${writeSearch({ from: 'WAW', to: destination.code })}`}
        className="block focus-visible:outline-offset-[-4px]"
      >
        {/* AVIF where supported (about 40% smaller), WebP otherwise. */}
        <picture>
          <source type="image/avif" srcSet={srcSet(destination.image, 'avif')} sizes={SIZES} />
          <img
            src={`${destination.image}.webp`}
            srcSet={srcSet(destination.image, 'webp')}
            sizes={SIZES}
            alt=""
            width={800}
            height={520}
            loading="lazy"
            decoding="async"
            fetchPriority="low"
            className="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </picture>
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-4 text-white">
          <div>
            <p className="text-xs font-medium tracking-wider text-white/80 uppercase">
              {destination.country[language]} · {destination.code}
            </p>
            <h3 className="text-2xl font-bold">{destination.city[language]}</h3>
            <p className="text-sm text-white/85">{t('home.fromWarsaw')}</p>
          </div>
          <span className="grid size-9 place-items-center rounded-full bg-white/20 backdrop-blur transition group-hover:bg-white group-hover:text-black">
            <ArrowUpRight className="size-4" aria-hidden />
          </span>
        </div>
      </Link>
      <p className="absolute top-2 right-2 max-w-[85%] truncate rounded-full bg-black/55 px-2 py-0.5 text-[10px] text-white/90">
        {t('home.photo')}:{' '}
        <a
          href={credit.page}
          target="_blank"
          rel="noreferrer"
          className="underline-offset-2 hover:underline"
        >
          {credit.author}
        </a>
        ,{' '}
        <a
          href={credit.licence_url}
          target="_blank"
          rel="noreferrer license"
          className="underline-offset-2 hover:underline"
        >
          {credit.licence}
        </a>
      </p>
    </article>
  )
}
