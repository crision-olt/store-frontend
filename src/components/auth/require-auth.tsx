import { useLingui } from '@lingui/react/macro'
import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { LoadingStatus } from '@/components/ui/loading-status'
import { Skeleton } from '@/components/ui/skeleton'
import { hasHttpStatus } from '@/features/auth/application/http-error'
import { useCurrentUser } from '@/features/auth/hooks'
import { useSessionGuard } from '@/hooks/use-session-guard'
import { buildLinkWithRedirect } from '@/lib/redirect'

export function RequireAuth({ children }: { children: ReactNode }) {
  const { t } = useLingui()
  const location = useLocation()
  const { isPending, error, refetch } = useCurrentUser()
  useSessionGuard()

  if (hasHttpStatus(error, 401)) {
    return (
      <Navigate
        to={buildLinkWithRedirect('/login', location.pathname + location.search)}
        replace
      />
    )
  }

  if (error) {
    return (
      <main className="flex min-h-svh flex-col items-center justify-center gap-4 p-4">
        <p className="text-muted-foreground text-sm">{t`Could not verify your session.`}</p>
        <Button
          variant="outline"
          onClick={() => refetch()}
        >
          {t`Try again`}
        </Button>
      </main>
    )
  }

  if (isPending) {
    return (
      <LoadingStatus
        label={t`Loading`}
        className="min-h-svh"
      >
        <main
          aria-hidden="true"
          className="min-h-svh p-6"
        >
          <Skeleton className="h-8 w-48" />
          <Skeleton className="mt-6 h-48 w-full" />
        </main>
      </LoadingStatus>
    )
  }

  return children
}
