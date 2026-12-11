import { lazy, Suspense, useSyncExternalStore } from 'react'

import { toastHost } from '@/lib/toast'

const Toaster = lazy(() => import('./LazyToaster'))

/** Renders the toaster (and loads sonner) only after the first toast is asked for. */
export function ToastHost() {
  const requested = useSyncExternalStore(toastHost.subscribe, toastHost.requested, () => false)
  return requested ? (
    <Suspense fallback={null}>
      <Toaster />
    </Suspense>
  ) : null
}
