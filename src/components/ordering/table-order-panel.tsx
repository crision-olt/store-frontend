import { useLingui } from '@lingui/react/macro'
import { ChevronRight, House, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'

import { CatalogGroupButton } from '@/components/ordering/catalog-group-button'
import { OrderReceipt } from '@/components/ordering/order-receipt'
import { VisitCodeControl } from '@/components/ordering/visit-code-control'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { OrderVersion, StaffMember, TableSession } from '@/features/ordering/domain/ordering'
import { useAddOrderItem, useCloseTable, useDecreaseOrderItem } from '@/features/ordering/hooks'
import { useCategories, useProducts, useSubcategories } from '@/features/products/hooks'
import { hasHttpStatus } from '@/features/restaurant/application/http-error'
import { getUserName } from '@/features/users/domain/user-profile'
import { useOrderFormatting } from '@/hooks/use-order-formatting'
import { localizedName } from '@/lib/localized-name'
import { buildLinkWithRedirect } from '@/lib/redirect'
import { isNil } from '@/utils/is-nil'
import { isNotEmptyArray } from '@/utils/is-not-empty-array'
import { isNotNil } from '@/utils/is-not-nil'

const catalogQuery = {}
const categoryBreadcrumbClass =
  'inline-flex h-11 min-h-11 items-center border border-transparent px-2 text-sm font-medium md:px-2'

export function TableOrderPanel({
  number,
  staff,
  session,
  onClose,
  onClosed,
}: {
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
  const catalogHeading = useRef<HTMLDivElement>(null)
  const [search, setSearch] = useState('')
  const [categoryId, setCategoryId] = useState<number>()
  const [subcategoryId, setSubcategoryId] = useState<number>()
  const [confirmation, setConfirmation] = useState<OrderVersion>()
  const products = useProducts(catalogQuery)
  const categories = useCategories()
  const subcategories = useSubcategories()
  const add = useAddOrderItem()
  const decrease = useDecreaseOrderItem()
  const close = useCloseTable({
    onError: () => setConfirmation(undefined),
    onSuccess: saved => {
      setConfirmation(undefined)
      onClosed(saved)
    },
  })
  useEffect(() => {
    heading.current?.focus()
  }, [number])
  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase(i18n.locale)
    const matches = products.data?.filter(
      product =>
        (isNil(categoryId) || product.categoryId === categoryId) &&
        (isNil(subcategoryId) || product.subcategoryId === subcategoryId) &&
        localizedName(product.name, product.nameEs, i18n.locale)
          .toLocaleLowerCase(i18n.locale)
          .includes(query),
    )
    if (!matches || isNil(categoryId) || isNotNil(subcategoryId)) return matches
    return matches.sort(
      (a, b) => Number(isNotNil(a.subcategoryId)) - Number(isNotNil(b.subcategoryId)),
    )
  }, [products.data, categoryId, subcategoryId, search, i18n.locale])
  const groups = useMemo(
    () => subcategories.data?.filter(group => group.categoryId === categoryId) ?? [],
    [subcategories.data, categoryId],
  )
  const selectedCategory = categories.data?.find(category => category.id === categoryId)
  const selectedSubcategory = groups.find(group => group.id === subcategoryId)
  if (
    [
      products.error,
      categories.error,
      subcategories.error,
      add.error,
      decrease.error,
      close.error,
    ].some(error => hasHttpStatus(error, 401))
  ) {
    return (
      <Navigate
        to={buildLinkWithRedirect('/login', location.pathname + location.search)}
        replace
      />
    )
  }
  const busy = add.isPending || decrease.isPending || close.isPending
  const version = {
    staffId: staff.id,
    sessionId: session?.id ?? null,
    version: session?.version ?? 0,
  }
  const staffName = getUserName(staff)
  const mutationError = add.error ?? decrease.error ?? close.error

  return (
    <div className="@container min-h-full @lg:h-full">
      <div className="relative grid min-h-full grid-rows-[auto_auto_1fr] gap-5 @lg:h-full @lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] @lg:grid-rows-[auto_minmax(0,1fr)]">
        <header className="flex min-w-0 items-center justify-between gap-3 @lg:col-start-1 @lg:row-start-1">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2
              ref={heading}
              tabIndex={-1}
              className="text-lg font-semibold outline-none"
            >{t`Table ${number}`}</h2>
            <p className="text-muted-foreground text-sm wrap-anywhere">{t`Taking orders as ${staffName}`}</p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="min-h-11 min-w-11 shrink-0 @lg:absolute @lg:top-0 @lg:right-0"
            aria-label={t`Close order panel`}
            onClick={onClose}
            disabled={busy}
          >
            <X aria-hidden="true" />
          </Button>
        </header>
        <section className="min-w-0 space-y-3 @lg:col-start-1 @lg:row-start-2 @lg:min-h-0 @lg:overflow-y-auto">
          <div
            ref={catalogHeading}
            tabIndex={-1}
            className="flex h-11 min-w-0 items-center outline-none"
          >
            <nav
              aria-label={t`Product categories`}
              className="min-w-0 overflow-x-auto"
            >
              <ol className="flex w-max items-center gap-x-1 text-sm">
                <li>
                  {selectedCategory ? (
                    <Button
                      type="button"
                      variant="ghost"
                      className="min-h-11 gap-1 px-2"
                      onClick={() => {
                        catalogHeading.current?.focus()
                        setCategoryId(undefined)
                        setSubcategoryId(undefined)
                        setSearch('')
                      }}
                    >
                      <House
                        aria-hidden="true"
                        className="size-4"
                      />
                      {t`Categories`}
                    </Button>
                  ) : (
                    <span
                      aria-current="page"
                      className="inline-flex h-11 items-center gap-1 px-2 font-medium"
                    >
                      <House
                        aria-hidden="true"
                        className="size-4"
                      />
                      {t`Categories`}
                    </span>
                  )}
                </li>
                {selectedCategory && (
                  <li className="flex min-w-0 items-center gap-1">
                    <ChevronRight
                      aria-hidden="true"
                      className="text-muted-foreground size-4 shrink-0"
                    />
                    {selectedSubcategory ? (
                      <Button
                        type="button"
                        variant="ghost"
                        aria-current="page"
                        className={categoryBreadcrumbClass}
                        onClick={() => {
                          catalogHeading.current?.focus()
                          setSubcategoryId(undefined)
                        }}
                      >
                        {localizedName(selectedCategory.name, selectedCategory.nameEs, i18n.locale)}
                      </Button>
                    ) : (
                      <span
                        aria-current="page"
                        className={categoryBreadcrumbClass}
                      >
                        {localizedName(selectedCategory.name, selectedCategory.nameEs, i18n.locale)}
                      </span>
                    )}
                  </li>
                )}
              </ol>
            </nav>
          </div>
          {categories.isError || subcategories.isError ? (
            <div>
              <p role="alert">{t`Could not load product categories.`}</p>
              <Button
                variant="outline"
                onClick={() => {
                  void categories.refetch()
                  void subcategories.refetch()
                }}
              >{t`Try again`}</Button>
            </div>
          ) : !categories.data || !subcategories.data ? (
            <p>{t`Loading categories…`}</p>
          ) : (
            <>
              {isNil(categoryId) && (
                <div
                  className="grid grid-cols-2 gap-3"
                  role="group"
                  aria-label={t`Categories`}
                >
                  {categories.data.map(category => (
                    <CatalogGroupButton
                      key={category.id}
                      label={localizedName(category.name, category.nameEs, i18n.locale)}
                      imageUrl={category.imageUrl}
                      selected={categoryId === category.id}
                      onClick={() => {
                        catalogHeading.current?.focus()
                        setCategoryId(category.id)
                        setSubcategoryId(undefined)
                        setSearch('')
                      }}
                    />
                  ))}
                </div>
              )}
              {isNotNil(categoryId) && isNotEmptyArray(groups) && (
                <div
                  className="grid grid-cols-2 gap-3"
                  role="group"
                  aria-label={t`Subcategories`}
                >
                  {groups.map(group => (
                    <CatalogGroupButton
                      key={group.id}
                      label={localizedName(group.name, group.nameEs, i18n.locale)}
                      imageUrl={group.imageUrl}
                      selected={subcategoryId === group.id}
                      onClick={() => {
                        catalogHeading.current?.focus()
                        setSubcategoryId(group.id)
                      }}
                    />
                  ))}
                </div>
              )}
            </>
          )}
          <h4 className="border-t pt-3 text-sm font-medium">{t`Products`}</h4>
          <Label htmlFor="order-product-search">{t`Search products`}</Label>
          <Input
            id="order-product-search"
            type="search"
            value={search}
            disabled={isNil(categoryId)}
            onChange={event => setSearch(event.target.value)}
          />
          {products.isError ? (
            <div>
              <p role="alert">{t`Could not load products.`}</p>
              <Button
                variant="outline"
                onClick={() => void products.refetch()}
              >{t`Try again`}</Button>
            </div>
          ) : !filtered ? (
            <p>{t`Loading products…`}</p>
          ) : !isNotEmptyArray(filtered) ? (
            <p>{t`No products found.`}</p>
          ) : (
            <ul className="grid max-h-60 grid-cols-2 gap-3 overflow-auto">
              {filtered.map(product => {
                const name = localizedName(product.name, product.nameEs, i18n.locale)
                return (
                  <li key={product.id}>
                    <CatalogGroupButton
                      label={name}
                      imageUrl={product.imageUrl}
                      price={format.money(Math.round(product.price * 100))}
                      disabled={busy || isNotNil(confirmation)}
                      actionLabel={t`Add ${name}`}
                      onClick={() => {
                        close.reset()
                        decrease.reset()
                        add.mutate({
                          number,
                          input: { ...version, productId: product.id, quantity: 1 },
                        })
                      }}
                    />
                  </li>
                )
              })}
            </ul>
          )}
        </section>
        <div className="flex min-w-0 flex-col gap-5 @lg:col-start-2 @lg:row-span-2 @lg:row-start-1 @lg:min-h-0 @lg:border-s @lg:ps-5">
          <section className="flex min-h-0 flex-1 flex-col gap-3 border-t pt-4 @lg:border-t-0 @lg:pt-0">
            <h3 className="font-semibold @lg:flex @lg:min-h-11 @lg:items-center @lg:pr-11">{t`Current order`}</h3>
            <VisitCodeControl
              number={number}
              staffId={staff.id}
              session={session}
            />
            {mutationError && (
              <p
                role="alert"
                className="text-destructive text-sm"
              >
                {hasHttpStatus(mutationError, 409)
                  ? t`The table changed. Review the refreshed order before trying again.`
                  : mutationError === decrease.error && hasHttpStatus(mutationError, 400)
                    ? t`This product cannot be reduced below the amount already paid.`
                    : hasHttpStatus(mutationError, 400)
                      ? t`This selection is no longer valid. Check the staff member and quantities.`
                      : t`Could not save this change. Reload the order before retrying to check whether it was saved.`}
              </p>
            )}
            {session ? (
              <OrderReceipt
                session={session}
                controls={{
                  disabled: busy || isNotNil(confirmation),
                  canIncrease: productId =>
                    products.data?.some(product => product.id === productId) ?? false,
                  onIncrease: productId => {
                    close.reset()
                    decrease.reset()
                    add.mutate({ number, input: { ...version, productId, quantity: 1 } })
                  },
                  onDecrease: itemId => {
                    add.reset()
                    close.reset()
                    decrease.mutate({ number, itemId, input: version })
                  },
                }}
              />
            ) : (
              <p className="text-muted-foreground text-sm">{t`No orders yet. Adding the first product opens this table.`}</p>
            )}
          </section>
          {session && (
            <section className="shrink-0 space-y-3 border-t pt-4">
              {!confirmation ? (
                <Button
                  className="min-h-11 w-full whitespace-normal"
                  disabled={busy}
                  onClick={() => {
                    add.reset()
                    decrease.reset()
                    close.reset()
                    setConfirmation(version)
                  }}
                >{t`Close table and generate invoice`}</Button>
              ) : (
                <div className="space-y-2 rounded-lg border p-3">
                  <p className="text-sm">{t`Close this order for ${format.money(session.totalCents)} and generate its invoice?`}</p>
                  <Button
                    type="button"
                    className="min-h-11 w-full"
                    disabled={busy}
                    onClick={() => close.mutate({ number, input: confirmation })}
                  >
                    {t`Confirm close`}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    disabled={busy}
                    onClick={() => setConfirmation(undefined)}
                  >{t`Cancel`}</Button>
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
