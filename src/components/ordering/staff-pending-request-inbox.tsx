import { useLingui } from '@lingui/react/macro'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { customerApi } from '@/features/customer/customer-api'
import { useOrderFormatting } from '@/hooks/use-order-formatting'
import { queryKeys } from '@/lib/query-keys'

function CustomerAccounts() {
  const { t } = useLingui()
  const client = useQueryClient()
  const customers = useQuery({
    queryKey: ['staff-customers'],
    queryFn: ({ signal }) => customerApi.customers(signal),
  })
  const change = useMutation({
    mutationFn: ({ id, blocked }: { id: number; blocked: boolean }) =>
      customerApi.setCustomerBlocked(id, blocked),
    onSuccess: () => client.invalidateQueries({ queryKey: ['staff-customers'] }),
  })
  return (
    <div className="space-y-2 py-2">
      {customers.isLoading && <p>{t`Loading customers...`}</p>}
      {customers.error && <p role="alert">{t`Could not load customers.`}</p>}
      {customers.data?.length === 0 && <p>{t`No customers yet.`}</p>}
      {customers.data?.map(customer => {
        const email = customer.email
        return (
          <div
            key={customer.id}
            className="flex items-center justify-between gap-2"
          >
            <span className="min-w-0 break-all">{email}</span>
            <Button
              size="sm"
              variant="outline"
              disabled={change.isPending}
              aria-label={customer.blocked ? t`Unblock ${email}` : t`Block ${email}`}
              onClick={() => {
                if (
                  customer.blocked ||
                  window.confirm(t`Block ${email} from accessing tables and ordering?`)
                ) {
                  change.mutate({ id: customer.id, blocked: !customer.blocked })
                }
              }}
            >
              {customer.blocked ? t`Unblock` : t`Block`}
            </Button>
          </div>
        )
      })}
      {change.error && <p role="alert">{t`Could not change the customer status.`}</p>}
    </div>
  )
}

export function StaffPendingRequestInbox({ staffId }: { staffId: number }) {
  const { t } = useLingui()
  const { money } = useOrderFormatting()
  const client = useQueryClient()
  const [customersOpen, setCustomersOpen] = useState(false)
  const queryKey = ['staff-customer-requests'] as const
  const pending = useQuery({
    queryKey,
    queryFn: ({ signal }) => customerApi.pending(signal),
    refetchInterval: 5000,
  })
  const decide = useMutation({
    mutationFn: ({
      number,
      id,
      decision,
    }: {
      number: number
      id: number
      decision: 'approve' | 'reject'
    }) => customerApi.decide(number, id, staffId, decision),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey }),
        client.invalidateQueries({ queryKey: queryKeys.tableSessions }),
      ])
    },
  })

  return (
    <details className="bg-background relative rounded-lg border text-sm">
      <summary
        className="cursor-pointer px-3 py-2 font-medium"
        aria-live="polite"
      >
        {t`Customer requests`} ({pending.data?.length ?? 0})
      </summary>
      <div className="bg-background absolute right-0 z-30 mt-1 max-h-96 w-80 max-w-[90vw] overflow-auto rounded-xl border p-3 shadow-lg">
        <p className="text-muted-foreground mb-2 text-xs">{t`Confirm the guest is at the table before approving.`}</p>
        {pending.isLoading && <p>{t`Loading requests...`}</p>}
        {pending.error && (
          <p
            role="alert"
            className="text-destructive"
          >{t`Could not load customer requests.`}</p>
        )}
        {pending.data?.length === 0 && (
          <p className="text-muted-foreground">{t`No pending requests.`}</p>
        )}
        {pending.data?.map(item => (
          <div
            key={item.id}
            className="space-y-2 border-b py-3 last:border-0"
          >
            <p className="font-medium">
              {t`Table ${item.tableNumber}`}: {item.quantity} × {item.name}
            </p>
            {item.customerEmail && (
              <p className="text-muted-foreground break-all">{item.customerEmail}</p>
            )}
            <p className="text-muted-foreground">{money(item.unitPriceCents * item.quantity)}</p>
            <div className="flex gap-2">
              <Button
                size="sm"
                disabled={decide.isPending}
                onClick={() =>
                  decide.mutate({ number: item.tableNumber, id: item.id, decision: 'approve' })
                }
              >
                {t`Approve`}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={decide.isPending}
                onClick={() =>
                  decide.mutate({ number: item.tableNumber, id: item.id, decision: 'reject' })
                }
              >
                {t`Reject`}
              </Button>
            </div>
          </div>
        ))}
        {decide.error && (
          <p
            role="alert"
            className="text-destructive mt-2"
          >
            {t`Could not decide the request:`} {decide.error.message}
          </p>
        )}
        <details
          className="mt-3 border-t pt-3"
          onToggle={event => setCustomersOpen(event.currentTarget.open)}
        >
          <summary className="cursor-pointer font-medium">{t`Manage customers`}</summary>
          {customersOpen && <CustomerAccounts />}
        </details>
      </div>
    </details>
  )
}
