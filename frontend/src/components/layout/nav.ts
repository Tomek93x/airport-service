import { BarChart3, Home, Plane, Ticket } from 'lucide-react'

export const NAV_ITEMS = [
  { to: '/', key: 'home', icon: Home, end: true },
  { to: '/flights', key: 'search', icon: Plane, end: false },
  { to: '/trips', key: 'trips', icon: Ticket, end: false },
  { to: '/stats', key: 'stats', icon: BarChart3, end: false },
] as const
