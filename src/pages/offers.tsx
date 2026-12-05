import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'

import { RequireAuth } from '@/components/auth/require-auth'
import { OfferForm } from '@/components/offers/offer-form'
import { StoreLayout } from '@/components/store-layout'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { getOfferErrorStatus } from '@/features/offers/application/error-status'
import type { Offer } from '@/features/offers/domain/offer'
import { useOfferProductCatalog, useOffers, useSaveOffer } from '@/features/offers/hooks'
import { getProductErrorStatus } from '@/features/products/application/error-status'
import { localizedName } from '@/lib/localized-name'
import { buildLinkWithRedirect } from '@/lib/redirect'
import { isNotEmptyArray } from '@/utils/is-not-empty-array'
import { isNotNil } from '@/utils/is-not-nil'

const formatMoney = (locale: string) =>
  new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' })

function OffersContent() {
  const { t, i18n } = useLingui()
  const location = useLocation()
  const [editing, setEditing] = useState<Offer>()
  const [formVersion, setFormVersion] = useState(0)
  const offers = useOffers({ retry: false })
  const catalog = useOfferProductCatalog({ retry: false })
  const save = useSaveOffer(editing?.id, {
    onSuccess: () => {
      setEditing(undefined)
      setFormVersion(current => current + 1)
    },
  })
  if (
    [offers.error, save.error].some(error => getOfferErrorStatus(error) === 401) ||
    getProductErrorStatus(catalog.error) === 401
  ) {
    return (
      <Navigate
        to={buildLinkWithRedirect('/login', location.pathname + location.search)}
        replace
      />
    )
  }
  const products = catalog.data
  const money = formatMoney(i18n.locale)
  const percent = new Intl.NumberFormat(i18n.locale, { style: 'percent', maximumFractionDigits: 2 })
  const selectOffer = (offer?: Offer) => {
    save.reset()
    setEditing(offer)
    setFormVersion(current => current + 1)
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 p-4 sm:p-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t`Menus and promotions`}</h1>
        <p className="text-muted-foreground text-sm">{t`Bundle products with a fixed menu price or a percentage discount.`}</p>
      </header>
      {offers.isError || catalog.isError ? (
        <div className="flex flex-wrap items-center gap-3">
          <p
            role="alert"
            className="text-destructive text-sm"
          >{t`Could not load offers or products.`}</p>
          <Button
            size="sm"
            variant="outline"
            disabled={offers.isFetching || catalog.isFetching}
            onClick={() => {
              if (offers.isError) void offers.refetch()
              if (catalog.isError) void catalog.refetch()
            }}
          >{t`Try again`}</Button>
        </div>
      ) : !offers.data || !products ? (
        <p
          role="status"
          className="text-muted-foreground text-sm"
        >{t`Loading offers and products…`}</p>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>{t`Saved offers`}</CardTitle>
            </CardHeader>
            <CardContent>
              {!isNotEmptyArray(offers.data) ? (
                <p className="text-muted-foreground text-sm">{t`No offers yet.`}</p>
              ) : (
                <ul
                  role="list"
                  className="divide-y"
                >
                  {offers.data.map(offer => (
                    <li
                      key={offer.id}
                      className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0 wrap-anywhere">
                        <p className="text-sm font-medium">
                          {localizedName(offer.name, offer.nameEs, i18n.locale)}
                        </p>
                        <p className="text-muted-foreground text-sm">
                          {offer.kind === 'menu'
                            ? `${t`Menu`} · ${money.format(offer.amount)}`
                            : `${t`Promotion`} · ${percent.format(offer.amount / 100)}`}
                        </p>
                        {isNotNil(offer.minimumDistinctProducts) && (
                          <p className="text-muted-foreground text-sm">
                            {t`Any ${offer.minimumDistinctProducts} different eligible products`}
                          </p>
                        )}
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        aria-label={t`Edit ${localizedName(offer.name, offer.nameEs, i18n.locale)}`}
                        disabled={save.isPending}
                        onClick={() => selectOffer(offer)}
                      >{t`Edit`}</Button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
          <OfferForm
            key={formVersion}
            offer={editing}
            products={products}
            saving={save.isPending}
            error={save.error}
            onCancel={() => selectOffer()}
            onSave={input => save.mutate(input)}
          />
        </div>
      )}
    </div>
  )
}

export function OffersPage() {
  return (
    <RequireAuth>
      <StoreLayout>
        <OffersContent />
      </StoreLayout>
    </RequireAuth>
  )
}
