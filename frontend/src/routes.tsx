import { lazy, type ComponentType } from 'react'
import type { RouteObject } from 'react-router'

import { Layout } from '@/components/layout/Layout'
import { RouteError } from '@/pages/RouteError'
import HomePage from '@/pages/HomePage'

/** A lazy page with Framer Motion: the page and the animation engine load in parallel. */
function withMotion(load: () => Promise<{ default: ComponentType }>) {
  return lazy(async () => {
    const [{ default: Page }, { MotionProvider }] = await Promise.all([
      load(),
      import('@/components/common/MotionProvider'),
    ])
    return {
      default: function AnimatedPage() {
        return (
          <MotionProvider>
            <Page />
          </MotionProvider>
        )
      },
    }
  })
}

// The home page ships in the main bundle (and is prerendered); the rest (map, charts,
// seat map, animations) loads on demand.
const SearchPage = withMotion(() => import('@/pages/SearchPage'))
const FlightPage = withMotion(() => import('@/pages/FlightPage'))
const BookingPage = withMotion(() => import('@/pages/BookingPage'))
const TripsPage = withMotion(() => import('@/pages/TripsPage'))
const StatsPage = withMotion(() => import('@/pages/StatsPage'))
const LoginPage = lazy(() => import('@/pages/LoginPage'))
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'))

/** Shared by the browser router and the build-time prerenderer. */
export const routes: RouteObject[] = [
  {
    element: <Layout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'flights', element: <SearchPage /> },
      { path: 'flights/:id', element: <FlightPage /> },
      { path: 'flights/:id/book', element: <BookingPage /> },
      { path: 'trips', element: <TripsPage /> },
      { path: 'stats', element: <StatsPage /> },
      { path: 'login', element: <LoginPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]
