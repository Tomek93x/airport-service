import {
  BarChart3,
  Building2,
  Gauge,
  PlaneTakeoff,
  Route,
  Ticket,
  type LucideIcon,
} from 'lucide-react'
import { useMemo, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { useStats } from '@/api/hooks'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState, StateMessage } from '@/components/common/StateMessage'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDate, formatNumber } from '@/lib/format'

// Fixed chart heights: the skeleton reserves the same space, so nothing jumps on load.
const LINE_CHART_HEIGHT = 260
const BAR_CHART_HEIGHT = 364

const AXIS = { fontSize: 12, fill: 'var(--muted-foreground)' }
const TOOLTIP = {
  contentStyle: {
    background: 'var(--popover)',
    border: '1px solid var(--border)',
    borderRadius: 10,
    color: 'var(--popover-foreground)',
    fontSize: 13,
  },
  labelStyle: { color: 'var(--popover-foreground)', fontWeight: 600 },
  itemStyle: { color: 'var(--popover-foreground)' },
  cursor: { fill: 'var(--muted)', opacity: 0.6 },
}

export default function StatsPage() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const stats = useStats()

  const occupancy = useMemo(
    () =>
      (stats.data?.occupancy_by_route ?? [])
        .map((route) => ({
          name: `${route.source}\u00a0→\u00a0${route.destination}`,
          value: Math.round(route.occupancy * 100),
          flights: route.flights,
        }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 10),
    [stats.data],
  )
  const popular = useMemo(
    () =>
      (stats.data?.popular_routes ?? []).map((route) => ({
        name: `${route.source}\u00a0→\u00a0${route.destination}`,
        label: `${route.source_city} → ${route.destination_city}`,
        value: route.tickets,
      })),
    [stats.data],
  )
  const bookings = useMemo(
    () =>
      (stats.data?.bookings_by_day ?? []).map((day) => ({
        day: day.day,
        label: formatDate(day.day, lang, { day: 'numeric', month: 'short' }),
        orders: day.orders,
        tickets: day.tickets,
      })),
    [stats.data, lang],
  )

  if (stats.isError) {
    return (
      <div className="px-4 py-12">
        <ErrorState error={stats.error} onRetry={() => void stats.refetch()} />
      </div>
    )
  }

  const totals = stats.data?.totals
  const tiles: { icon: LucideIcon; label: string; value: string | undefined }[] = [
    {
      icon: Building2,
      label: t('stats.airports'),
      value: totals && formatNumber(totals.airports, lang),
    },
    { icon: Route, label: t('stats.routes'), value: totals && formatNumber(totals.routes, lang) },
    {
      icon: PlaneTakeoff,
      label: t('stats.upcoming'),
      value: totals && formatNumber(totals.upcoming_flights, lang),
    },
    {
      icon: Ticket,
      label: t('stats.tickets'),
      value: totals && formatNumber(totals.tickets_sold, lang),
    },
    {
      icon: Gauge,
      label: t('stats.occupancy'),
      value:
        totals &&
        formatNumber(totals.average_occupancy, lang, {
          style: 'percent',
          maximumFractionDigits: 0,
        }),
    },
  ]

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <PageHeader title={t('stats.title')} lead={t('stats.lead')} />
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {tiles.map(({ icon: Icon, label, value }) => (
          <div key={label} className="rounded-2xl border bg-card p-4">
            <dt className="flex items-center gap-2 text-sm text-muted-foreground">
              <Icon className="size-4 text-primary" aria-hidden />
              {label}
            </dt>
            <dd className="mt-2 font-display text-3xl font-bold tabular-nums">
              {value ?? <Skeleton className="h-9 w-16" />}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <ChartCard
          title={t('stats.bookings')}
          loading={stats.isPending}
          height={LINE_CHART_HEIGHT}
          empty={bookings.length === 0}
          className="lg:col-span-2"
          table={{
            head: [t('trips.date'), t('stats.ordersSeries'), t('stats.ticketsSeries')],
            rows: bookings.map((day) => [day.label, day.orders, day.tickets]),
          }}
        >
          <ResponsiveContainer width="100%" height={LINE_CHART_HEIGHT}>
            <AreaChart
              accessibilityLayer={false}
              data={bookings}
              margin={{ top: 8, right: 16, bottom: 0, left: -16 }}
            >
              <defs>
                <linearGradient id="tickets-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.28} />
                  <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis
                dataKey="label"
                tick={AXIS}
                tickLine={false}
                axisLine={false}
                minTickGap={24}
              />
              <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip
                {...TOOLTIP}
                cursor={{ stroke: 'var(--muted-foreground)', strokeDasharray: '4 4' }}
                formatter={(value, _name, item) => [
                  `${value} (${t('stats.ordersSeries')}: ${(item.payload as { orders: number }).orders})`,
                  t('stats.ticketsSeries'),
                ]}
              />
              <Area
                type="monotone"
                dataKey="tickets"
                name={t('stats.ticketsSeries')}
                stroke="var(--chart-1)"
                strokeWidth={2}
                fill="url(#tickets-fill)"
                activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--card)' }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title={t('stats.occupancyByRoute')}
          loading={stats.isPending}
          height={BAR_CHART_HEIGHT}
          empty={occupancy.length === 0}
          table={{
            head: [t('flight.route'), '%', t('stats.upcoming')],
            rows: occupancy.map((route) => [route.name, `${route.value}%`, route.flights]),
          }}
        >
          <HorizontalBars data={occupancy} unit="%" max={100} tooltipName={t('stats.occupancy')} />
        </ChartCard>

        <ChartCard
          title={t('stats.popularRoutes')}
          loading={stats.isPending}
          height={BAR_CHART_HEIGHT}
          empty={popular.length === 0}
          table={{
            head: [t('flight.route'), t('stats.ticketsSeries')],
            rows: popular.map((route) => [route.label, route.value]),
          }}
        >
          <HorizontalBars data={popular} tooltipName={t('stats.ticketsSeries')} />
        </ChartCard>
      </div>
    </div>
  )
}

function HorizontalBars({
  data,
  unit = '',
  max,
  tooltipName,
}: {
  data: { name: string; value: number }[]
  unit?: string
  max?: number
  tooltipName: string
}) {
  return (
    <ResponsiveContainer width="100%" height={BAR_CHART_HEIGHT}>
      <BarChart
        accessibilityLayer={false}
        data={data}
        layout="vertical"
        margin={{ top: 0, right: 40, bottom: 0, left: 8 }}
        barCategoryGap={6}
      >
        <CartesianGrid horizontal={false} stroke="var(--border)" />
        <XAxis
          type="number"
          domain={[0, max ?? 'auto']}
          tick={AXIS}
          tickLine={false}
          axisLine={false}
          unit={unit}
        />
        <YAxis
          type="category"
          dataKey="name"
          tick={AXIS}
          tickLine={false}
          axisLine={false}
          width={112}
        />
        <Tooltip {...TOOLTIP} formatter={(value) => [`${value}${unit}`, tooltipName]} />
        <Bar
          dataKey="value"
          fill="var(--chart-1)"
          radius={[0, 4, 4, 0]}
          maxBarSize={22}
          label={{
            position: 'right',
            fontSize: 12,
            fill: 'var(--foreground)',
            formatter: (value: unknown) => `${value}${unit}`,
          }}
        />
      </BarChart>
    </ResponsiveContainer>
  )
}

/** A chart with its data as a table (screen readers, copying, print). */
function ChartCard({
  title,
  loading,
  empty,
  table,
  height,
  className,
  children,
}: {
  title: string
  loading: boolean
  empty: boolean
  table: { head: string[]; rows: (string | number)[][] }
  height: number
  className?: string
  children: ReactNode
}) {
  const { t } = useTranslation()
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>
          <h2 className="text-lg">{title}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="w-full" style={{ height: height + 32 }} />
        ) : empty ? (
          <StateMessage
            icon={BarChart3}
            title={t('stats.noData')}
            className="justify-center border-none"
          />
        ) : (
          <>
            <div aria-hidden>{children}</div>
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                {t('stats.tableHint')}
              </summary>
              <div className="mt-2 max-h-64 overflow-auto">
                <table className="w-full text-left">
                  <caption className="sr-only">{title}</caption>
                  <thead>
                    <tr className="border-b">
                      {table.head.map((cell) => (
                        <th key={cell} scope="col" className="py-1.5 pr-3 font-medium">
                          {cell}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {table.rows.map((row) => (
                      <tr key={String(row[0])} className="border-b last:border-0">
                        {row.map((cell, index) => (
                          <td key={index} className="py-1.5 pr-3 tabular-nums">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </>
        )}
      </CardContent>
    </Card>
  )
}
