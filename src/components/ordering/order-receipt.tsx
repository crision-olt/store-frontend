import { useLingui } from '@lingui/react/macro'
import { Minus, Plus } from 'lucide-react'
import { useMemo } from 'react'
import { Button } from '@/components/ui/button'
import type { OrderItem, TableSession } from '@/features/ordering/domain/ordering'
import { useOrderFormatting } from '@/hooks/use-order-formatting'
import { localizedName } from '@/lib/localized-name'

type OrderControls = {
  disabled: boolean
  canIncrease: (productId: number) => boolean
  onIncrease: (productId: number) => void
  onDecrease: (itemId: number) => void
}

export function OrderReceipt({ session, controls }: { session: TableSession; controls?: OrderControls }) {
  const { t, i18n } = useLingui()
  const format = useOrderFormatting()
  const editable = controls !== undefined
  const groupedItems = useMemo(() => {
    if (!editable) return session.items.map((item) => [item])
    const groups = new Map<string, OrderItem[]>()
    for (const item of session.items) {
      const key = JSON.stringify([item.productId, item.name, item.nameEs, item.unitPriceCents])
      const group = groups.get(key)
      if (group) group.push(item)
      else groups.set(key, [item])
    }
    return [...groups.values()]
  }, [session.items, editable])
  return <div className="space-y-4">
    <dl className="grid grid-cols-2 gap-3 text-sm">
      <div><dt className="text-muted-foreground">{t`Opened`}</dt><dd><time dateTime={session.openedAt}>{format.date(session.openedAt)}</time></dd></div>
      {session.paidAt && <div><dt className="text-muted-foreground">{t`Paid`}</dt><dd><time dateTime={session.paidAt}>{format.date(session.paidAt)}</time></dd></div>}
      {session.closedAt && <div><dt className="text-muted-foreground">{t`Closed`}</dt><dd><time dateTime={session.closedAt}>{format.date(session.closedAt)}</time></dd></div>}
    </dl>
    <ul className="divide-y">
      {groupedItems.map((group) => {
        const item = group[0]
        const name = localizedName(item.name, item.nameEs, i18n.locale)
        const quantity = group.reduce((sum, entry) => sum + entry.quantity, 0)
        const reducible = [...group].reverse().find((entry) => entry.quantity > entry.paidQuantity)
        return <li key={item.id} className="space-y-1 py-3">
        <div className="flex items-start justify-between gap-3">
          <span className="min-w-0 wrap-anywhere">{quantity} × {name}</span>
          <strong className="shrink-0 tabular-nums">{format.money(item.unitPriceCents * quantity)}</strong>
        </div>
        <p className="text-xs text-muted-foreground">{t`Unit price`}: {format.money(item.unitPriceCents)}</p>
        {group.length === 1 ? <p className="wrap-anywhere text-xs text-muted-foreground">
          {t`Added by ${item.staffName}`} · <time dateTime={item.addedAt}>{format.date(item.addedAt)}</time>
        </p> : <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer">{t`Order history`}</summary>
          {group.map((entry) => <p key={entry.id} className="wrap-anywhere">
          {t`Added by ${entry.staffName}`} · <time dateTime={entry.addedAt}>{format.date(entry.addedAt)}</time>
          </p>)}
        </details>}
        {controls && <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="icon" className="min-h-11 min-w-11"
            aria-label={t`Decrease ${name}`}
            disabled={controls.disabled || !reducible || session.balanceCents < item.unitPriceCents}
            onClick={() => { if (reducible) controls.onDecrease(reducible.id) }}>
            <Minus aria-hidden="true" />
          </Button>
          <span className="min-w-6 text-center tabular-nums">{quantity}</span>
          <Button type="button" variant="outline" size="icon" className="min-h-11 min-w-11"
            aria-label={t`Increase ${name}`} disabled={controls.disabled || !controls.canIncrease(item.productId)}
            onClick={() => controls.onIncrease(item.productId)}>
            <Plus aria-hidden="true" />
          </Button>
        </div>}
      </li>})}
    </ul>
    <dl className="space-y-2 border-t pt-3 text-sm">
      <div className="flex justify-between gap-3"><dt>{t`Total`}</dt><dd>{format.money(session.totalCents)}</dd></div>
      <div className="flex justify-between gap-3"><dt>{t`Already paid`}</dt><dd>{format.money(session.paidCents)}</dd></div>
      <div className="flex justify-between gap-3 font-semibold"><dt>{t`Remaining`}</dt><dd>{format.money(session.balanceCents)}</dd></div>
    </dl>
    {session.payments.length > 0 && <section className="space-y-2">
      <h3 className="font-medium">{t`Payments`}</h3>
      <ul className="space-y-2 text-sm">{session.payments.map((payment) => <li key={payment.id} className="wrap-anywhere">
        <strong>{format.money(payment.amountCents)}</strong> · {payment.method === 'cash' ? t`Cash` : payment.method === 'card' ? t`Card` : t`Other`}
        <p className="text-xs text-muted-foreground">{payment.staffName} · <time dateTime={payment.paidAt}>{format.date(payment.paidAt)}</time></p>
      </li>)}</ul>
    </section>}
  </div>
}
