import { motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { Link, NavLink } from 'react-router'

import { Logo } from '@/components/common/Logo'
import { cn } from '@/lib/utils'

import { AccountMenu } from './AccountMenu'
import { LanguageToggle } from './LanguageToggle'
import { NAV_ITEMS } from './nav'
import { ThemeToggle } from './ThemeToggle'

export function Header() {
  const { t } = useTranslation()
  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-lg supports-[backdrop-filter]:bg-background/70">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
        <Link to="/" className="rounded-lg" aria-label="Airport Service">
          <Logo />
        </Link>
        <nav aria-label={t('nav.main')} className="ml-6 hidden md:block">
          <ul className="flex items-center gap-1">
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
                  {({ isActive }) => (
                    <>
                      {t(`nav.${item.key}`)}
                      {isActive && (
                        <motion.span
                          layoutId="nav-underline"
                          className="absolute inset-x-3 -bottom-[13px] h-0.5 rounded-full bg-primary"
                        />
                      )}
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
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
