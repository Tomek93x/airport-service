import { Loader2, Ticket, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { toast } from '@/lib/toast'

import { useCancelOrder, useOrders } from '@/api/hooks'
import type { Order } from '@/api/types'
import { useSession } from '@/auth/useSession'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState, StateMessage } from '@/components/common/StateMessage'
import { BoardingPass } from '@/components/trips/BoardingPass'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useNow } from '@/lib/clock'
import { formatDate } from '@/lib/format'
import { canCancel, isUpcoming } from '@/lib/tickets'

type Tab = 'upcoming' | 'past'

export default function TripsPage() {
  const { t } = useTranslation()
  const { status, user } = useSession()
  const orders = useOrders()
  const now = useNow()
  const [tab, setTab] = useState<Tab>('upcoming')
  const groups = useMemo(() => {
    const all = orders.data?.results ?? []
    return {
      upcoming: all.filter((order) => isUpcoming(order, now)),
      past: all.filter((order) => !isUpcoming(order, now)),
    }
  }, [orders.data, now])
  const shown = groups[tab]

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <PageHeader title={t('trips.title')} lead={t('trips.lead')}>
        <ToggleGroup
          type="single"
          variant="outline"
          value={tab}
          onValueChange={(value) => value && setTab(value as Tab)}
          aria-label={t('trips.title')}
        >
          <ToggleGroupItem value="upcoming">
            {t('trips.upcoming')} ({groups.upcoming.length})
          </ToggleGroupItem>
          <ToggleGroupItem value="past">
            {t('trips.past')} ({groups.past.length})
          </ToggleGroupItem>
        </ToggleGroup>
      </PageHeader>

      {orders.isError ? (
        <ErrorState error={orders.error} onRetry={() => void orders.refetch()} />
      ) : status !== 'authenticated' || orders.isPending ? (
        <div className="space-y-4" aria-busy="true">
          <Skeleton className="h-48 rounded-2xl" />
          <Skeleton className="h-48 rounded-2xl" />
        </div>
      ) : shown.length === 0 ? (
        <StateMessage
          icon={Ticket}
          title={t('trips.emptyTitle')}
          body={t('trips.emptyBody')}
          action={
            <Button asChild>
              <Link to="/flights">{t('trips.findFlight')}</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-8">
          {shown.map((order) => (
            <section key={order.id} aria-labelledby={`order-${order.id}`} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id={`order-${order.id}`} className="text-lg font-semibold">
                  {t('trips.order', { id: order.id })}{' '}
                  <span className="text-sm font-normal text-muted-foreground">
                    · {t('trips.bookedAt', { date: formatDate(order.created_at) })}
                  </span>
                </h2>
                {tab === 'upcoming' && !user?.is_read_only && <CancelOrder order={order} />}
              </div>
              {order.tickets.map((ticket, index) => (
                <BoardingPass key={ticket.id} ticket={ticket} past={tab === 'past'} index={index} />
              ))}
            </section>
          ))}
          <p className="text-center text-xs text-muted-foreground">{t('trips.demoNote')}</p>
        </div>
      )}
    </div>
  )
}

function CancelOrder({ order }: { order: Order }) {
  const { t } = useTranslation()
  const cancel = useCancelOrder()
  const now = useNow()
  if (!canCancel(order, now)) return null
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="text-destructive hover:text-destructive"
          disabled={cancel.isPending}
        >
          {cancel.isPending ? (
            <Loader2 className="animate-spin" aria-hidden />
          ) : (
            <Trash2 aria-hidden />
          )}
          {t('trips.cancel')}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('trips.cancelTitle')}</AlertDialogTitle>
          <AlertDialogDescription>
            {t('trips.cancelBody', { count: order.tickets.length })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('trips.keep')}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() =>
              cancel.mutate(order.id, {
                onSuccess: () => toast.success(t('trips.cancelled')),
                onError: () => toast.error(t('errors.generic')),
              })
            }
          >
            {t('trips.cancelConfirm')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
