import { useLingui } from '@lingui/react/macro'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { customerApi } from '@/features/customer/customer-api'
import { useOrderFormatting } from '@/hooks/use-order-formatting'
import { localizedName } from '@/lib/localized-name'

export function StaffCustomerReviews() {
  const { t, i18n } = useLingui()
  const { date } = useOrderFormatting()
  const [open, setOpen] = useState(false)
  const reviews = useQuery({
    queryKey: ['staff-customer-reviews'],
    queryFn: ({ signal }) => customerApi.reviews(signal),
    enabled: open,
  })

  return (
    <details className="relative rounded-lg border bg-background text-sm" onToggle={event => setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer px-3 py-2 font-medium">{t`Customer reviews`}</summary>
      <div className="absolute right-0 z-30 mt-1 max-h-96 w-80 max-w-[90vw] overflow-auto rounded-xl border bg-background p-3 shadow-lg">
        <p className="text-xs text-muted-foreground">{t`Most recent 100 reviews`}</p>
        {reviews.isLoading && <p>{t`Loading reviews...`}</p>}
        {reviews.error && <p role="alert" className="text-destructive">{t`Could not load customer reviews.`}</p>}
        {reviews.data?.length === 0 && <p className="text-muted-foreground">{t`No reviews yet.`}</p>}
        {reviews.data?.map(review => (
          <div key={review.id} className="space-y-1 border-b py-3 last:border-0">
            <p className="font-medium">
              {review.productName ? localizedName(review.productName, review.productNameEs, i18n.locale) : t`Restaurant`} · {review.stars}/5
            </p>
            <p className="whitespace-pre-wrap">{review.reason}</p>
            <p className="text-xs text-muted-foreground">{t`Table ${review.tableNumber}`} · {date(review.updatedAt)}</p>
          </div>
        ))}
      </div>
    </details>
  )
}
