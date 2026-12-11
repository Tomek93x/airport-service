/**
 * The app's toast API (success, error, info, warning) without sonner in the start-up
 * bundle: the first message makes ToastHost load sonner and mount the toaster, which then
 * shows every message asked for in the meantime.
 */
type Kind = 'success' | 'error' | 'info' | 'warning'
export type ShowToast = (kind: Kind, message: string) => void

let show: ShowToast | null = null
let requested = false
const queue: [Kind, string][] = []
const listeners = new Set<() => void>()

function request(kind: Kind, message: string) {
  if (show) {
    show(kind, message)
    return
  }
  queue.push([kind, message])
  if (!requested) {
    requested = true
    listeners.forEach((notify) => notify())
  }
}

export const toast = {
  success: (message: string) => request('success', message),
  error: (message: string) => request('error', message),
  info: (message: string) => request('info', message),
  warning: (message: string) => request('warning', message),
}

/** For ToastHost: mount the toaster once a toast is wanted, then hand messages over. */
export const toastHost = {
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
  requested: () => requested,
  /** The mounted toaster (or null when it unmounts); flushes the queue. */
  attach(next: ShowToast | null) {
    show = next
    if (next) queue.splice(0).forEach(([kind, message]) => next(kind, message))
  },
}
