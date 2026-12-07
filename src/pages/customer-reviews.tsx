import { useLingui } from '@lingui/react/macro'
import { useQuery } from '@tanstack/react-query'
import { Navigate, useLocation } from 'react-router-dom'

import { RequireAuth } from '@/components/auth/require-auth'
import { StoreLayout } from '@/components/store-layout'
import { Button } from '@/components/ui/button'
import { LoadingStatus } from '@/components/ui/loading-status'
import { Skeleton } from '@/components/ui/skeleton'
import { customerApi } from '@/features/customer/customer-api'
import { hasHttpStatus } from '@/features/restaurant/application/http-error'
import { useOrderFormatting } from '@/hooks/use-order-formatting'
import { localizedName } from '@/lib/localized-name'
import { buildLinkWithRedirect } from '@/lib/redirect'

function CustomerReviewsContent() {
  const { t, i18n } = useLingui()
  const { date } = useOrderFormatting()
  const location = useLocation()
  const reviews = useQuery({
    queryKey: ['staff-customer-reviews'],
    queryFn: ({ signal }) => customerApi.reviews(signal),
    retry: false,
  })

  if (hasHttpStatus(reviews.error, 401)) {
    return (
      <Navigate
        to={buildLinkWithRedirect('/login', location.pathname + location.search)}
        replace
      />
    )
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 p-4 sm:p-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">{t`Customer reviews`}</h1>
        <p className="text-muted-foreground text-sm">{t`Most recent 100 reviews`}</p>
      </header>
      {reviews.isPending && (
        <LoadingStatus
          label={t`Loading reviews...`}
          className="space-y-4"
        >
          {Array.from({ length: 3 }, (_, index) => (
            <article
              key={index}
              aria-hidden="true"
              className="bg-background min-w-0 space-y-3 rounded-xl border p-4 sm:p-6"
            >
              <div className="flex items-start justify-between gap-2">
                <Skeleton className="h-6 w-1/3" />
                <Skeleton className="h-5 w-12" />
              </div>
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-4 w-24" />
            </article>
          ))}
        </LoadingStatus>
      )}
      {reviews.isError && (
        <div className="space-y-3">
          <p
            role="alert"
            className="text-destructive text-sm"
          >{t`Could not load customer reviews.`}</p>
          <Button
            variant="outline"
            onClick={() => void reviews.refetch()}
          >{t`Try again`}</Button>
        </div>
      )}
      {!reviews.isError && reviews.data && (
        <div className="space-y-4">
          {reviews.data.length === 0 && (
            <p className="text-muted-foreground">{t`No reviews yet.`}</p>
          )}
          {reviews.data.map(review => (
            <article
              key={review.id}
              className="bg-background min-w-0 space-y-3 rounded-xl border p-4 sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h2 className="min-w-0 text-lg font-semibold break-words">
                  {review.productName
                    ? localizedName(review.productName, review.productNameEs, i18n.locale)
                    : t`Restaurant`}
                </h2>
                <p className="shrink-0 font-medium">{review.stars}/5</p>
              </div>
              <p className="break-words whitespace-pre-wrap">{review.reason}</p>
              <div className="text-muted-foreground flex flex-wrap gap-x-3 gap-y-1 text-sm">
                <p>{t`Table ${review.tableNumber}`}</p>
                <time dateTime={review.updatedAt}>{date(review.updatedAt)}</time>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

export function CustomerReviewsPage() {
  return (
    <RequireAuth>
      <StoreLayout>
        <CustomerReviewsContent />
      </StoreLayout>
    </RequireAuth>
  )
}
