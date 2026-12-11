import { RotateCcw } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import type { SearchState } from '@/lib/searchParams'

interface FiltersProps {
  value: SearchState
  onChange: (patch: Partial<SearchState>) => void
  onClear: () => void
}

export function Filters({ value, onChange, onClear }: FiltersProps) {
  const { t } = useTranslation()
  return (
    <div className="space-y-6">
      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold">{t('search.hours')}</legend>
        <div className="grid grid-cols-2 gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="filter-after" className="text-xs text-muted-foreground">
              {t('search.after')}
            </Label>
            <Input
              id="filter-after"
              type="time"
              step={900}
              value={value.after}
              onChange={(event) => onChange({ after: event.target.value, page: 1 })}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="filter-before" className="text-xs text-muted-foreground">
              {t('search.before')}
            </Label>
            <Input
              id="filter-before"
              type="time"
              step={900}
              value={value.before}
              onChange={(event) => onChange({ before: event.target.value, page: 1 })}
            />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">{t('search.timezone')}</p>
      </fieldset>
      <div className="space-y-3">
        <p className="text-sm font-semibold" id="filter-seats-label">
          {t('search.minSeats', { count: value.minSeats })}
        </p>
        <Slider
          min={1}
          max={9}
          step={1}
          value={[value.minSeats]}
          onValueChange={([minSeats]) => onChange({ minSeats, page: 1 })}
          aria-label={t('search.minSeatsLabel')}
        />
        <div className="flex justify-between text-xs text-muted-foreground" aria-hidden>
          <span>1</span>
          <span>9</span>
        </div>
      </div>
      <Button variant="outline" size="sm" className="w-full" onClick={onClear}>
        <RotateCcw aria-hidden /> {t('search.clear')}
      </Button>
    </div>
  )
}
