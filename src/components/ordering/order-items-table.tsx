import { useLingui } from '@lingui/react/macro'
import { ChevronDown, Minus, Plus } from 'lucide-react'
import { Fragment, useId, useState } from 'react'

import { Button } from '@/components/ui/button'
import type { OrderItem, TableSession } from '@/features/ordering/domain/ordering'
import { useOrderFormatting } from '@/hooks/use-order-formatting'
import { localizedName } from '@/lib/localized-name'
import { isNotEmptyArray } from '@/utils/is-not-empty-array'

export type OrderControls = {
  disabled: boolean
  canIncrease: (productId: number) => boolean
  onIncrease: (productId: number) => void
  onDecrease: (itemId: number) => void
}

function OrderItemRow({
  group,
  session,
  controls,
}: {
  group: OrderItem[]
  session: TableSession
  controls: OrderControls
}) {
  const { t, i18n } = useLingui()
  const format = useOrderFormatting()
  const [expanded, setExpanded] = useState(false)
  const detailsId = useId()
  const item = group[0]
  const name = localizedName(item.name, item.nameEs, i18n.locale)
  const quantity = group.reduce((sum, entry) => sum + entry.quantity, 0)
  const reducible = [...group].reverse().find(entry => entry.quantity > entry.paidQuantity)

  return (
    <Fragment>
      <tr className="border-b">
        <th
          scope="row"
          className="min-w-24 py-2 pr-2 text-start font-medium wrap-anywhere"
        >
          {name}
        </th>
        <td className="py-2 pr-2">
          <div className="flex items-center justify-center">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="min-h-11 min-w-11"
              aria-label={t`Decrease ${name}`}
              disabled={
                controls.disabled || !reducible || session.balanceCents < item.unitPriceCents
              }
              onClick={() => {
                if (reducible) controls.onDecrease(reducible.id)
              }}
            >
              <Minus aria-hidden="true" />
            </Button>
            <span className="min-w-5 text-center tabular-nums">{quantity}</span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="min-h-11 min-w-11"
              aria-label={t`Increase ${name}`}
              disabled={controls.disabled || !controls.canIncrease(item.productId)}
              onClick={() => controls.onIncrease(item.productId)}
            >
              <Plus aria-hidden="true" />
            </Button>
          </div>
        </td>
        <td className="py-2 pr-2 text-end whitespace-nowrap tabular-nums">
          {format.money(item.unitPriceCents)}
        </td>
        <td className="py-2">
          <div className="flex items-center justify-end">
            <span className="font-medium whitespace-nowrap tabular-nums">
              {format.money(item.unitPriceCents * quantity)}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="min-h-11 min-w-11"
              aria-label={t`Details for ${name}`}
              aria-expanded={expanded}
              aria-controls={expanded ? detailsId : undefined}
              onClick={() => setExpanded(!expanded)}
            >
              <ChevronDown
                aria-hidden="true"
                className={expanded ? 'rotate-180' : undefined}
              />
            </Button>
          </div>
        </td>
      </tr>
      {expanded && (
        <tr
          id={detailsId}
          className="bg-muted/30 border-b"
        >
          <td
            colSpan={4}
            className="text-muted-foreground space-y-1 px-3 py-3 text-xs"
          >
            {group.map(entry => (
              <p
                key={entry.id}
                className="wrap-anywhere"
              >
                {entry.quantity} × {t`Added by ${entry.staffName}`} ·{' '}
                <time dateTime={entry.addedAt}>{format.date(entry.addedAt)}</time>
              </p>
            ))}
          </td>
        </tr>
      )}
    </Fragment>
  )
}

export function OrderItemsTable({
  session,
  groups,
  controls,
}: {
  session: TableSession
  groups: OrderItem[][]
  controls: OrderControls
}) {
  const { t } = useLingui()
  return (
    <div
      role="region"
      aria-label={t`Current order`}
      tabIndex={0}
      className="max-h-60 min-h-0 max-w-full overflow-auto overscroll-contain @lg:max-h-none @lg:flex-1"
    >
      <table
        aria-label={t`Current order`}
        className="w-full min-w-[26rem] text-sm"
      >
        <thead className="text-muted-foreground border-b text-xs">
          <tr>
            <th
              scope="col"
              className="py-2 pr-2 text-start font-medium"
            >{t`Product`}</th>
            <th
              scope="col"
              className="py-2 pr-2 text-center font-medium"
            >{t`Units`}</th>
            <th
              scope="col"
              className="py-2 pr-2 text-end font-medium"
            >{t`Unit price`}</th>
            <th
              scope="col"
              className="py-2 pr-11 text-end font-medium"
            >{t`Total`}</th>
          </tr>
        </thead>
        <tbody>
          {!isNotEmptyArray(groups) && (
            <tr>
              <td
                colSpan={4}
                className="text-muted-foreground py-4"
              >{t`No products in this order.`}</td>
            </tr>
          )}
          {groups.map(group => (
            <OrderItemRow
              key={group[0].id}
              group={group}
              session={session}
              controls={controls}
            />
          ))}
        </tbody>
      </table>
    </div>
  )
}
