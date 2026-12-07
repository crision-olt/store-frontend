import { useLingui } from '@lingui/react/macro'
import { Navigate, useLocation } from 'react-router-dom'

import { RequireAuth } from '@/components/auth/require-auth'
import { StoreLayout } from '@/components/store-layout'
import { Button } from '@/components/ui/button'
import { LoadingStatus } from '@/components/ui/loading-status'
import { Skeleton } from '@/components/ui/skeleton'
import { getAllergenErrorStatus } from '@/features/allergens/application/error-status'
import { useAllergens } from '@/features/allergens/hooks'
import { buildLinkWithRedirect } from '@/lib/redirect'
import { isNotEmptyArray } from '@/utils/is-not-empty-array'

function AllergensContent() {
  const { t, i18n } = useLingui()
  const { pathname, search } = useLocation()
  const allergens = useAllergens({ retry: false })
  if (getAllergenErrorStatus(allergens.error) === 401) {
    return (
      <Navigate
        to={buildLinkWithRedirect('/login', pathname + search)}
        replace
      />
    )
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 p-4 sm:p-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t`Allergens`}</h1>
        <p className="text-muted-foreground text-sm">{t`The 14 food allergen categories listed by the European Union.`}</p>
        <p className="text-muted-foreground text-sm">{t`This reference does not indicate which allergens a product contains.`}</p>
      </header>
      {allergens.isPending ? (
        <LoadingStatus
          label={t`Loading allergens…`}
          className="grid gap-2 sm:grid-cols-2"
        >
          {Array.from({ length: 14 }, (_, index) => (
            <div
              key={index}
              className="bg-card flex items-center gap-3 rounded-lg border px-4 py-3"
            >
              <Skeleton className="h-4 w-6" />
              <Skeleton className="h-4 w-3/4" />
            </div>
          ))}
        </LoadingStatus>
      ) : allergens.isError ? (
        <div className="flex flex-wrap items-center gap-3">
          <p
            role="alert"
            className="text-destructive text-sm"
          >{t`Could not load allergens.`}</p>
          <Button
            variant="outline"
            size="sm"
            disabled={allergens.isFetching}
            onClick={() => void allergens.refetch()}
          >{t`Try again`}</Button>
        </div>
      ) : isNotEmptyArray(allergens.data) ? (
        <ol
          role="list"
          className="grid gap-2 sm:grid-cols-2"
        >
          {allergens.data.map(({ id, name, nameEs }) => (
            <li
              key={id}
              className="bg-card flex items-center gap-3 rounded-lg border px-4 py-3 text-sm font-medium"
            >
              <span
                aria-hidden="true"
                className="text-muted-foreground w-6 shrink-0 tabular-nums"
              >
                {id}
              </span>
              {i18n.locale === 'es' ? nameEs : name}
            </li>
          ))}
        </ol>
      ) : (
        <p
          role="status"
          className="text-muted-foreground text-sm"
        >{t`No allergens found.`}</p>
      )}
    </div>
  )
}

export function AllergensPage() {
  return (
    <RequireAuth>
      <StoreLayout>
        <AllergensContent />
      </StoreLayout>
    </RequireAuth>
  )
}
