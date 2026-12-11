import { useEffect } from 'react'
import { toast } from 'sonner'

import { Toaster } from '@/components/ui/sonner'
import { toastHost } from '@/lib/toast'

/** Loaded on the first toast (see ToastHost); shows the messages queued until then. */
export default function LazyToaster() {
  // Runs after the Toaster's own effects (children first), so it is listening already.
  useEffect(() => {
    toastHost.attach((kind, message) => toast[kind](message))
    return () => toastHost.attach(null)
  }, [])
  return (
    <Toaster position="top-center" offset={{ top: 76 }} mobileOffset={{ top: 72 }} closeButton />
  )
}
