import { lazy } from 'react'
import type { RouteObject } from 'react-router'

import { Layout } from '@/components/layout/Layout'
import { RouteError } from '@/pages/RouteError'
import HomePage from '@/pages/HomePage'

// The home page ships in the main bundle (and is prerendered); the rest (map, charts,
// seat map) loads on demand.
const SearchPage = lazy(() => import('@/pages/SearchPage'))
const FlightPage = lazy(() => import('@/pages/FlightPage'))
const BookingPage = lazy(() => import('@/pages/BookingPage'))
const TripsPage = lazy(() => import('@/pages/TripsPage'))
const StatsPage = lazy(() => import('@/pages/StatsPage'))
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
