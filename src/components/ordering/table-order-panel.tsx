import { useLingui } from '@lingui/react/macro'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { OrderReceipt } from '@/components/ordering/order-receipt'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { PaymentMethod, PaymentMode, RecordPayment, StaffMember, TableSession } from '@/features/ordering/domain/ordering'
import { useAddOrderItem, useRecordTablePayment } from '@/features/ordering/hooks'
import { useProducts } from '@/features/products/hooks'
import { hasHttpStatus } from '@/features/restaurant/application/http-error'
import { useOrderFormatting } from '@/hooks/use-order-formatting'
import { localizedName } from '@/lib/localized-name'
import { buildLinkWithRedirect } from '@/lib/redirect'

const selectClass = 'min-h-11 w-full rounded-md border bg-background px-3 text-base'
const catalogQuery = {}

export function TableOrderPanel({ number, staff, session, onClose, onPaid }: {
  number: number
  staff: StaffMember
  session?: TableSession
  onClose: () => void
  onPaid: (session: TableSession) => void
}) {
  const { t, i18n } = useLingui()
  const location = useLocation()
  const format = useOrderFormatting()
  const heading = useRef<HTMLHeadingElement>(null)
  const [search, setSearch] = useState('')
  const [mode, setMode] = useState<PaymentMode>('full')
  const [method, setMethod] = useState<PaymentMethod>('card')
  const [people, setPeople] = useState('2')
  const [selectedItems, setSelectedItems] = useState<Record<number, number>>({})
  const [confirmation, setConfirmation] = useState<{ input: RecordPayment; amount: number }>()
  const [notice, setNotice] = useState('')
  const products = useProducts(catalogQuery)
  const add = useAddOrderItem({
    onSuccess: () => setNotice(t`Product added.`),
  })
  const payment = useRecordTablePayment({
    onError: () => setConfirmation(undefined),
    onSuccess: (saved) => {
      setConfirmation(undefined)
      setSelectedItems({})
      setNotice(t`Payment recorded.`)
      if (saved.closedAt) onPaid(saved)
    },
  })
  useEffect(() => { heading.current?.focus() }, [number])
  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase(i18n.locale)
    return products.data?.filter((product) =>
      localizedName(product.name, product.nameEs, i18n.locale).toLocaleLowerCase(i18n.locale).includes(query))
  }, [products.data, search, i18n.locale])
  if ([products.error, add.error, payment.error].some((error) => hasHttpStatus(error, 401))) {
    return <Navigate to={buildLinkWithRedirect('/login', location.pathname + location.search)} replace />
  }
  const busy = add.isPending || payment.isPending
  const version = { staffId: staff.id, sessionId: session?.id ?? null, version: session?.version ?? 0 }
  const existingMode = session?.payments[0]?.mode
  const splitParts = session?.equalParts ?? Number(people)
  const splitTotal = session?.equalTotalCents ?? session?.balanceCents ?? 0
  const equalAmount = Math.floor(splitTotal / splitParts) + ((session?.equalPartsPaid ?? 0) < splitTotal % splitParts ? 1 : 0)
  const selections = Object.entries(selectedItems).filter(([, quantity]) => quantity > 0)
    .map(([itemId, quantity]) => ({ itemId: Number(itemId), quantity }))
  const amount = mode === 'full' ? session?.balanceCents ?? 0 : mode === 'equal' ? equalAmount
    : selections.reduce((sum, choice) => sum + (session?.items.find((item) => item.id === choice.itemId)?.unitPriceCents ?? 0) * choice.quantity, 0)
  const valid = session !== undefined && (mode === 'full' ||
    (mode === 'equal' ? Number.isInteger(splitParts) && splitParts >= 2 && splitParts <= 100 && splitTotal >= splitParts
      : selections.length > 0 && selections.every((choice) => {
        const item = session.items.find((candidate) => candidate.id === choice.itemId)
        return item && Number.isInteger(choice.quantity) && choice.quantity <= item.quantity - item.paidQuantity
      })))
  const mutationError = add.error ?? payment.error
  const resetReview = () => { setConfirmation(undefined); setNotice('') }

  return <div className="space-y-5">
    <header className="flex items-center justify-between gap-3">
      <h2 ref={heading} tabIndex={-1} className="text-lg font-semibold outline-none">{t`Table ${number}`}</h2>
      <Button variant="outline" onClick={onClose} disabled={busy}>{t`Close sidebar`}</Button>
    </header>
    <p className="wrap-anywhere text-sm text-muted-foreground">{t`Taking orders as ${staff.email}`}</p>
    {notice && <p role="status" className="text-sm">{notice}</p>}
    {mutationError && <p role="alert" className="text-sm text-destructive">
      {hasHttpStatus(mutationError, 409)
        ? t`The table changed. Review the refreshed order before trying again.`
        : hasHttpStatus(mutationError, 400)
          ? t`This selection is no longer valid. Check the staff member, split method and quantities.`
          : t`Could not save this change. Reload the order before retrying to check whether it was saved.`}
    </p>}
    <section className="space-y-3">
      <h3 className="font-semibold">{t`Products`}</h3>
      <Label htmlFor="order-product-search">{t`Search products`}</Label>
      <Input id="order-product-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
      {products.isError ? <div>
        <p role="alert">{t`Could not load products.`}</p>
        <Button variant="outline" onClick={() => void products.refetch()}>{t`Try again`}</Button>
      </div> : !filtered ? <p>{t`Loading products…`}</p> : filtered.length === 0 ? <p>{t`No products found.`}</p> : (
        <ul className="max-h-60 space-y-2 overflow-auto">
          {filtered.map((product) => {
            const name = localizedName(product.name, product.nameEs, i18n.locale)
            return <li key={product.id}>
              <Button variant="outline" className="min-h-11 w-full justify-between gap-3 whitespace-normal text-start"
                disabled={busy || confirmation !== undefined}
                aria-label={t`Add ${name}`} onClick={() => {
                  setNotice(''); payment.reset()
                  add.mutate({ number, input: { ...version, productId: product.id, quantity: 1 } })
                }}>
                <span className="min-w-0 wrap-anywhere">{name}</span>
                <span className="shrink-0 tabular-nums">{format.money(Math.round(product.price * 100))}</span>
              </Button>
            </li>
          })}
        </ul>
      )}
    </section>
    <section className="space-y-3 border-t pt-4">
      <h3 className="font-semibold">{t`Current order`}</h3>
      {session ? <OrderReceipt session={session} /> : <p className="text-sm text-muted-foreground">{t`No orders yet. Adding the first product opens this table.`}</p>}
    </section>
    {session && <form className="space-y-3 border-t pt-4" onSubmit={(event) => {
      event.preventDefault()
      if (!valid || busy) return
      add.reset(); payment.reset()
      setConfirmation({
        amount,
        input: {
          ...version, mode, method,
          ...(mode === 'equal' && session.equalParts === null ? { people: splitParts } : {}),
          ...(mode === 'items' ? { items: selections } : {}),
        },
      })
    }}>
      <h3 className="font-semibold">{t`Payment`}</h3>
      <p className="text-xs text-muted-foreground">{t`Record a completed payment. This does not charge a card.`}</p>
      <Label htmlFor="split-payment">{t`Split payment`}</Label>
      <select id="split-payment" className={selectClass} value={mode} disabled={busy} onChange={(event) => {
        const value = event.target.value
        if (value === 'full' || value === 'equal' || value === 'items') { setMode(value); resetReview() }
      }}>
        <option value="full">{t`Full remaining balance`}</option>
        <option value="equal" disabled={existingMode === 'items'}>{t`Split equally`}</option>
        <option value="items" disabled={existingMode === 'equal'}>{t`Selected items`}</option>
      </select>
      {mode === 'equal' && (session.equalPartsRemaining === null ? <div className="space-y-2">
        <Label htmlFor="split-people">{t`Number of people`}</Label>
        <Input id="split-people" type="number" min="2" max="100" step="1" required value={people} disabled={busy}
          onChange={(event) => { setPeople(event.target.value); resetReview() }} />
      </div> : <p className="text-sm">{t`${session.equalPartsRemaining} equal shares remaining.`}</p>)}
      {mode === 'items' && <fieldset className="space-y-3">
        <legend className="mb-2 text-sm">{t`Choose quantities to pay`}</legend>
        {session.items.filter((item) => item.quantity > item.paidQuantity).map((item) => {
          const name = localizedName(item.name, item.nameEs, i18n.locale)
          return <div key={item.id} className="space-y-1">
            <Label htmlFor={`pay-item-${item.id}`}>{name} · {format.money(item.unitPriceCents)} · {t`Unpaid`}: {item.quantity - item.paidQuantity}</Label>
            <Input id={`pay-item-${item.id}`} type="number" min="0" max={item.quantity - item.paidQuantity} step="1"
              value={selectedItems[item.id] ?? 0} disabled={busy}
              onChange={(event) => {
                setSelectedItems((previous) => ({ ...previous, [item.id]: Number(event.target.value) }))
                resetReview()
              }} />
          </div>
        })}
      </fieldset>}
      <Label htmlFor="payment-method">{t`Payment method`}</Label>
      <select id="payment-method" className={selectClass} value={method} disabled={busy} onChange={(event) => {
        const value = event.target.value
        if (value === 'cash' || value === 'card' || value === 'other') { setMethod(value); resetReview() }
      }}>
        <option value="card">{t`Card`}</option><option value="cash">{t`Cash`}</option><option value="other">{t`Other`}</option>
      </select>
      <p className="text-sm font-medium">{t`Payment amount`}: {Number.isFinite(amount) ? format.money(amount) : '—'}</p>
      {!confirmation ? <Button type="submit" className="min-h-11 w-full" disabled={!valid || busy}>{t`Review payment`}</Button>
        : <div className="space-y-2 rounded-lg border p-3">
          <p className="text-sm">{t`Confirm the received payment before recording it.`}</p>
          <Button type="button" className="min-h-11 w-full" disabled={busy} onClick={() =>
            payment.mutate({ number, input: confirmation.input })}>
            {t`Confirm payment ${format.money(confirmation.amount)}`}
          </Button>
          <Button type="button" variant="outline" className="w-full" disabled={busy} onClick={() => setConfirmation(undefined)}>{t`Cancel`}</Button>
        </div>}
    </form>}
  </div>
}
