import { useLingui } from '@lingui/react/macro'
import { Dialog } from '@base-ui/react/dialog'
import { Accessibility, Maximize, Minimize, MoveDiagonal2, Sun, Users } from 'lucide-react'
import { memo, useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import type { MapItem, RestaurantTable } from '@/features/restaurant/domain/restaurant'
import type { TableState } from '@/features/ordering/domain/ordering'
import { constrainItem, MAP_HEIGHT, MAP_WIDTH, type MapSize } from '@/features/restaurant/domain/zone-map'
import { cn } from '@/lib/utils'

const TOUCH_TARGET_SIZE = 44
const VIEW_PADDING = TOUCH_TARGET_SIZE / 2 + 1
const clampZoom = (zoom: number) => Math.max(0.75, Math.min(1.5, zoom))

function useMapCamera(size: MapSize, editing: boolean, disabled: boolean) {
  const [zoom, setZoom] = useState(1)
  const [cameraBusy, setCameraBusy] = useState(false)
  const viewport = useRef<HTMLDivElement>(null)
  const [viewportElement, setViewportElement] = useState<HTMLDivElement | null>(null)
  const scroll = useRef({ left: 0, top: 0 })
  const surface = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const liveZoom = useRef(1)
  const pinching = useRef(false)
  const cancelEdit = useRef<(() => void) | undefined>(undefined)
  const suppressClick = useRef(false)
  const points = useRef(new Map<number, { x: number; y: number }>())
  const touch = useRef<{
    mode: 'pan' | 'edit' | 'pinch'
    x: number; y: number; scrollX: number; scrollY: number
    zoom: number; distance: number; worldX: number; worldY: number
  } | undefined>(undefined)

  const attachViewport = useCallback((element: HTMLDivElement | null) => {
    viewport.current = element
    if (element) {
      element.scrollLeft = scroll.current.left
      element.scrollTop = scroll.current.top
    }
    setViewportElement(element)
  }, [])

  const rememberScroll = useCallback(() => {
    if (viewport.current) scroll.current = {
      left: viewport.current.scrollLeft, top: viewport.current.scrollTop,
    }
  }, [])

  const registerEdit = useCallback((cancel?: () => void) => { cancelEdit.current = cancel }, [])
  const isPinching = useCallback(() => pinching.current, [])

  const writeScale = useCallback((next: number) => {
    liveZoom.current = next
    if (surface.current) surface.current.style.transform = `scale(${next})`
    if (frame.current) {
      frame.current.style.width = `${size.width * next + VIEW_PADDING * 2}px`
      frame.current.style.height = `${size.height * next + VIEW_PADDING * 2}px`
    }
  }, [size])

  const zoomAt = useCallback((next: number, x: number, y: number, worldX: number, worldY: number) => {
    const element = viewport.current
    if (!element) return
    writeScale(clampZoom(next))
    element.scrollLeft = worldX * liveZoom.current + VIEW_PADDING - x
    element.scrollTop = worldY * liveZoom.current + VIEW_PADDING - y
  }, [writeScale])

  useEffect(() => {
    const element = viewportElement
    if (!element) return
    let timer: ReturnType<typeof setTimeout> | undefined
    function wheel(event: WheelEvent) {
      if (!event.ctrlKey) return
      event.preventDefault()
      if (!element || disabled || points.current.size) return
      const rect = element.getBoundingClientRect()
      const x = event.clientX - rect.left
      const y = event.clientY - rect.top
      const worldX = (element.scrollLeft + x - VIEW_PADDING) / liveZoom.current
      const worldY = (element.scrollTop + y - VIEW_PADDING) / liveZoom.current
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? element.clientHeight : 1)
      setCameraBusy(true)
      zoomAt(liveZoom.current * Math.exp(-delta * 0.005), x, y, worldX, worldY)
      clearTimeout(timer)
      timer = setTimeout(() => { setZoom(liveZoom.current); setCameraBusy(false) }, 100)
    }
    element.addEventListener('wheel', wheel, { passive: false })
    return () => { element.removeEventListener('wheel', wheel); clearTimeout(timer) }
  }, [disabled, zoom, zoomAt, viewportElement])

  function down(event: PointerEvent<HTMLDivElement>) {
    const element = viewport.current
    if (disabled || event.pointerType !== 'touch' || !element || points.current.size >= 2) return
    const point = { x: event.clientX, y: event.clientY }
    if (!points.current.size) {
      suppressClick.current = false
      const target = event.target instanceof Element ? event.target.closest('button') : null
      touch.current = {
        mode: editing && target ? 'edit' : 'pan', ...point,
        scrollX: element.scrollLeft, scrollY: element.scrollTop,
        zoom: liveZoom.current, distance: 0, worldX: 0, worldY: 0,
      }
      setCameraBusy(true)
    }
    points.current.set(event.pointerId, point)
    if (points.current.size !== 2 || !touch.current) return
    cancelEdit.current?.()
    pinching.current = true
    suppressClick.current = true
    const [a, b] = [...points.current.values()]
    const rect = element.getBoundingClientRect()
    const x = (a.x + b.x) / 2 - rect.left
    const y = (a.y + b.y) / 2 - rect.top
    touch.current = {
      ...touch.current, mode: 'pinch', zoom: liveZoom.current,
      scrollX: element.scrollLeft, scrollY: element.scrollTop,
      distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
      worldX: (element.scrollLeft + x - VIEW_PADDING) / liveZoom.current,
      worldY: (element.scrollTop + y - VIEW_PADDING) / liveZoom.current,
    }
    for (const id of points.current.keys()) element.setPointerCapture(id)
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const element = viewport.current
    const active = touch.current
    if (!points.current.has(event.pointerId) || !element || !active) return
    points.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (pinching.current && points.current.size === 2) {
      const [a, b] = [...points.current.values()]
      const rect = element.getBoundingClientRect()
      zoomAt(active.zoom * Math.hypot(a.x - b.x, a.y - b.y) / active.distance,
        (a.x + b.x) / 2 - rect.left, (a.y + b.y) / 2 - rect.top, active.worldX, active.worldY)
      event.stopPropagation()
    } else if (active.mode === 'pan') {
      const dx = event.clientX - active.x
      const dy = event.clientY - active.y
      if (Math.hypot(dx, dy) > 5) {
        suppressClick.current = true
        element.setPointerCapture(event.pointerId)
        element.scrollLeft = active.scrollX - dx
        element.scrollTop = active.scrollY - dy
      }
    }
  }

  function end(event: PointerEvent<HTMLDivElement>, cancelled = false) {
    if (!points.current.has(event.pointerId)) return
    points.current.delete(event.pointerId)
    if (pinching.current) {
      if (cancelled && touch.current && viewport.current) {
        writeScale(touch.current.zoom)
        viewport.current.scrollLeft = touch.current.scrollX
        viewport.current.scrollTop = touch.current.scrollY
      }
      pinching.current = false
      setZoom(liveZoom.current)
    }
    if (cancelled) { cancelEdit.current?.(); points.current.clear() }
    if (!points.current.size) { touch.current = undefined; setCameraBusy(false) }
  }

  return {
    zoom, cameraBusy, attachViewport, rememberScroll, surface, frame, isPinching, registerEdit,
    handlers: {
      onPointerDownCapture: down, onPointerMoveCapture: move,
      onPointerUpCapture: (event: PointerEvent<HTMLDivElement>) => end(event),
      onPointerCancelCapture: (event: PointerEvent<HTMLDivElement>) => end(event, true),
      onLostPointerCapture: (event: PointerEvent<HTMLDivElement>) => {
        if (event.target === event.currentTarget) end(event, true)
      },
      onClickCapture: (event: MouseEvent<HTMLDivElement>) => {
        if (suppressClick.current) { event.stopPropagation(); event.preventDefault(); suppressClick.current = false }
      },
    },
  }
}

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
  // Keep the item's center free for dragging, even when zoomed out.
  const size = Math.ceil(TOUCH_TARGET_SIZE / zoom)
  return { right: -size / 2, bottom: -size / 2, width: size, height: size }
}

const MapObject = memo(function MapObject({ item, table, state, selected, editing, disabled, zoom, size, isPinching, registerEdit, onSelect, onChange }: ObjectProps) {
  const { t } = useLingui()
  const statusLabel = state === 'empty' ? t`Empty` : state === 'open' ? t`Open` : t`Partially paid`
  const container = useRef<HTMLDivElement>(null)
  const gesture = useRef<{ pointerId: number; x: number; y: number; zoom: number; resizing: boolean; item: MapItem; next: MapItem } | undefined>(undefined)
  const suppressClick = useRef(false)
  const tableName = table ? t`Table ${table.number}, ${table.capacity} seats` : ''
  const label = table
    ? [tableName, table.isOutside ? t`Outdoor` : '', table.isAccessible ? t`Accessible` : ''].filter(Boolean).join(', ')
    : item.kind === 'bar' ? t`Bar` : t`Wall`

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
    suppressClick.current = !cancelled && (active.next.x !== active.item.x || active.next.y !== active.item.y ||
      active.next.width !== active.item.width || active.next.height !== active.item.height)
    if (!cancelled && suppressClick.current) onChange(active.next)
  }

  function resize(width: number, height: number, original = item) {
    return constrainItem({
      ...original,
      width: Math.min(size.width - original.x, width),
      height: Math.min(size.height - original.y, height),
    }, size)
  }

  function start(event: PointerEvent<HTMLButtonElement>, resizing: boolean) {
    if (!editing || disabled || isPinching() || event.button !== 0 || !event.isPrimary || gesture.current) return
    suppressClick.current = false
    onSelect(item.id)
    gesture.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, zoom, resizing, item, next: item }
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
    return <div aria-label={label} style={style}
      className={cn('pointer-events-none absolute flex items-center justify-center rounded-md text-sm font-semibold',
        item.kind === 'wall' ? 'bg-foreground/70' : 'border-2 border-amber-700 bg-amber-100 text-amber-950')}>
      {item.kind === 'bar' && label}
    </div>
  }
  return (
    <div ref={container} style={style} className={cn('absolute',
      selected ? 'z-30' : item.kind === 'table' ? 'z-20' : item.kind === 'bar' ? 'z-10' : 'z-0')}>
    {item.kind === 'wall' && <span aria-hidden="true" className={cn('pointer-events-none absolute inset-0 rounded-sm',
      selected ? 'bg-primary' : 'bg-foreground/70')} />}
    <button type="button" aria-label={state ? `${label}, ${statusLabel}` : label} data-state={state} aria-pressed={selected} disabled={disabled}
      style={{ minWidth: Math.ceil(TOUCH_TARGET_SIZE / zoom), minHeight: Math.ceil(TOUCH_TARGET_SIZE / zoom) }}
      className={cn(
        'size-full select-none rounded-xl border-2 text-sm outline-none',
        item.kind === 'table' ? 'border-primary/50 bg-background text-foreground shadow-sm focus-visible:bg-accent' :
          item.kind === 'bar' ? 'border-amber-700 bg-amber-100 text-amber-950 focus-visible:bg-amber-200' :
            'rounded-sm border-transparent bg-transparent focus-visible:bg-primary/20',
        state === 'empty' && 'border-emerald-600 bg-emerald-100 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-100',
        state === 'open' && 'border-amber-600 bg-amber-100 text-amber-950 dark:bg-amber-950 dark:text-amber-100',
        state === 'partially_paid' && 'border-sky-600 bg-sky-100 text-sky-950 dark:bg-sky-950 dark:text-sky-100',
        selected && item.kind === 'table' && (state ? 'ring-2 ring-primary ring-offset-2' : 'bg-accent'),
        selected && item.kind === 'bar' && 'bg-amber-200',
        editing ? 'cursor-grab active:cursor-grabbing' : 'active:bg-accent',
        disabled && 'opacity-60',
      )}
      onClick={() => {
        if (suppressClick.current) { suppressClick.current = false; return }
        onSelect(item.id)
      }}
      onPointerDown={(event) => start(event, false)}
      onPointerMove={track}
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
        }, size))
      }}>
      {table ? (
        <span aria-hidden="true" className="flex h-full flex-col items-center justify-center gap-1">
          <strong className="text-xl tabular-nums">{table.number}</strong>
          <span className="flex items-center justify-center gap-1">
            <Users className="size-3.5" /><span>{table.capacity}</span>
            {table.isOutside && <span title={t`Outdoor`}><Sun className="size-4 text-amber-700 dark:text-amber-400" /></span>}
            {table.isAccessible && <span title={t`Accessible`}><Accessibility className="size-4 text-sky-700 dark:text-sky-400" /></span>}
          </span>
          {state && <span className="text-[11px] leading-tight">{statusLabel}</span>}
        </span>
      ) : item.kind === 'bar' ? label : null}
    </button>
    {editing && selected && <button type="button" aria-label={t`Resize ${label}`} disabled={disabled}
      style={resizeHandlePosition(zoom)}
      className="absolute flex touch-none cursor-nwse-resize items-center justify-center rounded-md outline-none focus-visible:bg-accent disabled:opacity-60"
      onClick={() => { suppressClick.current = false }}
      onPointerDown={(event) => start(event, true)} onPointerMove={track}
      onPointerUp={(event) => finish(event, false)}
      onPointerCancel={(event) => finish(event, true)}
      onLostPointerCapture={(event) => finish(event, true)}
      onKeyDown={(event) => {
        if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
        event.preventDefault()
        const step = event.shiftKey ? 1 : 10
        onChange(resize(
          item.width + (event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0),
          item.height + (event.key === 'ArrowDown' ? step : event.key === 'ArrowUp' ? -step : 0),
        ))
      }}>
      <span className="rounded-sm bg-primary p-0.5 text-primary-foreground">
        <MoveDiagonal2 aria-hidden="true" className="size-3.5" />
      </span>
    </button>}
    </div>
  )
})

/** Zoom is view-only; map coordinates and touch-safe minimum sizes stay unchanged. */
export function ZoneMapCanvas({ items, tables, selected, editing = false, disabled = false, width = MAP_WIDTH, height = MAP_HEIGHT, toolbar, sidebar, tableStates, fillViewport = false, onSelect, onChange }: {
  items: MapItem[]
  tables: RestaurantTable[]
  selected?: string
  editing?: boolean
  disabled?: boolean
  width?: number
  height?: number
  toolbar?: ReactNode
  sidebar?: ReactNode
  tableStates?: Readonly<Record<number, TableState>>
  fillViewport?: boolean
  onSelect: (id: string) => void
  onChange: (item: MapItem) => void
}) {
  const { t } = useLingui()
  const [fullscreen, setFullscreen] = useState(false)
  const [fullscreenPending, setFullscreenPending] = useState(false)
  const [fullscreenError, setFullscreenError] = useState<string>()
  const fullscreenHost = useRef<HTMLDivElement>(null)
  const ownsFullscreen = useRef(false)
  const fullscreenButton = useRef<HTMLButtonElement>(null)
  const size = useMemo(() => ({ width, height }), [width, height])
  const { zoom, cameraBusy, attachViewport, rememberScroll, frame, surface, handlers, isPinching, registerEdit } = useMapCamera(size, editing, disabled)
  useEffect(() => {
    function syncFullscreen() {
      if (!ownsFullscreen.current || document.fullscreenElement === fullscreenHost.current) return
      ownsFullscreen.current = false
      rememberScroll()
      setFullscreen(false)
      setFullscreenError(undefined)
    }
    document.addEventListener('fullscreenchange', syncFullscreen)
    return () => document.removeEventListener('fullscreenchange', syncFullscreen)
  }, [rememberScroll])

  async function changeFullscreen(next: boolean) {
    if (cameraBusy || fullscreenPending) return
    rememberScroll()
    setFullscreenError(undefined)
    if (next) {
      setFullscreen(true)
      const host = fullscreenHost.current
      if (!host?.requestFullscreen) {
        setFullscreenError(t`Browser fullscreen is unavailable. The map is expanded within this window.`)
        return
      }
      setFullscreenPending(true)
      ownsFullscreen.current = true
      try {
        await host.requestFullscreen()
      } catch {
        ownsFullscreen.current = false
        setFullscreenError(t`Browser fullscreen is unavailable. The map is expanded within this window.`)
      } finally {
        setFullscreenPending(false)
      }
    } else if (ownsFullscreen.current && document.fullscreenElement === fullscreenHost.current) {
      setFullscreenPending(true)
      try {
        await document.exitFullscreen()
      } catch {
        setFullscreenError(t`Could not exit browser fullscreen. Try again or press Escape.`)
      } finally {
        setFullscreenPending(false)
      }
    } else {
      setFullscreen(false)
    }
  }
  const expanded = fullscreen || fillViewport
  const content = <div className={cn("@container min-w-0", expanded && "flex min-h-0 flex-1 flex-col")}>
    <div className={cn("grid min-w-0", sidebar && "gap-3 @5xl:grid-cols-[minmax(16rem,1fr)_minmax(0,50rem)]",
      expanded && "min-h-0 flex-1", fullscreen && "overflow-auto",
      fillViewport && sidebar && "grid-rows-[minmax(8rem,1fr)_minmax(0,1fr)] @5xl:grid-rows-1 @5xl:gap-x-0")}>
      <div className={cn("relative flex min-w-0 flex-col", expanded && "min-h-0")}>
      {toolbar && <div className={cn("flex min-h-17 shrink-0 flex-wrap items-center gap-3 border border-b-0 bg-card",
        fillViewport
          ? "px-3 py-2 pl-[max(7.5rem,calc(env(safe-area-inset-left)+7.5rem))]"
          : "rounded-t-xl p-3 pr-17")}>{toolbar}</div>}
      <div ref={attachViewport} role="region" aria-label={t`Zone map canvas`} tabIndex={0}
        onPointerDownCapture={handlers.onPointerDownCapture} onPointerMoveCapture={handlers.onPointerMoveCapture}
        onPointerUpCapture={handlers.onPointerUpCapture} onPointerCancelCapture={handlers.onPointerCancelCapture}
        onLostPointerCapture={handlers.onLostPointerCapture} onClickCapture={handlers.onClickCapture}
        style={{ touchAction: 'none' }}
        className={cn("max-w-full overflow-auto overscroll-contain rounded-xl border bg-background outline-none focus-visible:bg-muted/30",
          toolbar && "rounded-t-none",
          expanded ? "min-h-0 flex-1 rounded-none border-0" : "h-[min(70dvh,700px)]")}>
      <div ref={frame} className="overflow-hidden" style={{
        width: width * zoom + VIEW_PADDING * 2, height: height * zoom + VIEW_PADDING * 2, padding: VIEW_PADDING,
      }}>
      <div ref={surface} className="relative isolate bg-[radial-gradient(var(--color-border)_1px,transparent_1px)] bg-size-[20px_20px]"
        style={{ width, height, transform: `scale(${zoom})`, transformOrigin: 'top left' }}>
        {items.map((item) => {
          const table = item.kind === 'table' ? tables.find((candidate) => candidate.number === item.tableNumber) : undefined
          if (item.kind === 'table' && !table) return null
          return <MapObject key={item.id} item={item} table={table} selected={selected === item.id}
            state={table ? tableStates?.[table.number] : undefined}
            editing={editing} disabled={disabled} zoom={zoom} size={size} isPinching={isPinching} registerEdit={registerEdit}
            onSelect={onSelect} onChange={onChange} />
        })}
      </div>
      </div>
      </div>
      {!fillViewport && <Button ref={fullscreenButton}
        className="absolute top-[max(0.75rem,env(safe-area-inset-top))] right-[max(0.75rem,env(safe-area-inset-right))] z-10 min-h-11 min-w-11 bg-background shadow-sm"
        variant="outline" aria-label={fullscreen ? t`Exit fullscreen` : t`Enter fullscreen`}
        title={fullscreen ? t`Exit fullscreen` : t`Enter fullscreen`}
        aria-expanded={fullscreen} disabled={cameraBusy || fullscreenPending} onClick={() => void changeFullscreen(!fullscreen)}>
        {fullscreen ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}
      </Button>}
      {fullscreen && fullscreenError && <p role="alert"
        className="absolute right-3 bottom-3 left-3 z-10 rounded-md border bg-background p-3 text-sm text-destructive">
        {fullscreenError}
      </p>}
      </div>
      {sidebar && <aside aria-label={t`Table order`}
        className={cn("min-w-0 space-y-4 rounded-xl border bg-card p-4",
          fillViewport ? "min-h-0 overflow-auto overscroll-contain @5xl:rounded-s-none" : "@5xl:max-h-[calc(70dvh+4.25rem)] @5xl:overflow-auto")}>
        {sidebar}
      </aside>}
    </div>
  </div>
  if (fillViewport) return <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-background">{content}</div>
  return (
    <div ref={fullscreenHost} className="min-w-0 bg-background">
    <Dialog.Root open={fullscreen} onOpenChange={(open) => void changeFullscreen(open)}>
      {!fullscreen && <div className="min-w-0 space-y-3">{content}</div>}
      <Dialog.Portal container={fullscreenHost}>
        <Dialog.Popup initialFocus={fullscreenButton} finalFocus={fullscreenButton}
          className="fixed inset-0 z-50 flex h-dvh flex-col bg-background text-foreground outline-none">
          <Dialog.Title className="sr-only">{t`Zone map`}</Dialog.Title>
          {fullscreen && content}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
    </div>
  )
}
