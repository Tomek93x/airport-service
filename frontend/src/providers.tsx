import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { LazyMotion, MotionConfig } from 'framer-motion'
import { useState, type ReactNode } from 'react'

import { AuthProvider } from '@/auth/AuthProvider'
import { createQueryClient } from '@/lib/queryClient'
import { Toaster } from '@/components/ui/sonner'
import { ThemeProvider } from '@/theme/ThemeProvider'

const loadMotionFeatures = () => import('@/lib/motionFeatures').then((module) => module.default)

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
          <LazyMotion features={loadMotionFeatures} strict>
            <MotionConfig reducedMotion="user">
              <>
                {children}
                <Toaster
                  position="top-center"
                  offset={{ top: 76 }}
                  mobileOffset={{ top: 72 }}
                  closeButton
                />
              </>
            </MotionConfig>
          </LazyMotion>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  )
}
