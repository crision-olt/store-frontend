import { useLingui } from '@lingui/react/macro'
import { useMemo, useState, type FormEvent } from 'react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { Offer, OfferInput } from '@/features/offers/domain/offer'
import {
  calculateOfferPricing,
  isOfferAmountValid,
  isOfferMinimumValid,
} from '@/features/offers/domain/offer-pricing'
import type { Product } from '@/features/products/domain/product'
import { localizedName } from '@/lib/localized-name'
import { isNil } from '@/utils/is-nil'
import { isNotBlankString } from '@/utils/is-not-blank-string'
import { isNotEmptyArray } from '@/utils/is-not-empty-array'
import { isNotNil } from '@/utils/is-not-nil'

const formatMoney = (locale: string) =>
  new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' })

export function OfferForm({
  offer,
  products,
  saving,
  error,
  onCancel,
  onSave,
}: {
  offer?: Offer
  products: Product[]
  saving: boolean
  error: unknown
  onCancel: () => void
  onSave: (input: OfferInput) => void
}) {
  const { t, i18n } = useLingui()
  const [name, setName] = useState(offer?.name ?? '')
  const [nameEs, setNameEs] = useState(offer?.nameEs ?? '')
  const [kind, setKind] = useState<OfferInput['kind']>(offer?.kind ?? 'menu')
  const [amount, setAmount] = useState(offer ? String(offer.amount) : '')
  const [minimum, setMinimum] = useState(offer?.minimumDistinctProducts?.toString() ?? '')
  const [selected, setSelected] = useState(() => new Set(offer?.productIds))
  const [search, setSearch] = useState('')
  const byId = useMemo(() => new Map(products.map(product => [product.id, product])), [products])
  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    return products.filter(
      ({ name, nameEs, sku }) =>
        name.toLowerCase().includes(term) ||
        (nameEs ?? '').toLowerCase().includes(term) ||
        sku.toLowerCase().includes(term),
    )
  }, [products, search])
  const selectedIds = [...selected]
  const unavailable = selectedIds.filter(id => !byId.has(id))
  const value = Number(amount)
  const validAmount = isOfferAmountValid(kind, amount)
  const { subtotalCents, total: calculatedTotal } = calculateOfferPricing(
    kind,
    value,
    selectedIds.map(id => byId.get(id)?.price ?? 0),
  )
  const fixed = kind === 'menu'
  const threshold = !fixed && minimum !== '' ? Number(minimum) : undefined
  const validThreshold = isNil(threshold) || isOfferMinimumValid(minimum, selected.size)
  const valid =
    isNotBlankString(name) &&
    isNotBlankString(nameEs) &&
    selected.size > 0 &&
    !isNotEmptyArray(unavailable) &&
    validAmount &&
    validThreshold
  const money = formatMoney(i18n.locale)
  const total = validAmount ? calculatedTotal : undefined

  const toggle = (id: number) =>
    setSelected(previous => {
      const next = new Set(previous)
      if (next.has(id)) next.delete(id)
      else if (next.size < 100) next.add(id)
      return next
    })
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (valid && !saving)
      onSave({
        name: name.trim(),
        nameEs: nameEs.trim(),
        kind,
        amount: value,
        productIds: selectedIds,
        ...(isNotNil(threshold) ? { minimumDistinctProducts: threshold } : {}),
      })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{offer ? t`Edit offer` : t`Create offer`}</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit}>
          <fieldset
            disabled={saving}
            className="flex flex-col gap-4"
          >
            <div className="flex flex-col gap-2">
              <Label htmlFor="offer-name">{t`Name (English)`}</Label>
              <Input
                id="offer-name"
                required
                maxLength={100}
                value={name}
                onChange={event => setName(event.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="offer-name-es">{t`Name (Spanish)`}</Label>
              <Input
                id="offer-name-es"
                required
                maxLength={100}
                value={nameEs}
                onChange={event => setNameEs(event.target.value)}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor="offer-kind">{t`Offer type`}</Label>
                <Select
                  value={kind}
                  disabled={saving}
                  onValueChange={next => {
                    if (isNotNil(next) && next !== kind) {
                      setKind(next)
                      setAmount('')
                      setMinimum('')
                    }
                  }}
                >
                  <SelectTrigger
                    id="offer-kind"
                    className="w-full"
                  >
                    <SelectValue>{fixed ? t`Menu` : t`Promotion`}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="menu">{t`Menu`}</SelectItem>
                    <SelectItem value="promotion">{t`Promotion`}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="offer-amount">{fixed ? t`Fixed price (€)` : t`Discount (%)`}</Label>
                <Input
                  id="offer-amount"
                  type="number"
                  step="0.01"
                  min={fixed ? 0 : 0.01}
                  max={fixed ? 99999999.99 : 100}
                  required
                  value={amount}
                  onChange={event => setAmount(event.target.value)}
                />
              </div>
            </div>
            <fieldset className="min-w-0">
              <legend className="mb-2 text-sm font-medium">
                {fixed ? t`Products in this bundle` : t`Eligible products`}
              </legend>
              {fixed && (
                <p className="text-muted-foreground mb-2 text-sm">{t`The bundle includes one of each selected product.`}</p>
              )}
              <Input
                type="search"
                aria-label={t`Find products`}
                placeholder={t`Find products`}
                value={search}
                onChange={event => setSearch(event.target.value)}
              />
              <div className="mt-2 max-h-52 overflow-auto rounded-md border">
                {visible.map(product => (
                  <label
                    key={product.id}
                    className="flex min-h-10 items-center gap-3 border-b px-3 py-2 text-sm last:border-b-0"
                  >
                    <input
                      type="checkbox"
                      className="accent-primary size-4 shrink-0"
                      checked={selected.has(product.id)}
                      disabled={selected.size >= 100 && !selected.has(product.id)}
                      onChange={() => toggle(product.id)}
                    />
                    <span className="min-w-0 flex-1 wrap-anywhere">
                      {localizedName(product.name, product.nameEs, i18n.locale)}{' '}
                      <span className="text-muted-foreground">{product.sku}</span>
                    </span>
                    <span className="shrink-0 tabular-nums">{money.format(product.price)}</span>
                  </label>
                ))}
                {!isNotEmptyArray(visible) && (
                  <p className="text-muted-foreground p-3 text-sm">{t`No matching products.`}</p>
                )}
              </div>
              <p className="text-muted-foreground mt-2 text-sm">{t`Selected products: ${selected.size} of 100`}</p>
              {isNotEmptyArray(unavailable) && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <p
                    role="alert"
                    className="text-destructive text-sm"
                  >{t`Remove unavailable products before saving.`}</p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setSelected(new Set(selectedIds.filter(id => byId.has(id))))}
                  >{t`Remove unavailable products`}</Button>
                </div>
              )}
            </fieldset>
            {!fixed && (
              <div className="flex flex-col gap-2">
                <Label htmlFor="offer-minimum">{t`Minimum different products (optional)`}</Label>
                <Input
                  id="offer-minimum"
                  type="number"
                  step={1}
                  min={1}
                  max={Math.max(1, selected.size)}
                  value={minimum}
                  onChange={event => setMinimum(event.target.value)}
                  aria-describedby="offer-minimum-help"
                  aria-invalid={!validThreshold}
                />
                <p
                  id="offer-minimum-help"
                  className="text-muted-foreground text-sm"
                >
                  {validThreshold
                    ? t`Leave blank to require every selected product. Extra units of the same product do not count toward the minimum.`
                    : t`Enter a whole number between 1 and the number of eligible products.`}
                </p>
              </div>
            )}
            {isNotNil(threshold) &&
              validThreshold &&
              validAmount &&
              !isNotEmptyArray(unavailable) && (
                <p className="bg-muted rounded-md px-3 py-2 text-sm">
                  {t`Qualifies with any ${threshold} different products from the selected list.`}
                </p>
              )}
            {isNil(threshold) && selected.size > 0 && !isNotEmptyArray(unavailable) && (
              <div className="bg-muted rounded-md px-3 py-2 text-sm tabular-nums">
                <p>
                  {t`Products subtotal`}: {money.format(subtotalCents / 100)}
                </p>
                {isNotNil(total) && (
                  <p className="font-semibold">
                    {t`Bundle total`}: {money.format(total)}
                  </p>
                )}
              </div>
            )}
            {error ? (
              <p
                role="alert"
                className="text-destructive text-sm"
              >{t`Could not save this offer. Check the price and selected products, then try again.`}</p>
            ) : null}
            <div className="flex justify-end gap-2">
              {offer && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={onCancel}
                >{t`Cancel`}</Button>
              )}
              <Button
                type="submit"
                disabled={!valid || saving}
              >
                {saving ? t`Saving…` : offer ? t`Save` : t`Create offer`}
              </Button>
            </div>
          </fieldset>
        </form>
      </CardContent>
    </Card>
  )
}
