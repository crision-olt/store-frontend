import { useLingui } from '@lingui/react/macro'
import { Accessibility, Sun, Users } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { ZoneMapCanvas } from '@/components/restaurant/zone-map-canvas'
import { Button } from '@/components/ui/button'
import type {
  MapItem,
  RestaurantTable,
  Zone,
  ZoneMap,
} from '@/features/restaurant/domain/restaurant'
import {
  constrainItem,
  findSpace,
  getMapSize,
  overlaps,
} from '@/features/restaurant/domain/zone-map'
import { isNotEmptyArray } from '@/utils/is-not-empty-array'
import { isNotNil } from '@/utils/is-not-nil'

import { MapItemProperties } from './map-item-properties'
import { MapTools } from './map-tools'

export function MapEditor({
  zone,
  tables,
  saved,
  busy,
  savingError,
  onSave,
  onDirty,
}: {
  zone: Zone
  tables: RestaurantTable[]
  saved: ZoneMap
  busy: boolean
  savingError: boolean
  onSave: (map: ZoneMap, onSaved: () => void) => void
  onDirty: (dirty: boolean) => void
}) {
  const { t } = useLingui()
  const [draft, setDraft] = useState<ZoneMap>()
  const [selected, setSelected] = useState<string>()
  const [preview, setPreview] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const map = draft ?? saved
  const size = useMemo(
    () => getMapSize({ width: map.width, height: map.height }),
    [map.width, map.height],
  )
  const eligible = useMemo(
    () => tables.filter(table => zone.tableNumbers.includes(table.number)),
    [tables, zone.tableNumbers],
  )
  const items = useMemo(
    () =>
      map.items.filter(
        item => item.kind !== 'table' || eligible.some(table => table.number === item.tableNumber),
      ),
    [map.items, eligible],
  )
  const current = items.find(item => item.id === selected)
  const dirty = isNotNil(draft)

  useEffect(() => {
    onDirty(dirty)
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty, onDirty])

  const change = useCallback(
    (next: MapItem) => {
      const candidate = constrainItem(next, size)
      if (
        candidate.kind === 'table' &&
        items.some(
          item => item.kind === 'table' && item.id !== candidate.id && overlaps(item, candidate),
        )
      ) {
        setError(t`Tables must not overlap.`)
        return
      }
      setError('')
      setMessage('')
      setDraft({ ...map, items: items.map(item => (item.id === candidate.id ? candidate : item)) })
    },
    [items, map, size, t],
  )

  function add(kind: MapItem['kind'], tableNumber?: number) {
    const id = crypto.randomUUID()
    const geometry = {
      id,
      x: 0,
      y: 0,
      width: kind === 'wall' ? 240 : kind === 'bar' ? 180 : 104,
      height: kind === 'wall' ? 16 : 88,
    }
    const item: MapItem =
      kind === 'table' && isNotNil(tableNumber)
        ? { ...geometry, kind, tableNumber }
        : { ...geometry, kind: kind === 'wall' ? 'wall' : 'bar' }
    const placed = findSpace(item, items, size)
    if (items.length >= 150 || !placed) {
      setError(t`No free space. Move or remove an item before adding another.`)
      return
    }
    setDraft({ ...map, items: [...items, placed] })
    setSelected(id)
    setError('')
    setMessage('')
  }

  const unplaced = eligible.filter(
    table => !items.some(item => item.kind === 'table' && item.tableNumber === table.number),
  )
  const selectedTable = current?.kind === 'table' ? current.tableNumber : undefined
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="bg-card sticky top-3 z-20 flex flex-col gap-3 rounded-xl border p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <label className="flex min-h-11 items-center gap-2 rounded-lg px-1 text-sm">
          <input
            type="checkbox"
            checked={preview}
            disabled={busy}
            onChange={event => {
              setPreview(event.target.checked)
              setSelected(undefined)
              setError('')
            }}
          />
          {t`Preview table selection`}
        </label>
        <div className="flex flex-wrap gap-2">
          <Button
            className="min-h-11"
            variant="outline"
            disabled={!dirty || busy}
            onClick={() => {
              setDraft(undefined)
              setSelected(undefined)
              setMessage('')
              setError('')
            }}
          >{t`Discard changes`}</Button>
          <Button
            className="min-h-11"
            disabled={!dirty || busy || preview}
            onClick={() =>
              onSave({ ...map, items }, () => {
                setDraft(undefined)
                setMessage(t`Map saved.`)
              })
            }
          >
            {busy ? t`Saving…` : t`Save map`}
          </Button>
        </div>
      </div>
      {dirty && (
        <p className="text-muted-foreground text-sm">{t`Unsaved changes. Save or discard before switching zones.`}</p>
      )}
      {message && (
        <p
          role="status"
          className="text-sm"
        >
          {message}
        </p>
      )}
      {(error || savingError) && (
        <p
          role="alert"
          className="text-destructive text-sm"
        >
          {error ||
            t`Could not save the map. Your changes are kept. Save again, or discard and reload if the map or table assignments changed.`}
        </p>
      )}
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
        {!preview && (
          <MapTools
            size={size}
            items={items}
            eligible={eligible}
            unplaced={unplaced}
            busy={busy}
            onAdd={add}
            onResize={(field, value) => {
              setDraft({ ...map, ...size, [field]: value, items })
              setError('')
              setMessage('')
            }}
          />
        )}
        <div
          key="canvas"
          className={
            preview
              ? 'min-w-0 lg:col-span-2'
              : 'min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1'
          }
        >
          <p className="text-muted-foreground mb-3 text-sm">
            {preview
              ? t`Swipe to explore or tap a table to select it.`
              : t`Drag to move. Use arrow keys for 10-unit steps, Shift + arrow for 1. Swipe empty space to pan.`}
          </p>
          {!preview && (
            <p className="text-muted-foreground mb-3 text-sm">
              {t`Select an item and drag its bottom-right handle to resize. Arrow keys on the handle change its size.`}
            </p>
          )}
          <ZoneMapCanvas
            items={items}
            tables={eligible}
            selected={selected}
            editing={!preview}
            width={size.width}
            height={size.height}
            disabled={busy}
            onSelect={setSelected}
            onChange={change}
          />
          {!isNotEmptyArray(items) && (
            <p className="mt-3 text-sm">{t`Your map is empty. Place a table or add a room feature to begin.`}</p>
          )}
          {preview && isNotNil(selectedTable) && (
            <p
              role="status"
              className="mt-3 font-medium"
            >{t`Selected table ${selectedTable}`}</p>
          )}
          <div className="text-muted-foreground mt-3 flex flex-wrap gap-4 text-sm">
            <span className="inline-flex items-center gap-1">
              <Users className="size-4" />
              {t`Seats`}
            </span>
            <span className="inline-flex items-center gap-1">
              <Sun className="size-4" />
              {t`Outdoor`}
            </span>
            <span className="inline-flex items-center gap-1">
              <Accessibility className="size-4" />
              {t`Accessible`}
            </span>
          </div>
        </div>
        {!preview && current && (
          <MapItemProperties
            item={current}
            size={size}
            busy={busy}
            onChange={change}
            onRemove={() => {
              setDraft({ ...map, items: items.filter(item => item.id !== current.id) })
              setSelected(undefined)
              setMessage('')
              setError('')
            }}
          />
        )}
      </div>
    </div>
  )
}
