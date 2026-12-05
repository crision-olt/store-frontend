import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'

import { RequireAuth } from '@/components/auth/require-auth'
import { DiscountForm } from '@/components/discounts/discount-form'
import { StoreLayout } from '@/components/store-layout'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useRoles } from '@/features/access/hooks'
import { getDiscountErrorStatus } from '@/features/discounts/application/error-status'
import type { Discount } from '@/features/discounts/domain/discount'
import { useDiscounts, useSaveDiscount } from '@/features/discounts/hooks'
import { localizedName } from '@/lib/localized-name'
import { buildLinkWithRedirect } from '@/lib/redirect'
import { isNotEmptyArray } from '@/utils/is-not-empty-array'

const formatMoney = (locale: string) =>
  new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' })

function DiscountsContent() {
  const { t, i18n } = useLingui()
  const location = useLocation()
  const [editing, setEditing] = useState<Discount>()
  const [formVersion, setFormVersion] = useState(0)
  const discounts = useDiscounts({ retry: false })
  const roles = useRoles({ retry: false })
  const save = useSaveDiscount(editing?.id, {
    onSuccess: () => {
      setEditing(undefined)
      setFormVersion(current => current + 1)
    },
  })

  if (
    [discounts.error, roles.error, save.error].some(error => getDiscountErrorStatus(error) === 401)
  ) {
    return (
      <Navigate
        to={buildLinkWithRedirect('/login', location.pathname + location.search)}
        replace
      />
    )
  }

  const money = formatMoney(i18n.locale)
  const percent = new Intl.NumberFormat(i18n.locale, { style: 'percent', maximumFractionDigits: 2 })
  const selectDiscount = (discount?: Discount) => {
    save.reset()
    setEditing(discount)
    setFormVersion(current => current + 1)
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 p-4 sm:p-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t`Discounts`}</h1>
        <p className="text-muted-foreground text-sm">{t`Create invoice-wide discounts and choose which roles can use them.`}</p>
      </header>
      <p
        role="status"
        className="text-muted-foreground text-sm"
      >
        {t`Discounts can be configured here, but applying them to invoices is not available yet.`}
      </p>
      {discounts.isError || roles.isError ? (
        <div className="flex flex-wrap items-center gap-3">
          <p
            role="alert"
            className="text-destructive text-sm"
          >{t`Could not load discounts or roles.`}</p>
          <Button
            size="sm"
            variant="outline"
            disabled={discounts.isFetching || roles.isFetching}
            onClick={() => {
              if (discounts.isError) void discounts.refetch()
              if (roles.isError) void roles.refetch()
            }}
          >{t`Try again`}</Button>
        </div>
      ) : !discounts.data || !roles.data ? (
        <p
          role="status"
          className="text-muted-foreground text-sm"
        >{t`Loading discounts and roles…`}</p>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>{t`Saved discounts`}</CardTitle>
            </CardHeader>
            <CardContent>
              {!isNotEmptyArray(discounts.data) ? (
                <p className="text-muted-foreground text-sm">{t`No discounts yet.`}</p>
              ) : (
                <ul
                  role="list"
                  className="divide-y"
                >
                  {discounts.data.map(discount => (
                    <li
                      key={discount.id}
                      className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0 wrap-anywhere">
                        <p className="text-sm font-medium">
                          {localizedName(discount.name, discount.nameEs, i18n.locale)}
                        </p>
                        <p className="text-muted-foreground text-sm">
                          {discount.kind === 'percentage'
                            ? percent.format(discount.amount / 100)
                            : money.format(discount.amount)}
                        </p>
                        <p className="text-muted-foreground text-sm">
                          {t`Allowed roles`}:{' '}
                          {discount.roleIds
                            .map(id => roles.data.find(role => role.id === id)?.name ?? String(id))
                            .join(', ')}
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        aria-label={t`Edit ${localizedName(discount.name, discount.nameEs, i18n.locale)} discount`}
                        disabled={save.isPending}
                        onClick={() => selectDiscount(discount)}
                      >{t`Edit`}</Button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
          <DiscountForm
            key={formVersion}
            discount={editing}
            roles={roles.data}
            saving={save.isPending}
            error={save.error}
            onCancel={() => selectDiscount()}
            onSave={input => save.mutate(input)}
          />
        </div>
      )}
    </div>
  )
}

export function DiscountsPage() {
  return (
    <RequireAuth>
      <StoreLayout>
        <DiscountsContent />
      </StoreLayout>
    </RequireAuth>
  )
}
