import { useLingui } from '@lingui/react/macro'
import { Accessibility, Sun, Users } from 'lucide-react'
import { memo, useRef, type PointerEvent } from 'react'
import type { MapItem, RestaurantTable } from '@/features/restaurant/domain/restaurant'
import { constrainItem, MAP_HEIGHT, MAP_WIDTH } from '@/features/restaurant/domain/zone-map'
import { cn } from '@/lib/utils'

type ObjectProps = {
  item: MapItem
  table?: RestaurantTable
  selected: boolean
  editing: boolean
  disabled: boolean
  onSelect: (id: string) => void
  onChange: (item: MapItem) => void
}

const MapObject = memo(function MapObject({ item, table, selected, editing, disabled, onSelect, onChange }: ObjectProps) {
  const { t } = useLingui()
  const gesture = useRef<{ pointerId: number; x: number; y: number; item: MapItem; next: MapItem } | undefined>(undefined)
  const suppressClick = useRef(false)
  const tableName = table ? t`Table ${table.number}, ${table.capacity} seats` : ''
  const label = table
    ? [tableName, table.isOutside ? t`Outdoor` : '', table.isAccessible ? t`Accessible` : ''].filter(Boolean).join(', ')
    : item.kind === 'bar' ? t`Bar` : t`Wall`

  function finish(event: PointerEvent<HTMLButtonElement>, cancelled: boolean) {
    const active = gesture.current
    if (!active || active.pointerId !== event.pointerId) return
    gesture.current = undefined
    event.currentTarget.style.transform = ''
    suppressClick.current = active.next.x !== active.item.x || active.next.y !== active.item.y
    if (!cancelled && suppressClick.current) onChange(active.next)
  }

  const style = { left: item.x, top: item.y, width: item.width, height: item.height }
  if (!editing && item.kind !== 'table') {
    return <div aria-label={label} style={style}
      className={cn('pointer-events-none absolute flex items-center justify-center rounded-md text-sm font-semibold',
        item.kind === 'wall' ? 'bg-foreground/70' : 'border-2 border-amber-700 bg-amber-100 text-amber-950')}>
      {item.kind === 'bar' && label}
    </div>
  }
  return (
    <button type="button" aria-label={label} aria-pressed={selected} disabled={disabled}
      style={{ ...style, touchAction: editing ? 'none' : 'manipulation' }}
      className={cn(
        'absolute min-h-11 min-w-11 select-none rounded-xl border-2 text-sm outline-none focus-visible:ring-4 focus-visible:ring-ring',
        item.kind === 'table' ? 'z-20 border-primary/50 bg-background text-foreground shadow-sm' :
          item.kind === 'bar' ? 'z-10 border-amber-700 bg-amber-100 text-amber-950' : 'z-0 rounded-sm border-transparent bg-transparent',
        selected && 'ring-4 ring-primary ring-offset-2 ring-offset-background',
        editing ? 'cursor-grab active:cursor-grabbing' : 'active:bg-accent',
        disabled && 'opacity-60',
      )}
      onClick={() => {
        if (suppressClick.current) { suppressClick.current = false; return }
        onSelect(item.id)
      }}
      onPointerDown={(event) => {
        if (!editing || disabled || event.button !== 0 || !event.isPrimary) return
        suppressClick.current = false
        onSelect(item.id)
        gesture.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, item, next: item }
        event.currentTarget.setPointerCapture(event.pointerId)
      }}
      onPointerMove={(event) => {
        const active = gesture.current
        if (!active || active.pointerId !== event.pointerId) return
        active.next = constrainItem({
          ...active.item,
          x: active.item.x + event.clientX - active.x,
          y: active.item.y + event.clientY - active.y,
        })
        event.currentTarget.style.transform = `translate(${active.next.x - active.item.x}px, ${active.next.y - active.item.y}px)`
      }}
      onPointerUp={(event) => finish(event, false)}
      onPointerCancel={(event) => finish(event, true)}
      onLostPointerCapture={(event) => finish(event, true)}
      onKeyDown={(event) => {
        if (!editing || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
        event.preventDefault()
        const step = event.shiftKey ? 1 : 10
        onChange(constrainItem({
          ...item,
          x: item.x + (event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0),
          y: item.y + (event.key === 'ArrowDown' ? step : event.key === 'ArrowUp' ? -step : 0),
        }))
      }}>
      {table ? (
        <span aria-hidden="true" className="flex h-full flex-col items-center justify-center gap-1">
          <strong className="text-xl tabular-nums">{table.number}</strong>
          <span className="flex items-center justify-center gap-1">
            <Users className="size-3.5" /><span>{table.capacity}</span>
            {table.isOutside && <span title={t`Outdoor`}><Sun className="size-4 text-amber-700 dark:text-amber-400" /></span>}
            {table.isAccessible && <span title={t`Accessible`}><Accessibility className="size-4 text-sky-700 dark:text-sky-400" /></span>}
          </span>
        </span>
      ) : item.kind === 'bar' ? label : (
        <span aria-hidden="true" style={{ width: item.width, height: item.height }}
          className="absolute top-0 left-0 rounded-sm bg-foreground/70" />
      )}
    </button>
  )
})

/** Fixed-size coordinates preserve touch targets; the surrounding viewport scrolls. */
export function ZoneMapCanvas({ items, tables, selected, editing = false, disabled = false, onSelect, onChange }: {
  items: MapItem[]
  tables: RestaurantTable[]
  selected?: string
  editing?: boolean
  disabled?: boolean
  onSelect: (id: string) => void
  onChange: (item: MapItem) => void
}) {
  const { t } = useLingui()
  return (
    <div role="region" aria-label={t`Zone map canvas`} tabIndex={0}
      className="max-w-full overflow-auto overscroll-contain rounded-xl border bg-background focus-visible:ring-2 focus-visible:ring-ring">
      <div className="relative isolate bg-[radial-gradient(var(--color-border)_1px,transparent_1px)] bg-size-[20px_20px]"
        style={{ width: MAP_WIDTH, height: MAP_HEIGHT }}>
        {items.map((item) => {
          const table = item.kind === 'table' ? tables.find((candidate) => candidate.number === item.tableNumber) : undefined
          if (item.kind === 'table' && !table) return null
          return <MapObject key={item.id} item={item} table={table} selected={selected === item.id}
            editing={editing} disabled={disabled} onSelect={onSelect} onChange={onChange} />
        })}
      </div>
    </div>
  )
}
