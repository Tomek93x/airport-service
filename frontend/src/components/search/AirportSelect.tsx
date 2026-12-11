import { useTranslation } from 'react-i18next'

import type { Stats } from '@/api/types'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

const ANY = '__any__'

interface AirportSelectProps {
  id: string
  value: string
  onChange: (code: string) => void
  airports: Stats['airports']
  exclude?: string
  disabled?: boolean
}

export function AirportSelect({
  id,
  value,
  onChange,
  airports,
  exclude,
  disabled,
}: AirportSelectProps) {
  const { t } = useTranslation()
  return (
    <Select
      value={value || ANY}
      onValueChange={(next) => onChange(next === ANY ? '' : next)}
      disabled={disabled}
    >
      <SelectTrigger id={id} className="w-full bg-background text-base data-[size=default]:h-12">
        <SelectValue placeholder={t('search.anywhere')} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ANY}>{t('search.anywhere')}</SelectItem>
        {airports
          .filter((airport) => airport.code && airport.code !== exclude)
          .map((airport) => (
            <SelectItem key={airport.id} value={airport.code}>
              <span className="w-10 font-mono text-xs font-semibold text-muted-foreground">
                {airport.code}
              </span>
              {airport.city}
            </SelectItem>
          ))}
      </SelectContent>
    </Select>
  )
}
