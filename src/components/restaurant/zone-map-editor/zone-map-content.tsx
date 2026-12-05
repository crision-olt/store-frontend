import { useLingui } from '@lingui/react/macro'
import { Map } from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { hasHttpStatus } from '@/features/restaurant/application/http-error'
import { useTables, useZones } from '@/features/restaurant/hooks'
import { buildLinkWithRedirect } from '@/lib/redirect'
import { isNotNil } from '@/utils/is-not-nil'

import { ZoneEditor } from './zone-editor'

export function ZoneMapContent() {
  const { t } = useLingui()
  const location = useLocation()
  const zones = useZones()
  const tables = useTables()
  const selectorId = useId()
  const zoneOptions = useMemo(
    () =>
      zones.data?.map(zone => ({
        value: String(zone.id),
        label: zone.name,
      })) ?? [],
    [zones.data],
  )
  const [zoneId, setZoneId] = useState<number>()
  const [dirty, setDirty] = useState(false)
  const zone =
    zones.data?.find(candidate => candidate.id === zoneId) ??
    zones.data?.find(candidate => candidate.isBase) ??
    zones.data?.[0]
  if ([zones.error, tables.error].some(error => hasHttpStatus(error, 401))) {
    return (
      <Navigate
        to={buildLinkWithRedirect('/login', location.pathname + location.search)}
        replace
      />
    )
  }
  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-6 p-4 sm:p-6">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <Map aria-hidden="true" />
          {t`Zone maps`}
        </h1>
        <p className="text-muted-foreground text-sm">{t`Arrange existing tables, the bar, and walls to make your restaurant easy to understand.`}</p>
      </header>
      {zones.isError || tables.isError ? (
        <div>
          <p
            role="alert"
            className="text-destructive"
          >{t`Could not load zones or tables.`}</p>
          <Button
            variant="outline"
            onClick={() => {
              void zones.refetch()
              void tables.refetch()
            }}
          >{t`Try again`}</Button>
        </div>
      ) : !zones.data || !tables.data ? (
        <p role="status">{t`Loading zones…`}</p>
      ) : !zone ? (
        <p>
          {t`Create a zone before designing its map.`}{' '}
          <Link
            to="/zones"
            className="underline"
          >{t`Zones`}</Link>
        </p>
      ) : (
        <>
          <div className="flex max-w-sm flex-col gap-2">
            <Label
              id={`${selectorId}-label`}
              htmlFor={selectorId}
            >{t`Zone`}</Label>
            <Select
              items={zoneOptions}
              value={String(zone.id)}
              disabled={dirty}
              onValueChange={value => {
                if (isNotNil(value)) setZoneId(Number(value))
              }}
            >
              <SelectTrigger
                id={selectorId}
                aria-labelledby={`${selectorId}-label`}
                className="min-h-11 w-full"
              >
                <SelectValue className="min-w-0" />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                {zoneOptions.map(option => (
                  <SelectItem
                    key={option.value}
                    value={option.value}
                  >
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <ZoneEditor
            key={zone.id}
            zone={zone}
            tables={tables.data}
            onDirty={setDirty}
          />
        </>
      )}
    </div>
  )
}
