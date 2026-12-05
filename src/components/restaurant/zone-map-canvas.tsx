import { Dialog } from '@base-ui/react/dialog'
import { useLingui } from '@lingui/react/macro'
import { Maximize, Minimize } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import type { TableState } from '@/features/ordering/domain/ordering'
import type { MapItem, RestaurantTable } from '@/features/restaurant/domain/restaurant'
import { MAP_HEIGHT, MAP_WIDTH } from '@/features/restaurant/domain/zone-map'
import { cn } from '@/lib/utils'

import { VIEW_PADDING } from './zone-map-canvas/constants'
import { MapObject } from './zone-map-canvas/map-object'
import { useMapCamera } from './zone-map-canvas/use-map-camera'

/** Zoom is view-only; map coordinates and touch-safe minimum sizes stay unchanged. */
export function ZoneMapCanvas({
  items,
  tables,
  selected,
  editing = false,
  disabled = false,
  width = MAP_WIDTH,
  height = MAP_HEIGHT,
  toolbar,
  sidebar,
  tableStates,
  fillViewport = false,
  onSelect,
  onChange,
}: {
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
  const {
    zoom,
    cameraBusy,
    attachViewport,
    rememberScroll,
    frame,
    surface,
    handlers,
    isPinching,
    registerEdit,
  } = useMapCamera(size, editing, disabled)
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
        setFullscreenError(
          t`Browser fullscreen is unavailable. The map is expanded within this window.`,
        )
        return
      }
      setFullscreenPending(true)
      ownsFullscreen.current = true
      try {
        await host.requestFullscreen()
      } catch {
        ownsFullscreen.current = false
        setFullscreenError(
          t`Browser fullscreen is unavailable. The map is expanded within this window.`,
        )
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
  const content = (
    <div className={cn('@container min-w-0', expanded && 'flex min-h-0 flex-1 flex-col')}>
      <div
        className={cn(
          'grid min-w-0',
          sidebar && 'gap-3 @5xl:grid-cols-[minmax(16rem,1fr)_minmax(0,50rem)]',
          expanded && 'min-h-0 flex-1',
          fullscreen && 'overflow-auto',
          fillViewport &&
            sidebar &&
            'grid-rows-[minmax(8rem,1fr)_minmax(0,1fr)] @5xl:grid-rows-1 @5xl:gap-x-0',
        )}
      >
        <div className={cn('relative flex min-w-0 flex-col', expanded && 'min-h-0')}>
          {toolbar && (
            <div
              className={cn(
                'flex min-h-17 shrink-0 flex-wrap items-center gap-3 border border-b-0 bg-card',
                fillViewport
                  ? 'px-3 py-2 pl-[max(7.5rem,calc(env(safe-area-inset-left)+7.5rem))]'
                  : 'rounded-t-xl p-3 pr-17',
              )}
            >
              {toolbar}
            </div>
          )}
          <div
            ref={attachViewport}
            role="region"
            aria-label={t`Zone map canvas`}
            tabIndex={0}
            onPointerDownCapture={handlers.onPointerDownCapture}
            onPointerMoveCapture={handlers.onPointerMoveCapture}
            onPointerUpCapture={handlers.onPointerUpCapture}
            onPointerCancelCapture={handlers.onPointerCancelCapture}
            onLostPointerCapture={handlers.onLostPointerCapture}
            onClickCapture={handlers.onClickCapture}
            style={{ touchAction: 'none' }}
            className={cn(
              'max-w-full overflow-auto overscroll-contain rounded-xl border bg-background outline-none focus-visible:bg-muted/30',
              toolbar && 'rounded-t-none',
              expanded ? 'min-h-0 flex-1 rounded-none border-0' : 'h-[min(70dvh,700px)]',
            )}
          >
            <div
              ref={frame}
              className="overflow-hidden"
              style={{
                width: width * zoom + VIEW_PADDING * 2,
                height: height * zoom + VIEW_PADDING * 2,
                padding: VIEW_PADDING,
              }}
            >
              <div
                ref={surface}
                className="relative isolate bg-[radial-gradient(var(--color-border)_1px,transparent_1px)] bg-size-[20px_20px]"
                style={{ width, height, transform: `scale(${zoom})`, transformOrigin: 'top left' }}
              >
                {items.map(item => {
                  const table =
                    item.kind === 'table'
                      ? tables.find(candidate => candidate.number === item.tableNumber)
                      : undefined
                  if (item.kind === 'table' && !table) return null
                  return (
                    <MapObject
                      key={item.id}
                      item={item}
                      table={table}
                      selected={selected === item.id}
                      state={table ? tableStates?.[table.number] : undefined}
                      editing={editing}
                      disabled={disabled}
                      zoom={zoom}
                      size={size}
                      isPinching={isPinching}
                      registerEdit={registerEdit}
                      onSelect={onSelect}
                      onChange={onChange}
                    />
                  )
                })}
              </div>
            </div>
          </div>
          {!fillViewport && (
            <Button
              ref={fullscreenButton}
              className="bg-background absolute top-[max(0.75rem,env(safe-area-inset-top))] right-[max(0.75rem,env(safe-area-inset-right))] z-10 min-h-11 min-w-11 shadow-sm"
              variant="outline"
              aria-label={fullscreen ? t`Exit fullscreen` : t`Enter fullscreen`}
              title={fullscreen ? t`Exit fullscreen` : t`Enter fullscreen`}
              aria-expanded={fullscreen}
              disabled={cameraBusy || fullscreenPending}
              onClick={() => void changeFullscreen(!fullscreen)}
            >
              {fullscreen ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}
            </Button>
          )}
          {fullscreen && fullscreenError && (
            <p
              role="alert"
              className="bg-background text-destructive absolute right-3 bottom-3 left-3 z-10 rounded-md border p-3 text-sm"
            >
              {fullscreenError}
            </p>
          )}
        </div>
        {sidebar && (
          <aside
            aria-label={t`Table order`}
            className={cn(
              'min-w-0 space-y-4 rounded-xl border bg-card p-4',
              fillViewport
                ? 'min-h-0 overflow-auto overscroll-contain @5xl:rounded-s-none'
                : '@5xl:max-h-[calc(70dvh+4.25rem)] @5xl:overflow-auto',
            )}
          >
            {sidebar}
          </aside>
        )}
      </div>
    </div>
  )
  if (fillViewport)
    return <div className="bg-background flex min-h-0 min-w-0 flex-1 flex-col">{content}</div>
  return (
    <div
      ref={fullscreenHost}
      className="bg-background min-w-0"
    >
      <Dialog.Root
        open={fullscreen}
        onOpenChange={open => void changeFullscreen(open)}
      >
        {!fullscreen && <div className="min-w-0 space-y-3">{content}</div>}
        <Dialog.Portal container={fullscreenHost}>
          <Dialog.Popup
            initialFocus={fullscreenButton}
            finalFocus={fullscreenButton}
            className="bg-background text-foreground fixed inset-0 z-50 flex h-dvh flex-col outline-none"
          >
            <Dialog.Title className="sr-only">{t`Zone map`}</Dialog.Title>
            {fullscreen && content}
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}
