import { useLingui } from '@lingui/react/macro'
import { Accessibility, MoveDiagonal2, Sun, Users } from 'lucide-react'
import { memo, useRef, type PointerEvent } from 'react'

import type { TableState } from '@/features/ordering/domain/ordering'
import type { MapItem, RestaurantTable } from '@/features/restaurant/domain/restaurant'
import { constrainItem, type MapSize } from '@/features/restaurant/domain/zone-map'
import { cn } from '@/lib/utils'

import { TOUCH_TARGET_SIZE } from './constants'

type ObjectProps = {
  item: MapItem
  table?: RestaurantTable
  state?: TableState
  selected: boolean
  editing: boolean
  disabled: boolean
  zoom: number
  size: MapSize
  isPinching: () => boolean
  registerEdit: (cancel?: () => void) => void
  onSelect: (id: string) => void
  onChange: (item: MapItem) => void
}

function resizeHandlePosition(zoom: number) {
  const size = Math.ceil(TOUCH_TARGET_SIZE / zoom)
  return { right: -size / 2, bottom: -size / 2, width: size, height: size }
}

export const MapObject = memo(function MapObject({
  item,
  table,
  state,
  selected,
  editing,
  disabled,
  zoom,
  size,
  isPinching,
  registerEdit,
  onSelect,
  onChange,
}: ObjectProps) {
  const { t } = useLingui()
  const statusLabel = state === 'empty' ? t`Empty` : state === 'open' ? t`Open` : t`Partially paid`
  const container = useRef<HTMLDivElement>(null)
  const gesture = useRef<
    | {
        pointerId: number
        x: number
        y: number
        zoom: number
        resizing: boolean
        item: MapItem
        next: MapItem
      }
    | undefined
  >(undefined)
  const suppressClick = useRef(false)
  const tableName = table ? t`Table ${table.number}, ${table.capacity} seats` : ''
  const label = table
    ? [tableName, table.isOutside ? t`Outdoor` : '', table.isAccessible ? t`Accessible` : '']
        .filter(Boolean)
        .join(', ')
    : item.kind === 'bar'
      ? t`Bar`
      : t`Wall`

  function finish(event: PointerEvent<HTMLButtonElement>, cancelled: boolean) {
    complete(event.pointerId, cancelled)
  }

  function complete(pointerId: number, cancelled: boolean) {
    const active = gesture.current
    if (!active || active.pointerId !== pointerId) return
    gesture.current = undefined
    registerEdit()
    if (container.current) {
      container.current.style.transform = ''
      container.current.style.width = `${active.item.width}px`
      container.current.style.height = `${active.item.height}px`
    }
    suppressClick.current =
      !cancelled &&
      (active.next.x !== active.item.x ||
        active.next.y !== active.item.y ||
        active.next.width !== active.item.width ||
        active.next.height !== active.item.height)
    if (!cancelled && suppressClick.current) onChange(active.next)
  }

  function resize(width: number, height: number, original = item) {
    return constrainItem(
      {
        ...original,
        width: Math.min(size.width - original.x, width),
        height: Math.min(size.height - original.y, height),
      },
      size,
    )
  }

  function start(event: PointerEvent<HTMLButtonElement>, resizing: boolean) {
    if (
      !editing ||
      disabled ||
      isPinching() ||
      event.button !== 0 ||
      !event.isPrimary ||
      gesture.current
    )
      return
    suppressClick.current = false
    onSelect(item.id)
    gesture.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      zoom,
      resizing,
      item,
      next: item,
    }
    registerEdit(() => complete(event.pointerId, true))
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function track(event: PointerEvent<HTMLButtonElement>) {
    const active = gesture.current
    if (!active || active.pointerId !== event.pointerId || !container.current) return
    const dx = (event.clientX - active.x) / active.zoom
    const dy = (event.clientY - active.y) / active.zoom
    active.next = active.resizing
      ? resize(active.item.width + dx, active.item.height + dy, active.item)
      : constrainItem({ ...active.item, x: active.item.x + dx, y: active.item.y + dy }, size)
    if (active.resizing) {
      container.current.style.width = `${active.next.width}px`
      container.current.style.height = `${active.next.height}px`
    } else {
      container.current.style.transform = `translate(${active.next.x - active.item.x}px, ${active.next.y - active.item.y}px)`
    }
  }

  const style = { left: item.x, top: item.y, width: item.width, height: item.height }
  if (!editing && item.kind !== 'table') {
    return (
      <div
        aria-label={label}
        style={style}
        className={cn(
          'pointer-events-none absolute flex items-center justify-center rounded-md text-sm font-semibold',
          item.kind === 'wall'
            ? 'bg-foreground/70'
            : 'border-2 border-amber-700 bg-amber-100 text-amber-950',
        )}
      >
        {item.kind === 'bar' && label}
      </div>
    )
  }
  return (
    <div
      ref={container}
      style={style}
      className={cn(
        'absolute',
        selected ? 'z-30' : item.kind === 'table' ? 'z-20' : item.kind === 'bar' ? 'z-10' : 'z-0',
      )}
    >
      {item.kind === 'wall' && (
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute inset-0 rounded-sm',
            selected ? 'bg-primary' : 'bg-foreground/70',
          )}
        />
      )}
      <button
        type="button"
        aria-label={state ? `${label}, ${statusLabel}` : label}
        data-state={state}
        aria-pressed={selected}
        disabled={disabled}
        style={{
          minWidth: Math.ceil(TOUCH_TARGET_SIZE / zoom),
          minHeight: Math.ceil(TOUCH_TARGET_SIZE / zoom),
        }}
        className={cn(
          'size-full select-none rounded-xl border-2 text-sm outline-none',
          item.kind === 'table'
            ? 'border-primary/50 bg-background text-foreground shadow-sm focus-visible:bg-accent'
            : item.kind === 'bar'
              ? 'border-amber-700 bg-amber-100 text-amber-950 focus-visible:bg-amber-200'
              : 'rounded-sm border-transparent bg-transparent focus-visible:bg-primary/20',
          state === 'empty' &&
            'border-emerald-600 bg-emerald-100 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-100',
          state === 'open' &&
            'border-amber-600 bg-amber-100 text-amber-950 dark:bg-amber-950 dark:text-amber-100',
          state === 'partially_paid' &&
            'border-sky-600 bg-sky-100 text-sky-950 dark:bg-sky-950 dark:text-sky-100',
          selected &&
            item.kind === 'table' &&
            (state ? 'ring-2 ring-primary ring-offset-2' : 'bg-accent'),
          selected && item.kind === 'bar' && 'bg-amber-200',
          editing ? 'cursor-grab active:cursor-grabbing' : 'active:bg-accent',
          disabled && 'opacity-60',
        )}
        onClick={() => {
          if (suppressClick.current) {
            suppressClick.current = false
            return
          }
          onSelect(item.id)
        }}
        onPointerDown={event => start(event, false)}
        onPointerMove={track}
        onPointerUp={event => finish(event, false)}
        onPointerCancel={event => finish(event, true)}
        onLostPointerCapture={event => finish(event, true)}
        onKeyDown={event => {
          if (!editing || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key))
            return
          event.preventDefault()
          const step = event.shiftKey ? 1 : 10
          onChange(
            constrainItem(
              {
                ...item,
                x:
                  item.x +
                  (event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0),
                y:
                  item.y + (event.key === 'ArrowDown' ? step : event.key === 'ArrowUp' ? -step : 0),
              },
              size,
            ),
          )
        }}
      >
        {table ? (
          <span
            aria-hidden="true"
            className="flex h-full flex-col items-center justify-center gap-1"
          >
            <strong className="text-xl tabular-nums">{table.number}</strong>
            <span className="flex items-center justify-center gap-1">
              <Users className="size-3.5" />
              <span>{table.capacity}</span>
              {table.isOutside && (
                <span title={t`Outdoor`}>
                  <Sun className="size-4 text-amber-700 dark:text-amber-400" />
                </span>
              )}
              {table.isAccessible && (
                <span title={t`Accessible`}>
                  <Accessibility className="size-4 text-sky-700 dark:text-sky-400" />
                </span>
              )}
            </span>
            {state && <span className="text-[11px] leading-tight">{statusLabel}</span>}
          </span>
        ) : item.kind === 'bar' ? (
          label
        ) : null}
      </button>
      {editing && selected && (
        <button
          type="button"
          aria-label={t`Resize ${label}`}
          disabled={disabled}
          style={resizeHandlePosition(zoom)}
          className="focus-visible:bg-accent absolute flex cursor-nwse-resize touch-none items-center justify-center rounded-md outline-none disabled:opacity-60"
          onClick={() => {
            suppressClick.current = false
          }}
          onPointerDown={event => start(event, true)}
          onPointerMove={track}
          onPointerUp={event => finish(event, false)}
          onPointerCancel={event => finish(event, true)}
          onLostPointerCapture={event => finish(event, true)}
          onKeyDown={event => {
            if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
            event.preventDefault()
            const step = event.shiftKey ? 1 : 10
            onChange(
              resize(
                item.width +
                  (event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0),
                item.height +
                  (event.key === 'ArrowDown' ? step : event.key === 'ArrowUp' ? -step : 0),
              ),
            )
          }}
        >
          <span className="bg-primary text-primary-foreground rounded-sm p-0.5">
            <MoveDiagonal2
              aria-hidden="true"
              className="size-3.5"
            />
          </span>
        </button>
      )}
    </div>
  )
})
