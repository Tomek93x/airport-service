import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'

import { MotionProvider } from '@/components/common/MotionProvider'
import { createQueryClient } from '@/lib/queryClient'
import { Providers } from '@/providers'

/** Logs in as a guest before rendering (tokens in storage, /auth/me/ answers). */
export function signIn() {
  localStorage.setItem('airport.access', 'access-1')
  localStorage.setItem('airport.refresh', 'refresh-1')
}

/** Render one page at a URL, with every app provider and a fresh query cache. */
export function renderRoute(
  element: ReactElement,
  { path = '/', url = '/' }: { path?: string; url?: string } = {},
) {
  const queryClient = createQueryClient()
  queryClient.setDefaultOptions({ queries: { retry: false, staleTime: Infinity } })
  const router = createMemoryRouter(
    [
      { path, element },
      { path: '*', element: <p>other page</p> },
    ],
    { initialEntries: [url] },
  )
  const user = userEvent.setup()
  const view = render(
    <Providers queryClient={queryClient}>
      <MotionProvider>
        <RouterProvider router={router} />
      </MotionProvider>
    </Providers>,
  )
  return { ...view, user, router, queryClient }
}
