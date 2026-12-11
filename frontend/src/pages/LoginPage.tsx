import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, LogIn, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router'
import { toast } from '@/lib/toast'
import { z } from 'zod'

import { ApiError } from '@/api/client'
import { useAuth } from '@/auth/useAuth'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

const schema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
})
type Values = z.infer<typeof schema>

export default function LoginPage() {
  const { t } = useTranslation()
  const { login, startGuest } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const next = (location.state as { from?: string } | null)?.from ?? '/flights'
  const [failed, setFailed] = useState<string | null>(null)
  const [guestLoading, setGuestLoading] = useState(false)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) })

  const onSubmit = handleSubmit(async ({ username, password }) => {
    setFailed(null)
    try {
      await login(username, password)
      navigate(next, { replace: true })
    } catch (error) {
      setFailed(
        error instanceof ApiError && error.status === 401
          ? t('auth.loginFailed')
          : error instanceof ApiError && error.status === 429
            ? t('errors.rateLimited')
            : t('errors.generic'),
      )
    }
  })

  const guest = async () => {
    setGuestLoading(true)
    try {
      await startGuest()
      toast.success(t('auth.guestStarted'))
      navigate(next, { replace: true })
    } catch {
      toast.error(t('errors.generic'))
    } finally {
      setGuestLoading(false)
    }
  }

  return (
    <section className="mx-auto max-w-md px-4 py-12">
      <Card>
        <CardHeader>
          <CardTitle>
            <h1 className="text-2xl font-bold">{t('auth.loginTitle')}</h1>
          </CardTitle>
          <CardDescription>{t('auth.loginLead')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <Button
            className="w-full"
            size="lg"
            variant="secondary"
            onClick={guest}
            disabled={guestLoading}
          >
            {guestLoading ? (
              <Loader2 className="animate-spin" aria-hidden />
            ) : (
              <Sparkles aria-hidden />
            )}
            {t('auth.tryDemo')}
          </Button>
          <div className="flex items-center gap-3 text-xs text-muted-foreground uppercase">
            <span className="h-px flex-1 bg-border" />
            {t('auth.or')}
            <span className="h-px flex-1 bg-border" />
          </div>
          <form className="space-y-4" onSubmit={onSubmit} noValidate>
            {failed && (
              <Alert variant="destructive">
                <AlertDescription>{failed}</AlertDescription>
              </Alert>
            )}
            <div className="grid gap-1.5">
              <Label htmlFor="username">{t('auth.username')}</Label>
              <Input
                id="username"
                autoComplete="username"
                aria-invalid={!!errors.username}
                aria-describedby={errors.username ? 'username-error' : undefined}
                {...register('username')}
              />
              {errors.username && (
                <p id="username-error" className="text-sm text-destructive">
                  {t('auth.required')}
                </p>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="password">{t('auth.password')}</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                aria-invalid={!!errors.password}
                aria-describedby={errors.password ? 'password-error' : undefined}
                {...register('password')}
              />
              {errors.password && (
                <p id="password-error" className="text-sm text-destructive">
                  {t('auth.required')}
                </p>
              )}
            </div>
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? (
                <Loader2 className="animate-spin" aria-hidden />
              ) : (
                <LogIn aria-hidden />
              )}
              {t('auth.login')}
            </Button>
          </form>
        </CardContent>
      </Card>
    </section>
  )
}
