import { useLayoutEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, useLocation } from 'react-router'

import { Logo } from '@/components/common/Logo'
import { cn } from '@/lib/utils'

import { AccountMenu } from './AccountMenu'
import { LanguageToggle } from './LanguageToggle'
import { NAV_ITEMS } from './nav'
import { ThemeToggle } from './ThemeToggle'

/**
 * The underline under the active tab slides to the next one: a single element moved with
 * a CSS transition (measured from the active link), no animation library.
 */
function useActiveIndicator() {
  const { pathname } = useLocation()
  const listRef = useRef<HTMLUListElement>(null)
  const indicatorRef = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const list = listRef.current
    const indicator = indicatorRef.current
    const parent = indicator?.parentElement
    if (!list || !indicator || !parent) return
    const place = (animate: boolean) => {
      const active = list.querySelector<HTMLElement>('a[aria-current="page"]')
      const box = active?.getBoundingClientRect()
      if (!box?.width) {
        indicator.style.opacity = '0'
        return
      }
      const origin = parent.getBoundingClientRect()
      // from a hidden state the underline appears in place instead of sliding in
      indicator.style.transition = animate && indicator.style.opacity === '1' ? '' : 'none'
      indicator.style.width = `${box.width - 24}px`
      indicator.style.transform = `translate(${box.left - origin.left + 12}px, ${box.bottom - origin.top + 11}px)`
      indicator.style.opacity = '1'
    }
    place(true)
    // widths change when the web font arrives or the language switches; the observer's
    // first call (right after observe) would cut the slide short
    let first = true
    const observer = new ResizeObserver(() => {
      if (!first) place(false)
      first = false
    })
    observer.observe(list)
    return () => observer.disconnect()
  }, [pathname])

  return { listRef, indicatorRef }
}

export function Header() {
  const { t } = useTranslation()
  const { listRef, indicatorRef } = useActiveIndicator()
  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-lg supports-[backdrop-filter]:bg-background/70">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
        <Link to="/" className="rounded-lg">
          <Logo />
        </Link>
        <nav aria-label={t('nav.main')} className="relative ml-6 hidden md:block">
          <ul ref={listRef} className="flex items-center gap-1">
            {NAV_ITEMS.slice(1).map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'relative rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:text-foreground',
                      isActive ? 'text-foreground' : 'text-muted-foreground',
                    )
                  }
                >
                  {t(`nav.${item.key}`)}
                </NavLink>
              </li>
            ))}
          </ul>
          <span
            ref={indicatorRef}
            aria-hidden
            className="pointer-events-none absolute top-0 left-0 h-0.5 rounded-full bg-primary opacity-0 transition-[transform,width] duration-300 ease-out motion-reduce:transition-none"
          />
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <LanguageToggle />
          <ThemeToggle />
          <AccountMenu />
        </div>
      </div>
    </header>
  )
}
