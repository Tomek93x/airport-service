import { m } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import type { Destination } from '@/data/destinations'
import { writeSearch } from '@/lib/searchParams'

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
  return (
    <m.article
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ delay: index * 0.05, duration: 0.35 }}
      className="group relative overflow-hidden rounded-2xl bg-muted shadow-sm"
    >
      <Link
        to={`/flights?${writeSearch({ from: 'WAW', to: destination.code })}`}
        className="block focus-visible:outline-offset-[-4px]"
      >
        <img
          src={destination.image}
          srcSet={`${destination.image.replace('.webp', '-480.webp')} 480w, ${destination.image} 800w`}
          sizes="(min-width: 1024px) 368px, (min-width: 640px) 50vw, 100vw"
          alt=""
          width={800}
          height={520}
          loading="lazy"
          decoding="async"
          className="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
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
    </m.article>
  )
}
