import { domMax, LazyMotion, MotionConfig } from 'framer-motion'
import type { ReactNode } from 'react'

/**
 * Animation engine for the pages that use Framer Motion. Loaded together with those pages
 * (routes.tsx), so the home page and the start-up bundle do without it. domMax: the
 * flight list and the seat selection bar use layout animations.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={domMax} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  )
}
