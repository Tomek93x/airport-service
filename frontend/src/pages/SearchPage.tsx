import { ChevronLeft, ChevronRight, SearchX, SlidersHorizontal } from 'lucide-react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'

import { useFlights, useStats } from '@/api/hooks'
import { useSession } from '@/auth/useSession'
import { ErrorState, StateMessage } from '@/components/common/StateMessage'
import { Filters } from '@/components/search/Filters'
import { FlightCard, FlightCardSkeleton } from '@/components/search/FlightCard'
import { SearchForm } from '@/components/search/SearchForm'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import {
  ORDERINGS,
  readSearch,
  toApiSearch,
  writeSearch,
  type Ordering,
  type SearchState,
} from '@/lib/searchParams'

const PAGE_SIZE = 10

export default function SearchPage() {
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const state = useMemo(() => readSearch(params), [params])
  const stats = useStats()
  const { status } = useSession()
  const apiSearch = useMemo(() => toApiSearch(state, stats.data?.airports), [state, stats.data])
  const needsAirports = Boolean(state.from || state.to)
  const flights = useFlights(apiSearch, !needsAirports || stats.isSuccess)

  const update = (patch: Partial<SearchState>) => setParams(writeSearch({ ...state, ...patch }))
  const clearFilters = () => update({ after: '', before: '', minSeats: 1, page: 1 })
  const pages = flights.data ? Math.max(1, Math.ceil(flights.data.count / PAGE_SIZE)) : 1
  const loading = status !== 'authenticated' || flights.isPending

  const filters = <Filters value={state} onChange={update} onClear={clearFilters} />

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
      <SearchForm
        key={`${state.from}-${state.to}-${state.date}`}
        initial={state}
        onSearch={(value) => update({ ...value, page: 1 })}
      />
      <div className="mt-8 grid gap-8 lg:grid-cols-[16rem_1fr]">
        <aside className="hidden lg:block" aria-label={t('search.filters')}>
          <div className="sticky top-24 rounded-2xl border bg-card p-5">
            <h2 className="mb-4 text-lg font-semibold">{t('search.filters')}</h2>
            {filters}
          </div>
        </aside>
        <section aria-labelledby="results-heading" aria-busy={loading}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 id="results-heading" className="text-2xl font-bold">
                {t('search.title')}
              </h1>
              <p className="text-sm text-muted-foreground" aria-live="polite">
                {flights.data ? t('search.results', { count: flights.data.count }) : ' '}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Sheet>
                <SheetTrigger asChild>
                  <Button variant="outline" className="lg:hidden">
                    <SlidersHorizontal aria-hidden /> {t('search.filters')}
                  </Button>
                </SheetTrigger>
                <SheetContent side="bottom" className="rounded-t-2xl px-5 pb-8">
                  <SheetHeader className="px-0">
                    <SheetTitle>{t('search.filters')}</SheetTitle>
                  </SheetHeader>
                  {filters}
                </SheetContent>
              </Sheet>
              <Select
                value={state.sort}
                onValueChange={(sort) => update({ sort: sort as Ordering, page: 1 })}
              >
                <SelectTrigger
                  className="w-52 data-[size=default]:h-9"
                  aria-label={t('search.sort')}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent align="end">
                  {ORDERINGS.map((ordering) => (
                    <SelectItem key={ordering} value={ordering}>
                      {t(`search.sortOptions.${ordering}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {flights.isError ? (
            <ErrorState error={flights.error} onRetry={() => void flights.refetch()} />
          ) : loading ? (
            <ul className="space-y-3">
              {Array.from({ length: 4 }, (_, index) => (
                <FlightCardSkeleton key={index} />
              ))}
            </ul>
          ) : flights.data.results.length === 0 ? (
            <StateMessage
              icon={SearchX}
              title={t('search.emptyTitle')}
              body={t('search.emptyBody')}
              action={
                <Button variant="outline" onClick={() => setParams(new URLSearchParams())}>
                  {t('search.clear')}
                </Button>
              }
            />
          ) : (
            <>
              <ul
                className={`space-y-3 transition-opacity ${flights.isPlaceholderData ? 'opacity-60' : ''}`}
              >
                {flights.data.results.map((flight, index) => (
                  <FlightCard key={flight.id} flight={flight} index={index} />
                ))}
              </ul>
              {pages > 1 && (
                <nav
                  className="mt-6 flex items-center justify-center gap-3"
                  aria-label={t('search.page', { page: state.page, pages })}
                >
                  <Button
                    variant="outline"
                    size="icon"
                    disabled={state.page <= 1}
                    onClick={() => update({ page: state.page - 1 })}
                    aria-label={t('search.prev')}
                  >
                    <ChevronLeft aria-hidden />
                  </Button>
                  <span className="text-sm text-muted-foreground">
                    {t('search.page', { page: state.page, pages })}
                  </span>
                  <Button
                    variant="outline"
                    size="icon"
                    disabled={state.page >= pages}
                    onClick={() => update({ page: state.page + 1 })}
                    aria-label={t('search.next')}
                  >
                    <ChevronRight aria-hidden />
                  </Button>
                </nav>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  )
}
