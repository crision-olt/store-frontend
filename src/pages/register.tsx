import { zodResolver } from '@hookform/resolvers/zod'
import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useLocation } from 'react-router-dom'

import { AuthCard } from '@/components/auth/auth-card'
import { TextField } from '@/components/auth/text-field'
import { Button } from '@/components/ui/button'
import { FieldError, FieldGroup } from '@/components/ui/field'
import { useRegister } from '@/features/auth/hooks'
import { useRevalidateOnLocale } from '@/hooks/use-revalidate-on-locale'
import { getRegisterSchema, type RegisterValues } from '@/lib/auth-schemas'
import { getRedirectParam, buildLinkWithRedirect } from '@/lib/redirect'

export function RegisterPage() {
  const [submitted, setSubmitted] = useState(false)
  const location = useLocation()
  const { i18n, t } = useLingui()
  const redirect = getRedirectParam(location)
  const schema = getRegisterSchema(i18n)
  const registerMutation = useRegister()
  const { control, handleSubmit, setError, trigger, formState } = useForm<RegisterValues>({
    resolver: zodResolver(schema),
    defaultValues: { firstName: '', email: '', password: '', confirmPassword: '' },
  })

  useRevalidateOnLocale({ formState, trigger })

  const onSubmit = async (values: RegisterValues) => {
    try {
      await registerMutation.mutateAsync({
        email: values.email,
        password: values.password,
        firstName: values.firstName,
      })
      setSubmitted(true)
    } catch (error) {
      console.error('Registration request failed', error)
      setError('root', { type: 'server' })
    }
  }

  return (
    <AuthCard
      title={t`Create an account`}
      description={t`Enter your details to get started`}
      footerText={t`Already have an account?`}
      footerLink={buildLinkWithRedirect('/login', redirect)}
      footerLabel={t`Sign in`}
    >
      {submitted ? (
        <p role="status">{t`Your account is awaiting administrator approval. You can sign in once it has been approved.`}</p>
      ) : (
        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
        >
          <FieldGroup>
            <TextField
              control={control}
              name="firstName"
              label={t`First name`}
              autoComplete="given-name"
            />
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
              autoComplete="new-password"
            />
            <TextField
              control={control}
              name="confirmPassword"
              label={t`Confirm password`}
              type="password"
              autoComplete="new-password"
            />
            {formState.errors.root && <FieldError>{t`Could not create the account`}</FieldError>}
            <Button
              type="submit"
              disabled={formState.isSubmitting}
            >
              {formState.isSubmitting ? t`Creating account…` : t`Create account`}
            </Button>
          </FieldGroup>
        </form>
      )}
    </AuthCard>
  )
}
