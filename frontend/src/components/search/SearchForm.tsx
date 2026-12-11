import { ArrowLeftRight, Search } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'

import { useStats } from '@/api/hooks'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { todayIso } from '@/lib/format'
import { useHydrated } from '@/lib/hydration'
import type { SearchState } from '@/lib/searchParams'
import { cn } from '@/lib/utils'

import { AirportSelect } from './AirportSelect'

interface SearchFormProps {
  initial?: Partial<SearchState>
  onSearch: (value: Pick<SearchState, 'from' | 'to' | 'date'>) => void
  className?: string
}

export function SearchForm({ initial, onSearch, className }: SearchFormProps) {
  const { t } = useTranslation()
  const stats = useStats()
  const hydrated = useHydrated()
  const [from, setFrom] = useState(initial?.from ?? '')
  const [to, setTo] = useState(initial?.to ?? '')
  const [date, setDate] = useState(initial?.date ?? '')
  const airports = stats.data?.airports ?? []

  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSearch({ from, to, date })
  }

  return (
    <form
      onSubmit={submit}
      role="search"
      className={cn(
        'grid gap-3 rounded-2xl border bg-card p-3 text-card-foreground shadow-xl shadow-primary/10 sm:p-4 md:grid-cols-[1fr_auto_1fr_minmax(10rem,0.8fr)_auto] md:items-end',
        className,
      )}
    >
      <div className="grid gap-1.5">
        <Label htmlFor="search-from">{t('search.from')}</Label>
        <AirportSelect
          id="search-from"
          value={from}
          onChange={setFrom}
          airports={airports}
          exclude={to}
          disabled={stats.isPending}
        />
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="mx-auto -my-1 rounded-full md:mb-1.5"
        aria-label={t('search.swap')}
        onClick={() => {
          setFrom(to)
          setTo(from)
        }}
      >
        <ArrowLeftRight className="rotate-90 md:rotate-0" aria-hidden />
      </Button>
      <div className="grid gap-1.5">
        <Label htmlFor="search-to">{t('search.to')}</Label>
        <AirportSelect
          id="search-to"
          value={to}
          onChange={setTo}
          airports={airports}
          exclude={from}
          disabled={stats.isPending}
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="search-date">{t('search.date')}</Label>
        <Input
          id="search-date"
          type="date"
          min={hydrated ? todayIso() : undefined}
          value={date}
          onChange={(event) => setDate(event.target.value)}
          className="h-12 bg-background text-base"
        />
      </div>
      <Button type="submit" size="lg" className="h-12 px-6 text-base">
        <Search aria-hidden /> {t('search.submit')}
      </Button>
    </form>
  )
}
