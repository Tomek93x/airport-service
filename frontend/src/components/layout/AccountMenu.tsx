import { LogIn, LogOut, Sparkles, UserRound } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'

import { useAuth } from '@/auth/useAuth'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { formatDate, formatTime } from '@/lib/format'

export function AccountMenu() {
  const { t, i18n } = useTranslation()
  const { status, user, logout } = useAuth()
  const navigate = useNavigate()

  if (status !== 'authenticated' || !user) {
    return (
      <Button asChild size="sm" variant="outline" className="ml-1" aria-label={t('auth.login')}>
        <Link to="/login">
          <LogIn aria-hidden /> <span className="hidden sm:inline">{t('auth.login')}</span>
        </Link>
      </Button>
    )
  }
  const name = user.is_guest ? t('auth.guest') : user.username
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="ml-1 gap-2"
          aria-label={`${t('nav.account')}: ${name}`}
        >
          <span className="grid size-7 place-items-center rounded-full bg-accent text-accent-foreground">
            {user.is_guest ? (
              <Sparkles className="size-3.5" aria-hidden />
            ) : (
              <UserRound className="size-3.5" aria-hidden />
            )}
          </span>
          <span className="hidden max-w-32 truncate sm:inline">{name}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="font-normal">
          <div className="font-medium">{name}</div>
          {user.expires_at && (
            <div className="text-xs text-muted-foreground">
              {t('auth.guestUntil', {
                time: `${formatDate(user.expires_at, i18n.language)} ${formatTime(user.expires_at, i18n.language)}`,
              })}
            </div>
          )}
          {user.is_read_only && (
            <div className="text-xs text-muted-foreground">{t('auth.readOnly')}</div>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => navigate('/trips')}>{t('nav.trips')}</DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => {
            logout()
            navigate('/')
          }}
        >
          <LogOut aria-hidden /> {t('auth.logout')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
