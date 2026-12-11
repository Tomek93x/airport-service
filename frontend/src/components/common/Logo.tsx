import { Plane } from 'lucide-react'

import { cn } from '@/lib/utils'

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('flex items-center gap-2 font-display text-lg font-bold', className)}>
      <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground shadow-sm">
        <Plane className="size-4 -rotate-45" aria-hidden />
      </span>
      <span>
        Airport<span className="text-primary">Service</span>
      </span>
    </span>
  )
}
