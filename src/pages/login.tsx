import { zodResolver } from '@hookform/resolvers/zod'
import { useLingui } from '@lingui/react/macro'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useLocation } from 'react-router-dom'

import { AuthCard } from '@/components/auth/auth-card'
import { TextField } from '@/components/auth/text-field'
import { Button } from '@/components/ui/button'
import { FieldError, FieldGroup } from '@/components/ui/field'
import { hasHttpStatus } from '@/features/auth/application/http-error'
import { useLogin } from '@/features/auth/hooks'
import { useRevalidateOnLocale } from '@/hooks/use-revalidate-on-locale'
import { getLoginSchema, type LoginValues } from '@/lib/auth-schemas'
import { getRedirectParam, buildLinkWithRedirect } from '@/lib/redirect'

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { i18n, t } = useLingui()
  const redirect = getRedirectParam(location)
  const schema = getLoginSchema(i18n)
  const loginMutation = useLogin()
  const { control, handleSubmit, setError, trigger, formState } = useForm<LoginValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  })

  useRevalidateOnLocale({ formState, trigger })

  const onSubmit = async (values: LoginValues) => {
    try {
      await loginMutation.mutateAsync(values)
      navigate(redirect || '/')
    } catch (error) {
      if (hasHttpStatus(error, 401)) {
        setError('root', { type: 'invalid-credentials' })
      } else if (hasHttpStatus(error, 403)) {
        setError('root', { type: 'blocked' })
      } else {
        console.error('Sign-in request failed', error)
        setError('root', { type: 'server' })
      }
    }
  }

  return (
    <AuthCard
      title={t`Welcome back`}
      description={t`Sign in to your account`}
      footerText={t`Don't have an account?`}
      footerLink={buildLinkWithRedirect('/register', redirect)}
      footerLabel={t`Sign up`}
    >
      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
      >
        <FieldGroup>
          <TextField
            control={control}
            name="email"
            label={t`Email`}
            type="email"
            autoComplete="email"
          />
          <TextField
            control={control}
            name="password"
            label={t`Password`}
            type="password"
            autoComplete="current-password"
          />
          {location.state?.blocked && !formState.errors.root && (
            <FieldError>{t`Your account has been blocked. Contact an administrator.`}</FieldError>
          )}
          {formState.errors.root && (
            <FieldError>
              {formState.errors.root.type === 'invalid-credentials'
                ? t`Invalid email or password`
                : formState.errors.root.type === 'blocked'
                  ? t`This account is blocked. Contact an administrator.`
                  : t`Could not sign in. Please try again.`}
            </FieldError>
          )}
          <Button
            type="submit"
            disabled={formState.isSubmitting}
          >
            {formState.isSubmitting ? t`Signing in…` : t`Sign in`}
          </Button>
        </FieldGroup>
      </form>
      <Link
        to="/status"
        className="text-muted-foreground text-center text-sm underline underline-offset-4"
      >
        {t`Service status`}
      </Link>
    </AuthCard>
  )
}
