import { useLingui } from '@lingui/react/macro'
import { useMemo } from 'react'

import { OrderItemsTable, type OrderControls } from '@/components/ordering/order-items-table'
import type { OrderItem, TableSession } from '@/features/ordering/domain/ordering'
import { useOrderFormatting } from '@/hooks/use-order-formatting'
import { localizedName } from '@/lib/localized-name'
import { isNotEmptyArray } from '@/utils/is-not-empty-array'
import { isNotNil } from '@/utils/is-not-nil'

export function OrderReceipt({
  session,
  controls,
}: {
  session: TableSession
  controls?: OrderControls
}) {
  const { t, i18n } = useLingui()
  const format = useOrderFormatting()
  const editable = isNotNil(controls)
  const groupedItems = useMemo(() => {
    if (!editable) return []
    const groups = new Map<string, OrderItem[]>()
    for (const item of session.items) {
      const key = JSON.stringify([item.productId, item.name, item.nameEs, item.unitPriceCents])
      const group = groups.get(key)
      if (group) group.push(item)
      else groups.set(key, [item])
    }
    return [...groups.values()]
  }, [session.items, editable])
  const dates = (
    <dl className="grid grid-cols-2 gap-3 text-sm">
      <div>
        <dt className="text-muted-foreground">{t`Opened`}</dt>
        <dd>
          <time dateTime={session.openedAt}>{format.date(session.openedAt)}</time>
        </dd>
      </div>
      {session.paidAt && (
        <div>
          <dt className="text-muted-foreground">{t`Paid`}</dt>
          <dd>
            <time dateTime={session.paidAt}>{format.date(session.paidAt)}</time>
          </dd>
        </div>
      )}
      {session.closedAt && (
        <div>
          <dt className="text-muted-foreground">{t`Closed`}</dt>
          <dd>
            <time dateTime={session.closedAt}>{format.date(session.closedAt)}</time>
          </dd>
        </div>
      )}
    </dl>
  )
  return (
    <div className={controls ? 'flex min-h-0 flex-1 flex-col' : 'space-y-4'}>
      {!controls && dates}
      {controls ? (
        <OrderItemsTable
          session={session}
          groups={groupedItems}
          controls={controls}
        />
      ) : (
        <ul className="divide-y">
          {session.items.map(item => (
            <li
              key={item.id}
              className="space-y-1 py-3"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="min-w-0 wrap-anywhere">
                  {item.quantity} × {localizedName(item.name, item.nameEs, i18n.locale)}
                </span>
                <strong className="shrink-0 tabular-nums">
                  {format.money(item.unitPriceCents * item.quantity)}
                </strong>
              </div>
              <p className="text-muted-foreground text-xs">
                {t`Unit price`}: {format.money(item.unitPriceCents)}
              </p>
              <p className="text-muted-foreground text-xs wrap-anywhere">
                {t`Added by ${item.staffName}`} ·{' '}
                <time dateTime={item.addedAt}>{format.date(item.addedAt)}</time>
              </p>
            </li>
          ))}
        </ul>
      )}
      <div className={controls ? 'mt-auto shrink-0 space-y-4 pt-4' : 'space-y-4'}>
        {controls && dates}
        <dl className="space-y-2 border-t pt-3 text-sm">
          <div className="flex justify-between gap-3">
            <dt>{t`Total`}</dt>
            <dd>{format.money(session.totalCents)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt>{t`Already paid`}</dt>
            <dd>{format.money(session.paidCents)}</dd>
          </div>
          <div className="flex justify-between gap-3 font-semibold">
            <dt>{t`Remaining`}</dt>
            <dd>{format.money(session.balanceCents)}</dd>
          </div>
        </dl>
        {isNotEmptyArray(session.payments) && (
          <section className="space-y-2">
            <h3 className="font-medium">{t`Payments`}</h3>
            <ul className="space-y-2 text-sm">
              {session.payments.map(payment => (
                <li
                  key={payment.id}
                  className="wrap-anywhere"
                >
                  <strong>{format.money(payment.amountCents)}</strong> ·{' '}
                  {payment.method === 'cash'
                    ? t`Cash`
                    : payment.method === 'card'
                      ? t`Card`
                      : t`Other`}
                  <p className="text-muted-foreground text-xs">
                    {payment.staffName} ·{' '}
                    <time dateTime={payment.paidAt}>{format.date(payment.paidAt)}</time>
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  )
}
