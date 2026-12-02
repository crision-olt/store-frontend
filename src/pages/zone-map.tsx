import { useLingui } from '@lingui/react/macro'
import { Accessibility, BrickWall, Map, Sun, Users, Wine } from 'lucide-react'
import { useCallback, useEffect, useId, useMemo, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { RequireAuth } from '@/components/auth/require-auth'
import { StoreLayout } from '@/components/store-layout'
import { ZoneMapCanvas } from '@/components/restaurant/zone-map-canvas'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { MapItem, RestaurantTable, Zone, ZoneMap } from '@/features/restaurant/domain/restaurant'
import { constrainItem, findSpace, getMapSize, MAX_MAP_SIZE, MIN_MAP_SIZE, overlaps } from '@/features/restaurant/domain/zone-map'
import { useSaveZoneMap, useTables, useZoneMap, useZones } from '@/features/restaurant/hooks'
import { hasHttpStatus } from '@/features/restaurant/application/http-error'
import { buildLinkWithRedirect } from '@/lib/redirect'

function DimensionInput({ label, value, minimum, maximum, busy, onCommit }: {
  label: string
  value: number
  minimum: number
  maximum: number
  busy: boolean
  onCommit: (value: number) => void
}) {
  const { t } = useLingui()
  const id = useId()
  const [text, setText] = useState(String(value))
  const [invalid, setInvalid] = useState(false)
  return <div className="space-y-1 text-sm">
    <label htmlFor={id}>{label}</label>
    <Input id={id} type="number" className="min-h-11 text-base" value={text} disabled={busy}
      min={minimum} max={maximum} step="1" aria-invalid={invalid} aria-describedby={invalid ? `${id}-error` : undefined}
      onChange={(event) => { setText(event.target.value); setInvalid(false) }}
      onBlur={() => {
        const number = Number(text)
        const valid = text !== '' && Number.isInteger(number) && number >= minimum && number <= maximum
        setInvalid(!valid)
        setText(String(value))
        if (valid && number !== value) onCommit(number)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && !event.nativeEvent.isComposing && event.nativeEvent.keyCode !== 229) {
          event.preventDefault()
          event.currentTarget.blur()
        }
      }} />
    {invalid && <p id={`${id}-error`} role="alert" className="text-destructive">
      {t`Enter a whole-number size between ${minimum} and ${maximum}.`}
    </p>}
  </div>
}

function MapEditor({ zone, tables, saved, busy, savingError, onSave, onDirty }: {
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
  const size = useMemo(() => getMapSize({ width: map.width, height: map.height }), [map.width, map.height])
  const eligible = useMemo(() => tables.filter((table) => zone.tableNumbers.includes(table.number)), [tables, zone.tableNumbers])
  const items = useMemo(() => map.items.filter((item) => item.kind !== 'table' ||
    eligible.some((table) => table.number === item.tableNumber)), [map.items, eligible])
  const current = items.find((item) => item.id === selected)
  const dirty = draft !== undefined

  useEffect(() => {
    onDirty(dirty)
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty, onDirty])

  const change = useCallback((next: MapItem) => {
    const candidate = constrainItem(next, size)
    if (candidate.kind === 'table' && items.some((item) =>
      item.kind === 'table' && item.id !== candidate.id && overlaps(item, candidate))) {
      setError(t`Tables must not overlap.`)
      return
    }
    setError('')
    setMessage('')
    setDraft({ ...map, items: items.map((item) => item.id === candidate.id ? candidate : item) })
  }, [items, map, size, t])

  function add(kind: MapItem['kind'], tableNumber?: number) {
    const id = crypto.randomUUID()
    const geometry = { id, x: 0, y: 0, width: kind === 'wall' ? 240 : kind === 'bar' ? 180 : 104, height: kind === 'wall' ? 16 : 88 }
    const item: MapItem = kind === 'table' && tableNumber !== undefined
      ? { ...geometry, kind, tableNumber } : { ...geometry, kind: kind === 'wall' ? 'wall' : 'bar' }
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

  const unplaced = eligible.filter((table) => !items.some((item) => item.kind === 'table' && item.tableNumber === table.number))
  const selectedTable = current?.kind === 'table' ? current.tableNumber : undefined
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="sticky top-3 z-20 flex flex-col gap-3 rounded-xl border bg-card p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <label className="flex min-h-11 items-center gap-2 rounded-lg px-1 text-sm">
          <input type="checkbox" checked={preview} disabled={busy} onChange={(event) => {
            setPreview(event.target.checked); setSelected(undefined); setError('')
          }} />
          {t`Preview table selection`}
        </label>
        <div className="flex flex-wrap gap-2">
          <Button className="min-h-11" variant="outline" disabled={!dirty || busy} onClick={() => {
            setDraft(undefined); setSelected(undefined); setMessage(''); setError('')
          }}>{t`Discard changes`}</Button>
          <Button className="min-h-11" disabled={!dirty || busy || preview} onClick={() => onSave(
            { ...map, items }, () => { setDraft(undefined); setMessage(t`Map saved.`) },
          )}>{busy ? t`Saving…` : t`Save map`}</Button>
        </div>
      </div>
      {dirty && <p className="text-sm text-muted-foreground">{t`Unsaved changes. Save or discard before switching zones.`}</p>}
      {message && <p role="status" className="text-sm">{message}</p>}
      {(error || savingError) && <p role="alert" className="text-sm text-destructive">
        {error || t`Could not save the map. Your changes are kept. Save again, or discard and reload if the map or table assignments changed.`}
      </p>}
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
        {!preview && <aside aria-label={t`Map tools`} className="space-y-5 rounded-xl border bg-card p-4 lg:col-start-1 lg:row-start-1">
          <section className="space-y-2">
            <h2 className="font-semibold">{t`Map size`}</h2>
            {([['width', t`Map width`], ['height', t`Map height`]] as const).map(([field, label]) =>
              <DimensionInput key={`${field}-${size[field]}`} label={label} value={size[field]}
                minimum={Math.max(MIN_MAP_SIZE, ...items.map((item) => field === 'width' ? item.x + item.width : item.y + item.height))}
                maximum={MAX_MAP_SIZE} busy={busy} onCommit={(value) => {
                  setDraft({ ...map, ...size, [field]: value, items }); setError(''); setMessage('')
                }} />)}
          </section>
          <section className="space-y-2">
            <h2 className="font-semibold">{t`Unplaced tables`}</h2>
            <p className="text-sm text-muted-foreground">{t`Only tables assigned to this zone are available.`}</p>
            {eligible.length === 0 && <p className="text-sm">{t`Assign tables on the Zones page first.`}</p>}
            {eligible.length > 0 && unplaced.length === 0 && <p className="text-sm">{t`All tables placed.`}</p>}
            <div className="flex flex-wrap gap-2">
              {unplaced.map((table) => <Button key={table.number} variant="outline" className="min-h-11" disabled={busy}
                aria-label={t`Place table ${table.number}`} onClick={() => add('table', table.number)}>
                <span aria-hidden="true" className="flex items-center gap-1.5">
                  <strong>{table.number}</strong><Users className="size-4" />{table.capacity}
                  {table.isOutside && <Sun className="size-4" />}
                  {table.isAccessible && <Accessibility className="size-4" />}
                </span>
              </Button>)}
            </div>
          </section>
          <section className="space-y-2">
            <h2 className="font-semibold">{t`Room features`}</h2>
            <div className="flex flex-wrap gap-2">
              <Button className="min-h-11" variant="outline" disabled={busy} onClick={() => add('bar')}><Wine />{t`Add bar`}</Button>
              <Button className="min-h-11" variant="outline" disabled={busy} onClick={() => add('wall')}><BrickWall />{t`Add wall`}</Button>
            </div>
          </section>
        </aside>}
        <div key="canvas" className={preview ? 'min-w-0 lg:col-span-2' : 'min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1'}>
          <p className="mb-3 text-sm text-muted-foreground">{preview
            ? t`Swipe to explore, tap a table to select it, or pinch to zoom the map.`
            : t`Drag to move. Use arrow keys for 10-unit steps, Shift + arrow for 1. Swipe empty space to pan; pinch to zoom the map.`}</p>
          {!preview && <p className="mb-3 text-sm text-muted-foreground">
            {t`Select an item and drag its bottom-right handle to resize. Arrow keys on the handle change its size.`}
          </p>}
          <ZoneMapCanvas items={items} tables={eligible} selected={selected} editing={!preview} width={size.width} height={size.height}
            disabled={busy} onSelect={setSelected} onChange={change} />
          {items.length === 0 && <p className="mt-3 text-sm">{t`Your map is empty. Place a table or add a room feature to begin.`}</p>}
          {preview && selectedTable !== undefined && <p role="status" className="mt-3 font-medium">{t`Selected table ${selectedTable}`}</p>}
          <div className="mt-3 flex flex-wrap gap-4 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1"><Users className="size-4" />{t`Seats`}</span>
            <span className="inline-flex items-center gap-1"><Sun className="size-4" />{t`Outdoor`}</span>
            <span className="inline-flex items-center gap-1"><Accessibility className="size-4" />{t`Accessible`}</span>
            <span>{t`Map size: ${size.width} × ${size.height}. Zoom and swipe to explore; tables stay touch-friendly.`}</span>
          </div>
        </div>
        {!preview && current && <section className="space-y-3 rounded-xl border bg-card p-4 lg:col-start-1 lg:row-start-2">
            <h2 className="font-semibold">{current.kind === 'table' ? t`Table ${current.tableNumber}` : current.kind === 'bar' ? t`Bar` : t`Wall`}</h2>
            <div className="grid grid-cols-2 gap-2">
              {([
                ['x', t`X position`], ['y', t`Y position`], ['width', t`Width`], ['height', t`Height`],
              ] as const).map(([field, label]) => (
                field === 'width' || field === 'height' ? (
                  <DimensionInput key={`${current.id}-${field}-${current[field]}`} label={label}
                    value={current[field]} minimum={current.kind === 'wall' ? 12 : 72}
                    maximum={field === 'width' ? size.width - current.x : size.height - current.y} busy={busy}
                    onCommit={(value) => change({ ...current, [field]: value })} />
                ) : <label key={field} className="space-y-1 text-sm">
                  <span>{label}</span>
                  <Input type="number" className="min-h-11 text-base" value={current[field]} disabled={busy}
                    min={0}
                    step="1" onChange={(event) => {
                      if (event.target.value !== '' && Number.isFinite(event.target.valueAsNumber)) {
                        change({ ...current, [field]: event.target.valueAsNumber })
                      }
                    }} />
                </label>
              ))}
            </div>
            <Button className="min-h-11" variant="outline" disabled={busy} onClick={() =>
              change({ ...current, width: current.height, height: current.width })}>{t`Rotate`}</Button>
            <Button className="min-h-11" variant="outline" disabled={busy} onClick={() => {
              setDraft({ ...map, items: items.filter((item) => item.id !== current.id) })
              setSelected(undefined); setMessage(''); setError('')
            }}>{t`Remove from map`}</Button>
            <p className="text-xs text-muted-foreground">{t`Removing a table here does not delete it or change its zone.`}</p>
        </section>}
      </div>
    </div>
  )
}

function ZoneEditor({ zone, tables, onDirty }: { zone: Zone; tables: RestaurantTable[]; onDirty: (dirty: boolean) => void }) {
  const { t } = useLingui()
  const location = useLocation()
  const map = useZoneMap(zone.id)
  const save = useSaveZoneMap(zone.id)
  const [dirty, setDirty] = useState(false)
  const reportDirty = useCallback((value: boolean) => { setDirty(value); onDirty(value) }, [onDirty])
  if ([map.error, save.error].some((error) => hasHttpStatus(error, 401))) {
    return <Navigate to={buildLinkWithRedirect('/login', location.pathname + location.search)} replace />
  }
  return <section className="min-w-0 space-y-3" aria-label={zone.name}>
    <div className="flex items-center justify-between gap-2">
      <h2 className="truncate text-lg font-semibold">{zone.name}</h2>
      <Button className="min-h-11" variant="outline" disabled={dirty || map.isFetching || save.isPending} onClick={() => {
        save.reset(); void map.refetch()
      }}>{t`Reload map`}</Button>
    </div>
    {map.isError ? <p role="alert" className="text-destructive">{t`Could not load the map. Try reloading.`}</p> :
      !map.data ? <p role="status">{t`Loading map…`}</p> :
        <MapEditor zone={zone} tables={tables} saved={map.data} busy={save.isPending} savingError={save.isError}
          onDirty={reportDirty} onSave={(input, onSaved) => save.mutate(input, { onSuccess: onSaved })} />}
  </section>
}

function ZoneMapContent() {
  const { t } = useLingui()
  const location = useLocation()
  const zones = useZones()
  const tables = useTables()
  const selectorId = useId()
  const zoneOptions = useMemo(() => zones.data?.map((zone) => ({
    value: String(zone.id), label: zone.name,
  })) ?? [], [zones.data])
  const [zoneId, setZoneId] = useState<number>()
  const [dirty, setDirty] = useState(false)
  const zone = zones.data?.find((candidate) => candidate.id === zoneId) ??
    zones.data?.find((candidate) => candidate.isBase) ?? zones.data?.[0]
  if ([zones.error, tables.error].some((error) => hasHttpStatus(error, 401))) {
    return <Navigate to={buildLinkWithRedirect('/login', location.pathname + location.search)} replace />
  }
  return <div className="mx-auto flex max-w-[1600px] flex-col gap-6 p-4 sm:p-6">
    <header>
      <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight"><Map aria-hidden="true" />{t`Zone maps`}</h1>
      <p className="text-sm text-muted-foreground">{t`Arrange existing tables, the bar, and walls to make your restaurant easy to understand.`}</p>
    </header>
    {zones.isError || tables.isError ? <div>
      <p role="alert" className="text-destructive">{t`Could not load zones or tables.`}</p>
      <Button variant="outline" onClick={() => { void zones.refetch(); void tables.refetch() }}>{t`Try again`}</Button>
    </div> : !zones.data || !tables.data ? <p role="status">{t`Loading zones…`}</p> :
      !zone ? <p>{t`Create a zone before designing its map.`} <Link to="/zones" className="underline">{t`Zones`}</Link></p> : <>
        <div className="flex max-w-sm flex-col gap-2">
          <Label id={`${selectorId}-label`} htmlFor={selectorId}>{t`Zone`}</Label>
          <Select items={zoneOptions} value={String(zone.id)} disabled={dirty}
            onValueChange={(value) => { if (value !== null) setZoneId(Number(value)) }}>
            <SelectTrigger id={selectorId} aria-labelledby={`${selectorId}-label`} className="min-h-11 w-full">
              <SelectValue className="min-w-0" />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              {zoneOptions.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <ZoneEditor key={zone.id} zone={zone} tables={tables.data} onDirty={setDirty} />
      </>}
  </div>
}

export function ZoneMapPage() {
  return <RequireAuth><StoreLayout><ZoneMapContent /></StoreLayout></RequireAuth>
}
