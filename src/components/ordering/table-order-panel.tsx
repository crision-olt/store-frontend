import { useLingui } from '@lingui/react/macro'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { OrderReceipt } from '@/components/ordering/order-receipt'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { OrderVersion, StaffMember, TableSession } from '@/features/ordering/domain/ordering'
import { getUserName } from '@/features/users/domain/user-profile'
import { useAddOrderItem, useCloseTable } from '@/features/ordering/hooks'
import { useCategories, useProducts, useSubcategories } from '@/features/products/hooks'
import { hasHttpStatus } from '@/features/restaurant/application/http-error'
import { useOrderFormatting } from '@/hooks/use-order-formatting'
import { localizedName } from '@/lib/localized-name'
import { buildLinkWithRedirect } from '@/lib/redirect'

const catalogQuery = {}

export function TableOrderPanel({ number, staff, session, onClose, onClosed }: {
  number: number
  staff: StaffMember
  session?: TableSession
  onClose: () => void
  onClosed: (session: TableSession) => void
}) {
  const { t, i18n } = useLingui()
  const location = useLocation()
  const format = useOrderFormatting()
  const heading = useRef<HTMLHeadingElement>(null)
  const [search, setSearch] = useState('')
  const [categoryId, setCategoryId] = useState<number>()
  const [subcategoryId, setSubcategoryId] = useState<number>()
  const [confirmation, setConfirmation] = useState<OrderVersion>()
  const [notice, setNotice] = useState('')
  const products = useProducts(catalogQuery)
  const categories = useCategories()
  const subcategories = useSubcategories()
  const add = useAddOrderItem({
    onSuccess: () => setNotice(t`Product added.`),
  })
  const close = useCloseTable({
    onError: () => setConfirmation(undefined),
    onSuccess: (saved) => {
      setConfirmation(undefined)
      onClosed(saved)
    },
  })
  useEffect(() => { heading.current?.focus() }, [number])
  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase(i18n.locale)
    return products.data?.filter((product) =>
      product.categoryId === categoryId &&
      product.subcategoryId === (subcategoryId ?? null) &&
      localizedName(product.name, product.nameEs, i18n.locale).toLocaleLowerCase(i18n.locale).includes(query))
  }, [products.data, categoryId, subcategoryId, search, i18n.locale])
  const groups = useMemo(() => subcategories.data?.filter((group) => group.categoryId === categoryId) ?? [],
    [subcategories.data, categoryId])
  if ([products.error, categories.error, subcategories.error, add.error, close.error].some((error) => hasHttpStatus(error, 401))) {
    return <Navigate to={buildLinkWithRedirect('/login', location.pathname + location.search)} replace />
  }
  const busy = add.isPending || close.isPending
  const version = { staffId: staff.id, sessionId: session?.id ?? null, version: session?.version ?? 0 }
  const staffName = getUserName(staff)
  const mutationError = add.error ?? close.error

  return <div className="space-y-5">
    <header className="flex items-center justify-between gap-3">
      <h2 ref={heading} tabIndex={-1} className="text-lg font-semibold outline-none">{t`Table ${number}`}</h2>
      <Button variant="outline" onClick={onClose} disabled={busy}>{t`Close sidebar`}</Button>
    </header>
    <p className="wrap-anywhere text-sm text-muted-foreground">{t`Taking orders as ${staffName}`}</p>
    {notice && <p role="status" className="text-sm">{notice}</p>}
    {mutationError && <p role="alert" className="text-sm text-destructive">
      {hasHttpStatus(mutationError, 409)
        ? t`The table changed. Review the refreshed order before trying again.`
        : hasHttpStatus(mutationError, 400)
          ? t`This selection is no longer valid. Check the staff member and quantities.`
          : t`Could not save this change. Reload the order before retrying to check whether it was saved.`}
    </p>}
    <section className="space-y-3">
      <h3 className="font-semibold">{t`Products`}</h3>
      {categories.isError || subcategories.isError ? <div>
        <p role="alert">{t`Could not load product categories.`}</p>
        <Button variant="outline" onClick={() => { void categories.refetch(); void subcategories.refetch() }}>{t`Try again`}</Button>
      </div> : !categories.data || !subcategories.data ? <p>{t`Loading categories…`}</p> : <>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t`Categories`}>
          {categories.data.map((category) => <Button key={category.id}
            className="min-h-11 max-w-full whitespace-normal wrap-anywhere"
            variant={categoryId === category.id ? 'default' : 'outline'} aria-pressed={categoryId === category.id}
            onClick={() => { setCategoryId(category.id); setSubcategoryId(undefined); setSearch('') }}>
            {localizedName(category.name, category.nameEs, i18n.locale)}
          </Button>)}
        </div>
        {categoryId !== undefined && groups.length > 0 && <div className="flex flex-wrap gap-2" role="group" aria-label={t`Subcategories`}>
          <Button className="min-h-11" variant={subcategoryId === undefined ? 'secondary' : 'outline'}
            aria-pressed={subcategoryId === undefined} onClick={() => setSubcategoryId(undefined)}>{t`Without subcategory`}</Button>
          {groups.map((group) => <Button key={group.id} className="min-h-11 max-w-full whitespace-normal wrap-anywhere"
            variant={subcategoryId === group.id ? 'secondary' : 'outline'} aria-pressed={subcategoryId === group.id}
            onClick={() => setSubcategoryId(group.id)}>
            {localizedName(group.name, group.nameEs, i18n.locale)}
          </Button>)}
        </div>}
      </>}
      <Label htmlFor="order-product-search">{t`Search products`}</Label>
      <Input id="order-product-search" type="search" value={search} disabled={categoryId === undefined}
        onChange={(event) => setSearch(event.target.value)} />
      {products.isError ? <div>
        <p role="alert">{t`Could not load products.`}</p>
        <Button variant="outline" onClick={() => void products.refetch()}>{t`Try again`}</Button>
      </div> : categoryId === undefined ? <p className="text-sm text-muted-foreground">{t`Select a category to see its products.`}</p>
        : !filtered ? <p>{t`Loading products…`}</p> : categories.isError || subcategories.isError ? null
          : filtered.length === 0 ? <p>{t`No products found.`}</p> : (
        <ul className="max-h-60 space-y-2 overflow-auto">
          {filtered.map((product) => {
            const name = localizedName(product.name, product.nameEs, i18n.locale)
            return <li key={product.id}>
              <Button variant="outline" className="min-h-11 w-full justify-between gap-3 whitespace-normal text-start"
                disabled={busy || confirmation !== undefined}
                aria-label={t`Add ${name}`} onClick={() => {
                  setNotice(''); close.reset()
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
    {session && <section className="space-y-3 border-t pt-4">
      <h3 className="font-semibold">{t`Close table`}</h3>
      <p className="text-sm text-muted-foreground">{t`Generate the invoice and free this table. No payment will be recorded.`}</p>
      {!confirmation ? <Button className="min-h-11 w-full whitespace-normal" disabled={busy}
        onClick={() => { add.reset(); close.reset(); setConfirmation(version) }}>{t`Close table and generate invoice`}</Button>
        : <div className="space-y-2 rounded-lg border p-3">
          <p className="text-sm">{t`Close this order for ${format.money(session.totalCents)} and generate its invoice?`}</p>
          <Button type="button" className="min-h-11 w-full" disabled={busy} onClick={() =>
            close.mutate({ number, input: confirmation })}>
            {t`Confirm close`}
          </Button>
          <Button type="button" variant="outline" className="w-full" disabled={busy} onClick={() => setConfirmation(undefined)}>{t`Cancel`}</Button>
        </div>}
    </section>}
  </div>
}
