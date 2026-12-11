import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'

import { AuthProvider } from '@/auth/AuthProvider'
import { ToastHost } from '@/components/common/ToastHost'
import { createQueryClient } from '@/lib/queryClient'
import { ThemeProvider } from '@/theme/ThemeProvider'

export function Providers({
  children,
  queryClient,
}: {
  children: ReactNode
  queryClient?: QueryClient
}) {
  const [client] = useState(() => queryClient ?? createQueryClient())
  return (
    <ThemeProvider>
      <QueryClientProvider client={client}>
        <AuthProvider>
          {children}
          <ToastHost />
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  )
}
