import { useLingui } from '@lingui/react/macro'
import { useState, type FormEvent } from 'react'
import { Navigate, useLocation } from 'react-router-dom'

import { RequireAuth } from '@/components/auth/require-auth'
import { StoreLayout } from '@/components/store-layout'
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
import { hasHttpStatus } from '@/features/restaurant/application/http-error'
import type { RestaurantTable, TableInput } from '@/features/restaurant/domain/restaurant'
import { useResizeTables, useSaveTable, useTables } from '@/features/restaurant/hooks'
import { buildLinkWithRedirect } from '@/lib/redirect'
import { isNotEmptyArray } from '@/utils/is-not-empty-array'

function TableForm({
  table,
  busy,
  onSave,
}: {
  table: RestaurantTable
  busy: boolean
  onSave: (number: number, input: TableInput) => void
}) {
  const { t } = useLingui()
  const [capacity, setCapacity] = useState(table.capacity)
  const [isOutside, setOutside] = useState(table.isOutside)
  const [isAccessible, setAccessible] = useState(table.isAccessible)

  return (
    <form
      className="flex flex-wrap items-end gap-4 border-b py-4 last:border-0"
      onSubmit={event => {
        event.preventDefault()
        onSave(table.number, { capacity, isOutside, isAccessible })
      }}
    >
      <p className="w-full font-medium">{t`Table ${table.number}`}</p>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`capacity-${table.number}`}>{t`Capacity for table ${table.number}`}</Label>
        <Select
          value={String(capacity)}
          disabled={busy}
          onValueChange={selected => {
            const value = Number(selected)
            if (value === 2 || value === 4 || value === 6 || value === 8) setCapacity(value)
          }}
        >
          <SelectTrigger
            id={`capacity-${table.number}`}
            className="min-h-11 w-full"
          >
            <SelectValue>{capacity}</SelectValue>
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false}>
            {[2, 4, 6, 8].map(value => (
              <SelectItem
                key={value}
                value={String(value)}
              >
                {value}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <label className="flex min-h-9 items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={isOutside}
          disabled={busy}
          onChange={event => setOutside(event.target.checked)}
        />
        {t`Outside for table ${table.number}`}
      </label>
      <label className="flex min-h-9 items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={isAccessible}
          disabled={busy}
          onChange={event => setAccessible(event.target.checked)}
        />
        {t`Accessible for table ${table.number}`}
      </label>
      <Button
        type="submit"
        disabled={busy}
      >{t`Save table ${table.number}`}</Button>
    </form>
  )
}

function TablesContent() {
  const { t } = useLingui()
  const location = useLocation()
  const [count, setCount] = useState('')
  const [confirmation, setConfirmation] = useState<{ count: number; expectedCount: number }>()
  const tables = useTables()
  const resize = useResizeTables({
    onSuccess: () => setConfirmation(undefined),
  })
  const save = useSaveTable()
  if ([tables.error, resize.error, save.error].some(error => hasHttpStatus(error, 401))) {
    return (
      <Navigate
        to={buildLinkWithRedirect('/login', location.pathname + location.search)}
        replace
      />
    )
  }
  const busy = resize.isPending || save.isPending
  const target = Number(count)
  const validCount = count !== '' && Number.isInteger(target) && target >= 1 && target <= 50
  const submitCount = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!validCount || busy || !tables.data) return
    resize.reset()
    if (target < tables.data.length)
      setConfirmation({ count: target, expectedCount: tables.data.length })
    else resize.mutate({ count: target, expectedCount: tables.data.length })
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 p-4 sm:p-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">{t`Tables`}</h1>
        <p className="text-muted-foreground text-sm">{t`Configure the number and settings of your restaurant tables.`}</p>
      </header>
      {tables.isError ? (
        <div>
          <p
            role="alert"
            className="text-destructive text-sm"
          >{t`Could not load tables.`}</p>
          <Button
            variant="outline"
            onClick={() => void tables.refetch()}
          >{t`Try again`}</Button>
        </div>
      ) : !tables.data ? (
        <p role="status">{t`Loading tables…`}</p>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>{t`Table count`}</CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={submitCount}
                className="flex flex-wrap items-end gap-3"
              >
                <div className="flex flex-col gap-2">
                  <Label htmlFor="table-count">{t`Number of tables`}</Label>
                  <Input
                    id="table-count"
                    type="number"
                    min="1"
                    max="50"
                    step="1"
                    required
                    placeholder={String(tables.data.length)}
                    value={count}
                    disabled={busy}
                    onChange={event => {
                      setCount(event.target.value)
                      setConfirmation(undefined)
                    }}
                  />
                </div>
                <Button
                  type="submit"
                  disabled={!validCount || busy}
                >{t`Update table count`}</Button>
              </form>
              {confirmation && (
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <p role="alert">{t`Tables above the new count will be permanently removed.`}</p>
                  <Button
                    type="button"
                    disabled={busy}
                    onClick={() => resize.mutate(confirmation)}
                  >{t`Remove tables`}</Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy}
                    onClick={() => setConfirmation(undefined)}
                  >{t`Cancel`}</Button>
                </div>
              )}
              {resize.isError && (
                <div className="mt-3">
                  <p
                    role="alert"
                    className="text-destructive text-sm"
                  >{t`Could not update the table count. Reload the tables and try again.`}</p>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy}
                    onClick={() => {
                      setConfirmation(undefined)
                      resize.reset()
                      void tables.refetch()
                    }}
                  >{t`Reload tables`}</Button>
                </div>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>{t`Table settings`}</CardTitle>
            </CardHeader>
            <CardContent>
              {!isNotEmptyArray(tables.data) && <p>{t`No tables configured yet.`}</p>}
              {save.isError && (
                <p
                  role="alert"
                  className="text-destructive text-sm"
                >
                  {hasHttpStatus(save.error, 409)
                    ? t`Remove this table from its zone or enable the zone’s outdoor area before marking the table as outdoor.`
                    : t`Could not save table settings.`}
                </p>
              )}
              {tables.data.map(table => (
                <TableForm
                  key={`${table.number}-${table.capacity}-${table.isOutside}-${table.isAccessible}`}
                  table={table}
                  busy={busy}
                  onSave={(number, input) => save.mutate({ number, input })}
                />
              ))}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}

export function TablesPage() {
  return (
    <RequireAuth>
      <StoreLayout>
        <TablesContent />
      </StoreLayout>
    </RequireAuth>
  )
}
