import { useLingui } from '@lingui/react/macro'
import { useCallback, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { hasHttpStatus } from '@/features/restaurant/application/http-error'
import type { RestaurantTable, Zone } from '@/features/restaurant/domain/restaurant'
import { useSaveZoneMap, useZoneMap } from '@/features/restaurant/hooks'
import { buildLinkWithRedirect } from '@/lib/redirect'

import { MapEditor } from './map-editor'

export function ZoneEditor({
  zone,
  tables,
  onDirty,
}: {
  zone: Zone
  tables: RestaurantTable[]
  onDirty: (dirty: boolean) => void
}) {
  const { t } = useLingui()
  const location = useLocation()
  const map = useZoneMap(zone.id)
  const save = useSaveZoneMap(zone.id)
  const [dirty, setDirty] = useState(false)
  const reportDirty = useCallback(
    (value: boolean) => {
      setDirty(value)
      onDirty(value)
    },
    [onDirty],
  )
  if ([map.error, save.error].some(error => hasHttpStatus(error, 401))) {
    return (
      <Navigate
        to={buildLinkWithRedirect('/login', location.pathname + location.search)}
        replace
      />
    )
  }
  return (
    <section
      className="min-w-0 space-y-3"
      aria-label={zone.name}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="truncate text-lg font-semibold">{zone.name}</h2>
        <Button
          className="min-h-11"
          variant="outline"
          disabled={dirty || map.isFetching || save.isPending}
          onClick={() => {
            save.reset()
            void map.refetch()
          }}
        >{t`Reload map`}</Button>
      </div>
      {map.isError ? (
        <p
          role="alert"
          className="text-destructive"
        >{t`Could not load the map. Try reloading.`}</p>
      ) : !map.data ? (
        <p role="status">{t`Loading map…`}</p>
      ) : (
        <MapEditor
          zone={zone}
          tables={tables}
          saved={map.data}
          busy={save.isPending}
          savingError={save.isError}
          onDirty={reportDirty}
          onSave={(input, onSaved) => save.mutate(input, { onSuccess: onSaved })}
        />
      )}
    </section>
  )
}
