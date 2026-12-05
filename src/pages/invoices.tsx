import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'

import { RequireAuth } from '@/components/auth/require-auth'
import { OrderReceipt } from '@/components/ordering/order-receipt'
import { StoreLayout } from '@/components/store-layout'
import { Button } from '@/components/ui/button'
import { useInvoices } from '@/features/ordering/hooks'
import { hasHttpStatus } from '@/features/restaurant/application/http-error'
import { useOrderFormatting } from '@/hooks/use-order-formatting'
import { buildLinkWithRedirect } from '@/lib/redirect'
import { isNotEmptyArray } from '@/utils/is-not-empty-array'
import { isNotNil } from '@/utils/is-not-nil'

function InvoicesContent() {
  const { t } = useLingui()
  const location = useLocation()
  const format = useOrderFormatting()
  const [before, setBefore] = useState<number>()
  const invoices = useInvoices(before)
  if (hasHttpStatus(invoices.error, 401)) {
    return (
      <Navigate
        to={buildLinkWithRedirect('/login', location.pathname + location.search)}
        replace
      />
    )
  }
  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">{t`Invoices`}</h1>
        <p className="text-muted-foreground text-sm">{t`Historical table receipts keep the original items, prices and staff attribution, even after catalog changes.`}</p>
      </header>
      {invoices.isError ? (
        <div className="space-y-3">
          <p role="alert">{t`Could not load invoices.`}</p>
          <Button
            variant="outline"
            onClick={() => void invoices.refetch()}
          >{t`Try again`}</Button>
        </div>
      ) : !invoices.data ? (
        <p>{t`Loading invoices…`}</p>
      ) : !isNotEmptyArray(invoices.data) ? (
        <p>{t`No invoices found.`}</p>
      ) : (
        <ul className="space-y-3">
          {invoices.data.map(invoice => (
            <li key={invoice.id}>
              <details className="bg-card rounded-xl border p-4">
                <summary className="cursor-pointer space-x-2 rounded-sm font-medium wrap-anywhere focus-visible:outline-2">
                  <span>{t`Invoice #${invoice.id}`}</span>
                  <span>· {invoice.tableName}</span>
                  <span>· {format.date(invoice.closedAt ?? invoice.openedAt)}</span>
                  <span>· {format.money(invoice.totalCents)}</span>
                </summary>
                <div className="mt-4">
                  <OrderReceipt session={invoice} />
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-3">
        {isNotNil(before) && (
          <Button
            variant="outline"
            onClick={() => setBefore(undefined)}
          >{t`Latest invoices`}</Button>
        )}
        {invoices.data?.length === 50 && (
          <Button
            variant="outline"
            disabled={invoices.isFetching}
            onClick={() => setBefore(invoices.data?.at(-1)?.id)}
          >{t`Older invoices`}</Button>
        )}
      </div>
    </div>
  )
}

export function InvoicesPage() {
  return (
    <RequireAuth>
      <StoreLayout>
        <InvoicesContent />
      </StoreLayout>
    </RequireAuth>
  )
}
